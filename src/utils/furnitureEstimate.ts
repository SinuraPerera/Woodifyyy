import type {
  AiFurnitureComponent,
  AiFurnitureEstimate,
  CutPart,
  FurnitureType,
  GrainLock,
  LengthUnit,
  MaterialCategory,
  MaterialPreset,
} from '../types/karumate.ts';
import { cleanFloat, fromMm } from '../calculations/units.ts';

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const MANUAL_VERIFICATION_NOTICE =
  'Preliminary AI estimate only. Manually verify all site measurements, board thicknesses, joinery allowances, and hardware clearances before cutting.';

export interface FurnitureAnalysisInput {
  imageBase64: string;
  mimeType: string;
  notes?: string;
  knownLengthMm?: number | null;
  knownWidthMm?: number | null;
  knownHeightMm?: number | null;
  preferredUnit?: LengthUnit;
}

export interface ValidatedFurnitureRequest {
  cleanBase64: string;
  mimeType: AllowedImageMimeType;
  byteLength: number;
  notes: string;
  knownLengthMm: number | null;
  knownWidthMm: number | null;
  knownHeightMm: number | null;
  preferredUnit: LengthUnit;
}

export function estimateBase64ByteLength(cleanBase64: string): number {
  const len = cleanBase64.length;
  if (len === 0) return 0;
  let padding = 0;
  if (cleanBase64.endsWith('==')) padding = 2;
  else if (cleanBase64.endsWith('=')) padding = 1;
  return Math.floor((len * 3) / 4) - padding;
}

function normalizeKnownDimension(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num <= 0 || num > 20000) {
    throw new Error('Known reference dimensions must be positive numbers up to 20,000 mm.');
  }
  return cleanFloat(num);
}

export function validateFurnitureImagePayload(raw: unknown): ValidatedFurnitureRequest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid request payload.');
  }
  const body = raw as Record<string, unknown>;

  const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(rawMime as AllowedImageMimeType)) {
    throw new Error('Unsupported image format. Please upload a JPEG, PNG, or WebP photograph.');
  }
  const mimeType = rawMime as AllowedImageMimeType;

  const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const stripped = rawImage.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, '').replace(/\s+/g, '');
  if (!stripped || !/^[A-Za-z0-9+/]+={0,2}$/.test(stripped)) {
    throw new Error('Invalid or empty image data. Please select a valid furniture photo.');
  }

  const byteLength = estimateBase64ByteLength(stripped);
  if (byteLength <= 0 || byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image size must be 5 MB or smaller.');
  }

  const rawNotes = typeof body.notes === 'string' ? body.notes.trim() : '';
  const notes = rawNotes.slice(0, 500);

  const allowedUnits: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];
  const preferredUnit = allowedUnits.includes(body.preferredUnit as LengthUnit)
    ? (body.preferredUnit as LengthUnit)
    : 'mm';

  return {
    cleanBase64: stripped,
    mimeType,
    byteLength,
    notes,
    knownLengthMm: normalizeKnownDimension(body.knownLengthMm),
    knownWidthMm: normalizeKnownDimension(body.knownWidthMm),
    knownHeightMm: normalizeKnownDimension(body.knownHeightMm),
    preferredUnit,
  };
}

const VALID_FURNITURE_TYPES: FurnitureType[] = [
  'wardrobe',
  'bed',
  'table',
  'door',
  'cupboard',
  'custom',
];

const VALID_CATEGORIES: MaterialCategory[] = [
  'plywood',
  'mdf',
  'melamine',
  'timber',
  'hardware',
  'other',
];

const VALID_GRAIN_LOCKS: GrainLock[] = ['none', 'length', 'width'];

function toPositiveDim(val: unknown, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return cleanFloat(Math.min(Math.max(num, 1), 15000));
}

function toPositiveInt(val: unknown, fallback = 1): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(Math.round(num), 500);
}

