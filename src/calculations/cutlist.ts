import type { CutPart, MaterialPreset } from '../types/karumate';
import { doesPartFitSheet } from './materials';
import {
  CU_MM_PER_CU_FT,
  CU_MM_PER_CU_M,
  SQ_MM_PER_SQ_FT,
  SQ_MM_PER_SQ_M,
  formatMeasure,
  fromMm,
  safeCeil,
  toMm,
} from './units';

export interface MaterialCutGroup {
  materialPresetId: string;
  materialName: string;
  unitType: 'sheet' | 'linear';
  parts: CutPart[];
  totalPartCount: number;
  netAreaSqMm: number;
  netAreaSqM: number;
  netAreaSqFt: number;
  grossAreaSqMm: number;
  grossAreaSqM: number;
  grossAreaSqFt: number;
  netLinearMm: number;
  grossLinearMm: number;
  netVolumeCuFt: number;
  netVolumeCuM: number;
  exactRequiredUnits: number;
  estimatedRequiredUnits: number;
  oversizedPartNames: string[];
  estimatedCostLkr: number | null;
}

export interface CutListSummary {
  totalPartsCount: number;
  totalUniqueRows: number;
  totalNetAreaSqM: number;
  totalNetAreaSqFt: number;
  totalGrossAreaSqM: number;
  totalGrossAreaSqFt: number;
  groups: MaterialCutGroup[];
  totalEstimatedCostLkr: number | null;
}

export function summarizeCutList(
  parts: CutPart[],
  presets: MaterialPreset[],
  wastagePercent: number
): CutListSummary {
  const safeWastage = Math.max(0, Math.min(100, wastagePercent));
  const presetMap = new Map(presets.map((p) => [p.id, p]));
  const grouped = new Map<string, CutPart[]>();

  for (const part of parts) {
    const existing = grouped.get(part.materialPresetId);
    if (existing) {
      existing.push(part);
    } else {
      grouped.set(part.materialPresetId, [part]);
    }
  }

  const groups: MaterialCutGroup[] = [];
  let totalPartsCount = 0;
  let totalNetAreaSqMm = 0;
  let totalGrossAreaSqMm = 0;
  let runningCostLkr = 0;
  let hasAnyPricedGroup = false;

  for (const [presetId, groupParts] of grouped.entries()) {
    const preset = presetMap.get(presetId);
    const unitType = preset?.unitType ?? 'sheet';
    const materialName = preset?.name ?? 'Custom Material';

    let groupPartCount = 0;
    let netAreaSqMm = 0;
    let netLinearMm = 0;
    let netVolumeCuMm = 0;
    const oversizedPartNames: string[] = [];

    for (const part of groupParts) {
      const lMm = toMm(part.length, part.unit);
      const wMm = toMm(part.width, part.unit);
      const tMm = toMm(part.thickness, part.unit);
      groupPartCount += part.quantity;
      netAreaSqMm += lMm * wMm * part.quantity;
      netLinearMm += lMm * part.quantity;
      netVolumeCuMm += lMm * wMm * tMm * part.quantity;

      if (preset && unitType === 'sheet') {
        if (!doesPartFitSheet(lMm, wMm, preset.lengthMm, preset.widthMm)) {
          oversizedPartNames.push(part.name);
        }
      } else if (preset && unitType === 'linear') {
        if (lMm > preset.lengthMm + 1e-6) {
          oversizedPartNames.push(part.name);
        }
      }
    }

    const wastageFactor = 1 + safeWastage / 100;
    const grossAreaSqMm = netAreaSqMm * wastageFactor;
    const grossLinearMm = netLinearMm * wastageFactor;

    let exactRequiredUnits = 0;
    let estimatedRequiredUnits = 0;

    if (preset) {
      if (unitType === 'sheet') {
        const sheetArea = preset.lengthMm * preset.widthMm;
        exactRequiredUnits = sheetArea > 0 ? grossAreaSqMm / sheetArea : 0;
      } else {
        exactRequiredUnits = preset.lengthMm > 0 ? grossLinearMm / preset.lengthMm : 0;
      }
      estimatedRequiredUnits = safeCeil(exactRequiredUnits);
    }

    const estimatedCostLkr =
      preset && preset.unitPriceLkr !== null && preset.unitPriceLkr >= 0
        ? estimatedRequiredUnits * preset.unitPriceLkr
        : null;

    if (estimatedCostLkr !== null) {
      hasAnyPricedGroup = true;
      runningCostLkr += estimatedCostLkr;
    }

    totalPartsCount += groupPartCount;
    totalNetAreaSqMm += netAreaSqMm;
    totalGrossAreaSqMm += grossAreaSqMm;

    groups.push({
      materialPresetId: presetId,
      materialName,
      unitType,
      parts: groupParts,
      totalPartCount: groupPartCount,
      netAreaSqMm,
      netAreaSqM: netAreaSqMm / SQ_MM_PER_SQ_M,
      netAreaSqFt: netAreaSqMm / SQ_MM_PER_SQ_FT,
      grossAreaSqMm,
      grossAreaSqM: grossAreaSqMm / SQ_MM_PER_SQ_M,
      grossAreaSqFt: grossAreaSqMm / SQ_MM_PER_SQ_FT,
      netLinearMm,
      grossLinearMm,
      netVolumeCuFt: netVolumeCuMm / CU_MM_PER_CU_FT,
      netVolumeCuM: netVolumeCuMm / CU_MM_PER_CU_M,
      exactRequiredUnits,
      estimatedRequiredUnits,
      oversizedPartNames,
      estimatedCostLkr,
    });
  }

  return {
    totalPartsCount,
    totalUniqueRows: parts.length,
    totalNetAreaSqM: totalNetAreaSqMm / SQ_MM_PER_SQ_M,
    totalNetAreaSqFt: totalNetAreaSqMm / SQ_MM_PER_SQ_FT,
    totalGrossAreaSqM: totalGrossAreaSqMm / SQ_MM_PER_SQ_M,
    totalGrossAreaSqFt: totalGrossAreaSqMm / SQ_MM_PER_SQ_FT,
    groups,
    totalEstimatedCostLkr: hasAnyPricedGroup ? runningCostLkr : null,
  };
}

export function formatCutListShareText(
  title: string,
  wastagePercent: number,
  summary: CutListSummary
): string {
  const lines: string[] = [
    `Woodify Cut List: ${title}`,
    `Wastage Allowance: ${formatMeasure(wastagePercent, 2)}% | Total Pieces: ${summary.totalPartsCount}`,
    `Estimated Total Area (with wastage): ${formatMeasure(summary.totalGrossAreaSqM, 3)} m² (${formatMeasure(summary.totalGrossAreaSqFt, 2)} ft²)`,
    '',
  ];

  for (const group of summary.groups) {
    const unitLabel = group.unitType === 'sheet' ? 'sheets' : 'lengths';
    lines.push(
      `[${group.materialName}] — Est. ${group.estimatedRequiredUnits} ${unitLabel} (exact ${formatMeasure(group.exactRequiredUnits, 2)})`
    );
    for (const part of group.parts) {
      lines.push(
        `  • ${part.name}: ${formatMeasure(part.length, 3)} × ${formatMeasure(part.width, 3)} × ${formatMeasure(part.thickness, 3)} ${part.unit} (Qty: ${part.quantity})`
      );
    }
    if (group.unitType === 'linear') {
      lines.push(
        `    Linear req (incl. wastage): ${formatMeasure(fromMm(group.grossLinearMm, 'ft'), 2)} ft (${formatMeasure(fromMm(group.grossLinearMm, 'm'), 2)} m)`
      );
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
