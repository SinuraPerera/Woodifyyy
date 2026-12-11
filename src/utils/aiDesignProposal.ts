import type {
  AiDesignProposal,
  LengthUnit,
  StudioBackMethod,
  StudioBaseStyle,
  StudioDoorStyle,
  StudioFinishId,
  StudioFurnitureType,
  StudioJoineryConstruction,
  StudioSpec,
} from '../types/karumate.ts';
import { cleanFloat, fromMm } from '../calculations/units.ts';

export const MAX_DESIGN_PROMPT_CHARS = 1500;

export interface ValidatedAiDesignPayload {
  prompt: string;
  preferredUnit: LengthUnit;
  defaultMainPresetId: string;
  defaultBackPresetId: string;
  defaultWastagePercent: number;
}

const VALID_FURNITURE_TYPES: StudioFurnitureType[] = [
  'wardrobe',
  'kitchen_cupboard',
  'office_table',
  'bed',
  'bookshelf',
  'shoe_rack',
  'drawer_chest',
  'tv_cabinet',
  'custom',
];

const VALID_FINISHES: StudioFinishId[] = [
  'natural_teak',
  'warm_oak',
  'dark_walnut',
  'cream_melamine',
  'charcoal_matte',
  'honey_pine',
];

const VALID_UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];
const VALID_JOINERY: StudioJoineryConstruction[] = ['between_sides', 'over_sides'];
const VALID_BASES: StudioBaseStyle[] = ['plinth', 'tapered_legs', 'straight_legs', 'flush'];
const VALID_DOORS: StudioDoorStyle[] = ['inset', 'overlay'];
const VALID_BACKS: StudioBackMethod[] = ['rabbeted', 'surface', 'none'];

export function validateAiDesignPayload(raw: unknown): ValidatedAiDesignPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid AI Design Assistant request.');
  }

  const body = raw as Record<string, unknown>;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';

  if (prompt.length < 5) {
    throw new Error('Please describe the furniture piece you want to design (at least 5 characters).');
  }

  if (prompt.length > MAX_DESIGN_PROMPT_CHARS) {
    throw new Error(`Design description must be ${MAX_DESIGN_PROMPT_CHARS} characters or less.`);
  }

  const preferredUnit: LengthUnit = VALID_UNITS.includes(body.preferredUnit as LengthUnit)
    ? (body.preferredUnit as LengthUnit)
    : 'cm';

  const defaultMainPresetId =
    typeof body.defaultMainPresetId === 'string' ? body.defaultMainPresetId.trim() : '';
  const defaultBackPresetId =
    typeof body.defaultBackPresetId === 'string' ? body.defaultBackPresetId.trim() : defaultMainPresetId;

  const rawWastage = Number(body.defaultWastagePercent);
  const defaultWastagePercent =
    Number.isFinite(rawWastage) && rawWastage >= 0 && rawWastage <= 40 ? rawWastage : 10;

  return {
    prompt,
    preferredUnit,
    defaultMainPresetId,
    defaultBackPresetId,
    defaultWastagePercent,
  };
}