export function normalizeFurnitureEstimate(rawJsonOrObj: unknown): AiFurnitureEstimate {
  let parsed: unknown = rawJsonOrObj;
  if (typeof rawJsonOrObj === 'string') {
    const trimmed = rawJsonOrObj
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    if (!trimmed) {
      throw new Error('The AI assistant returned an empty response. Please try another photo.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not parse structured furniture measurements from the AI response.');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid furniture estimate format returned by AI.');
  }

  const obj = parsed as Record<string, unknown>;
  const furnitureName =
    typeof obj.furnitureName === 'string' && obj.furnitureName.trim()
      ? obj.furnitureName.trim().slice(0, 120)
      : 'Estimated Furniture Build';

  const rawType = typeof obj.furnitureType === 'string' ? obj.furnitureType.trim().toLowerCase() : '';
  const furnitureType: FurnitureType = VALID_FURNITURE_TYPES.includes(rawType as FurnitureType)
    ? (rawType as FurnitureType)
    : 'custom';

  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim().slice(0, 600)
      : 'Preliminary visual breakdown generated from uploaded photograph.';

  const dimsRaw =
    obj.preliminaryOverallDimensions && typeof obj.preliminaryOverallDimensions === 'object'
      ? (obj.preliminaryOverallDimensions as Record<string, unknown>)
      : {};

  const rawComponents = Array.isArray(obj.components) ? obj.components : [];
  const components: AiFurnitureComponent[] = rawComponents
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const catRaw =
        typeof item.materialCategory === 'string'
          ? item.materialCategory.trim().toLowerCase()
          : 'plywood';
      const materialCategory: MaterialCategory = VALID_CATEGORIES.includes(
        catRaw as MaterialCategory
      )
        ? (catRaw as MaterialCategory)
        : 'plywood';

      const grainRaw =
        typeof item.grainLock === 'string' ? item.grainLock.trim().toLowerCase() : 'none';
      const grainLock: GrainLock = VALID_GRAIN_LOCKS.includes(grainRaw as GrainLock)
        ? (grainRaw as GrainLock)
        : 'none';

      const lengthMm = toPositiveDim(item.lengthMm, 0);
      const widthMm = toPositiveDim(item.widthMm, 0);
      const thicknessMm = toPositiveDim(item.thicknessMm, 18);

      return {
        id: `ai-comp-${idx + 1}`,
        name:
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim().slice(0, 80)
            : `Component ${idx + 1}`,
        lengthMm,
        widthMm,
        thicknessMm,
        quantity: toPositiveInt(item.quantity, 1),
        materialCategory,
        grainLock,
        notes: typeof item.notes === 'string' ? item.notes.trim().slice(0, 200) : '',
      };
    })
    .filter((comp) => comp.lengthMm > 0 && comp.widthMm > 0);

  if (components.length === 0) {
    throw new Error(
      'No recognizable carpentry components could be identified from this photograph. Try a clearer angle or add reference notes.'
    );
  }

  const rawAssumptions = Array.isArray(obj.assumptions)
    ? obj.assumptions
        .filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
        .map((a) => a.trim().slice(0, 200))
    : [];

  if (
    !rawAssumptions.some((a) => /verify|manual|estimate|approximate/i.test(a))
  ) {
    rawAssumptions.push(
      'Dimensions are visual estimates only; measure timber thickness, dadoes, and site clearances on-site before cutting.'
    );
  }

  return {
    furnitureName,
    furnitureType,
    summary,
    preliminaryOverallDimensions: {
      lengthMm: toPositiveDim(dimsRaw.lengthMm, 1200),
      widthMm: toPositiveDim(dimsRaw.widthMm, 600),
      heightMm: toPositiveDim(dimsRaw.heightMm, 750),
    },
    assumptions: rawAssumptions,
    components,
    isEstimate: true,
    requiresManualVerification: true,
    verificationNotice: MANUAL_VERIFICATION_NOTICE,
  };
}

export function matchPresetForAiComponent(
  component: Pick<AiFurnitureComponent, 'materialCategory' | 'thicknessMm'>,
  presets: MaterialPreset[]
): string {
  if (presets.length === 0) return '';

  const categoryMatches = presets.filter((p) => p.category === component.materialCategory);
  const pool =
    categoryMatches.length > 0
      ? categoryMatches
      : presets.filter((p) => p.unitType === 'sheet');
  const candidates = pool.length > 0 ? pool : presets;

  let best = candidates[0];
  let bestDiff = Math.abs(best.thicknessMm - component.thicknessMm);
  for (let i = 1; i < candidates.length; i += 1) {
    const diff = Math.abs(candidates[i].thicknessMm - component.thicknessMm);
    if (diff < bestDiff) {
      best = candidates[i];
      bestDiff = diff;
    }
  }
  return best.id;
}

export function convertAiComponentsToCutParts(
  components: AiFurnitureComponent[],
  targetUnit: LengthUnit,
  presets: MaterialPreset[],
  generateId: (prefix: string) => string
): CutPart[] {
  return components.map((comp) => {
    const roundUnitValue = (mmVal: number): number => {
      const converted = fromMm(mmVal, targetUnit);
      if (targetUnit === 'mm') return Math.round(converted * 10) / 10;
      if (targetUnit === 'cm') return Math.round(converted * 100) / 100;
      return Math.round(converted * 1000) / 1000;
    };

    return {
      id: generateId('part'),
      name: comp.name,
      length: roundUnitValue(comp.lengthMm),
      width: roundUnitValue(comp.widthMm),
      thickness: roundUnitValue(comp.thicknessMm),
      unit: targetUnit,
      quantity: comp.quantity,
      materialPresetId: matchPresetForAiComponent(comp, presets),
      grainLock: comp.grainLock,
      notes: comp.notes ? `AI Estimate: ${comp.notes}` : 'AI Estimate — verify before cutting',
    };
  });
}