function clampMm(raw: unknown, minMm: number, maxMm: number, fallbackMm: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallbackMm;
  return Math.min(maxMm, Math.max(minMm, Math.round(num)));
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function normalizeAiDesignProposal(
  rawJsonOrObj: unknown,
  opts: {
    preferredUnit: LengthUnit;
    defaultMainPresetId: string;
    defaultBackPresetId: string;
    defaultWastagePercent: number;
  }
): AiDesignProposal {
  let parsed: unknown = rawJsonOrObj;
  if (typeof rawJsonOrObj === 'string') {
    const trimmed = rawJsonOrObj
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    if (!trimmed) {
      throw new Error('Empty response returned from AI Design Assistant.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Could not parse structured furniture design proposal.');
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid furniture design proposal format.');
  }

  const obj = parsed as Record<string, unknown>;
  const fTypeRaw = typeof obj.furnitureType === 'string' ? obj.furnitureType.trim().toLowerCase() : 'custom';
  const furnitureType: StudioFurnitureType = VALID_FURNITURE_TYPES.includes(
    fTypeRaw as StudioFurnitureType
  )
    ? (fTypeRaw as StudioFurnitureType)
    : 'custom';

  const finishRaw = typeof obj.finishId === 'string' ? obj.finishId.trim().toLowerCase() : 'natural_teak';
  const finishId: StudioFinishId = VALID_FINISHES.includes(finishRaw as StudioFinishId)
    ? (finishRaw as StudioFinishId)
    : 'natural_teak';

  const widthMm = clampMm(obj.widthMm, 300, 4200, 1200);
  const heightMm = clampMm(obj.heightMm, 300, 3000, 2000);
  const depthMm = clampMm(obj.depthMm, 200, 2400, 550);
  const boardThicknessMm = clampMm(obj.boardThicknessMm, 9, 50, 18);
  const baseHeightMm = clampMm(obj.baseHeightMm, 0, 450, 120);

  const unit = opts.preferredUnit;
  const toUnitVal = (mm: number) =>
    unit === 'mm' ? Math.round(mm) : cleanFloat(fromMm(mm, unit), unit === 'cm' ? 1 : 2);

  const joineryRaw = typeof obj.joineryConstruction === 'string' ? obj.joineryConstruction.trim() : 'between_sides';
  const joineryConstruction: StudioJoineryConstruction = VALID_JOINERY.includes(
    joineryRaw as StudioJoineryConstruction
  )
    ? (joineryRaw as StudioJoineryConstruction)
    : 'between_sides';

  const baseStyleRaw = typeof obj.baseStyle === 'string' ? obj.baseStyle.trim() : 'plinth';
  const baseStyle: StudioBaseStyle = VALID_BASES.includes(baseStyleRaw as StudioBaseStyle)
    ? (baseStyleRaw as StudioBaseStyle)
    : 'plinth';

  const doorStyleRaw = typeof obj.doorStyle === 'string' ? obj.doorStyle.trim() : 'overlay';
  const doorStyle: StudioDoorStyle = VALID_DOORS.includes(doorStyleRaw as StudioDoorStyle)
    ? (doorStyleRaw as StudioDoorStyle)
    : 'overlay';

  const backMethodRaw = typeof obj.backMethod === 'string' ? obj.backMethod.trim() : 'rabbeted';
  const backMethod: StudioBackMethod = VALID_BACKS.includes(backMethodRaw as StudioBackMethod)
    ? (backMethodRaw as StudioBackMethod)
    : 'rabbeted';

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 100)
      : 'Proposed Custom Furniture';

  const spec: StudioSpec = {
    name: title,
    furnitureType,
    unit,
    width: toUnitVal(widthMm),
    height: toUnitVal(heightMm),
    depth: toUnitVal(depthMm),
    boardThickness: toUnitVal(boardThicknessMm),
    baseHeight: toUnitVal(baseHeightMm),
    doorCount: clampInt(obj.doorCount, 0, 8, furnitureType === 'wardrobe' || furnitureType === 'kitchen_cupboard' ? 2 : 0),
    drawerCount: clampInt(obj.drawerCount, 0, 12, 0),
    shelfCount: clampInt(obj.shelfCount, 0, 16, 3),
    verticalDividers: clampInt(obj.verticalDividers, 0, 4, furnitureType === 'wardrobe' ? 1 : 0),
    hasHangingRod: Boolean(obj.hasHangingRod),
    finishId,
    materialPresetId: opts.defaultMainPresetId,
    backPresetId: opts.defaultBackPresetId || opts.defaultMainPresetId,
    wastagePercent: opts.defaultWastagePercent,
    rules: {
      joineryConstruction,
      baseStyle,
      doorStyle,
      backMethod,
      backThicknessMm: clampMm(obj.backThicknessMm, 4, 18, 6),
      doorGapMm: 3,
    },
  };

  const assumptions = Array.isArray(obj.assumptions)
    ? obj.assumptions
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 220))
        .slice(0, 6)
    : ['Standard 18mm carcass panels and 6mm grooved back board assumed; verify room clearances before cutting.'];

  return {
    title,
    summary:
      typeof obj.summary === 'string' && obj.summary.trim()
        ? obj.summary.trim().slice(0, 500)
        : `Parametric ${furnitureType.replace('_', ' ')} proposal calibrated to standard Sri Lankan board sizes.`,
    rationale:
      typeof obj.rationale === 'string' && obj.rationale.trim()
        ? obj.rationale.trim().slice(0, 500)
        : 'Proportions balance ergonomic reach, sheet yield, and structural stiffness.',
    assumptions,
    recommendedMaterialNote:
      typeof obj.recommendedMaterialNote === 'string' && obj.recommendedMaterialNote.trim()
        ? obj.recommendedMaterialNote.trim().slice(0, 300)
        : '18mm Teak-faced Plywood or Melamine MDF with 0.8mm PVC edge banding.',
    requiresManualVerification: true,
    spec,
  };
}
