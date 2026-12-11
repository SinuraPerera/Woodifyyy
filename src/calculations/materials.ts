import type { LengthUnit } from '../types/karumate';
import {
  CU_MM_PER_CU_FT,
  CU_MM_PER_CU_M,
  SQ_MM_PER_SQ_FT,
  SQ_MM_PER_SQ_M,
  fromMm,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
  safeCeil,
  toMm,
} from './units';

export interface SheetEstimateInput {
  targetLengthRaw: string | number;
  targetWidthRaw: string | number;
  quantityRaw: string | number;
  targetUnit: LengthUnit;
  sheetLengthMm: number;
  sheetWidthMm: number;
  wastagePercentRaw: string | number;
  unitPriceLkr?: number | null;
}

export interface SheetEstimateResult {
  valid: boolean;
  errors: {
    targetLength?: string;
    targetWidth?: string;
    quantity?: string;
    sheetSize?: string;
    wastage?: string;
  };
  oversizedPartWarning: boolean;
  netAreaSqMm: number;
  netAreaSqM: number;
  netAreaSqFt: number;
  grossAreaSqMm: number;
  grossAreaSqM: number;
  grossAreaSqFt: number;
  sheetAreaSqMm: number;
  exactSheets: number;
  estimatedSheets: number;
  estimatedCostLkr: number | null;
}

export function doesPartFitSheet(
  partLengthMm: number,
  partWidthMm: number,
  sheetLengthMm: number,
  sheetWidthMm: number
): boolean {
  const normalFit = partLengthMm <= sheetLengthMm + 1e-6 && partWidthMm <= sheetWidthMm + 1e-6;
  const rotatedFit = partLengthMm <= sheetWidthMm + 1e-6 && partWidthMm <= sheetLengthMm + 1e-6;
  return normalFit || rotatedFit;
}

export interface SheetYieldInfo {
  normalCount: number;
  normalCols: number;
  normalRows: number;
  rotatedCount: number;
  rotatedCols: number;
  rotatedRows: number;
  bestCount: number;
  bestIsRotated: boolean;
}

export function calculateSingleSheetYield(
  partLengthMm: number,
  partWidthMm: number,
  sheetLengthMm: number,
  sheetWidthMm: number
): SheetYieldInfo {
  if (partLengthMm <= 0 || partWidthMm <= 0 || sheetLengthMm <= 0 || sheetWidthMm <= 0) {
    return {
      normalCount: 0,
      normalCols: 0,
      normalRows: 0,
      rotatedCount: 0,
      rotatedCols: 0,
      rotatedRows: 0,
      bestCount: 0,
      bestIsRotated: false,
    };
  }
  const eps = 1e-6;
  const normalCols = Math.floor((sheetLengthMm + eps) / partLengthMm);
  const normalRows = Math.floor((sheetWidthMm + eps) / partWidthMm);
  const normalCount = normalCols * normalRows;

  const rotatedCols = Math.floor((sheetLengthMm + eps) / partWidthMm);
  const rotatedRows = Math.floor((sheetWidthMm + eps) / partLengthMm);
  const rotatedCount = rotatedCols * rotatedRows;

  const bestIsRotated = rotatedCount > normalCount;
  return {
    normalCount,
    normalCols,
    normalRows,
    rotatedCount,
    rotatedCols,
    rotatedRows,
    bestCount: Math.max(normalCount, rotatedCount),
    bestIsRotated,
  };
}

export function calculateSheetEstimate(input: SheetEstimateInput): SheetEstimateResult {
  const targetLen = parseStrictPositiveNumber(input.targetLengthRaw);
  const targetWid = parseStrictPositiveNumber(input.targetWidthRaw);
  const qty = parseStrictPositiveNumber(input.quantityRaw);
  const wastage = parseNonNegativeNumber(input.wastagePercentRaw);

  const errors: SheetEstimateResult['errors'] = {};
  if (targetLen === null) errors.targetLength = 'validation.positiveLength';
  if (targetWid === null) errors.targetWidth = 'validation.positiveWidth';
  if (qty === null || !Number.isInteger(qty)) errors.quantity = 'validation.positiveIntegerQty';
  if (input.sheetLengthMm <= 0 || input.sheetWidthMm <= 0) errors.sheetSize = 'validation.invalidStockSize';
  if (wastage === null || wastage > 100) errors.wastage = 'validation.wastageRange';

  if (
    Object.keys(errors).length > 0 ||
    targetLen === null ||
    targetWid === null ||
    qty === null ||
    wastage === null
  ) {
    return {
      valid: false,
      errors,
      oversizedPartWarning: false,
      netAreaSqMm: 0,
      netAreaSqM: 0,
      netAreaSqFt: 0,
      grossAreaSqMm: 0,
      grossAreaSqM: 0,
      grossAreaSqFt: 0,
      sheetAreaSqMm: 0,
      exactSheets: 0,
      estimatedSheets: 0,
      estimatedCostLkr: null,
    };
  }

  const partLengthMm = toMm(targetLen, input.targetUnit);
  const partWidthMm = toMm(targetWid, input.targetUnit);
  const netAreaSqMm = partLengthMm * partWidthMm * qty;
  const grossAreaSqMm = netAreaSqMm * (1 + wastage / 100);
  const sheetAreaSqMm = input.sheetLengthMm * input.sheetWidthMm;

  const exactSheets = grossAreaSqMm / sheetAreaSqMm;
  const estimatedSheets = safeCeil(exactSheets);
  const oversizedPartWarning = !doesPartFitSheet(
    partLengthMm,
    partWidthMm,
    input.sheetLengthMm,
    input.sheetWidthMm
  );

  const estimatedCostLkr =
    input.unitPriceLkr !== undefined && input.unitPriceLkr !== null && input.unitPriceLkr >= 0
      ? estimatedSheets * input.unitPriceLkr
      : null;

  return {
    valid: true,
    errors: {},
    oversizedPartWarning,
    netAreaSqMm,
    netAreaSqM: netAreaSqMm / SQ_MM_PER_SQ_M,
    netAreaSqFt: netAreaSqMm / SQ_MM_PER_SQ_FT,
    grossAreaSqMm,
    grossAreaSqM: grossAreaSqMm / SQ_MM_PER_SQ_M,
    grossAreaSqFt: grossAreaSqMm / SQ_MM_PER_SQ_FT,
    sheetAreaSqMm,
    exactSheets,
    estimatedSheets,
    estimatedCostLkr,
  };
}

export interface TimberEstimateInput {
  requiredLengthRaw: string | number;
  lengthUnit: LengthUnit;
  quantityRaw: string | number;
  stockWidthMm: number;
  stockThicknessMm: number;
  stockLengthMm: number;
  wastagePercentRaw: string | number;
  unitPriceLkr?: number | null;
}

export interface TimberEstimateResult {
  valid: boolean;
  errors: {
    requiredLength?: string;
    quantity?: string;
    stockSize?: string;
    wastage?: string;
  };
  netLinearMm: number;
  grossLinearMm: number;
  netLinearFt: number;
  netLinearM: number;
  grossLinearFt: number;
  grossLinearM: number;
  exactStockPieces: number;
  estimatedStockPieces: number;
  netVolumeCuMm: number;
  netVolumeCuFt: number;
  netVolumeCuM: number;
  grossVolumeCuFt: number;
  grossVolumeCuM: number;
  estimatedCostLkr: number | null;
}

export function calculateTimberEstimate(input: TimberEstimateInput): TimberEstimateResult {
  const reqLen = parseStrictPositiveNumber(input.requiredLengthRaw);
  const qty = parseStrictPositiveNumber(input.quantityRaw);
  const wastage = parseNonNegativeNumber(input.wastagePercentRaw);

  const errors: TimberEstimateResult['errors'] = {};
  if (reqLen === null) errors.requiredLength = 'validation.positiveLength';
  if (qty === null || !Number.isInteger(qty)) errors.quantity = 'validation.positiveIntegerQty';
  if (input.stockWidthMm <= 0 || input.stockThicknessMm <= 0 || input.stockLengthMm <= 0) {
    errors.stockSize = 'validation.invalidStockSize';
  }
  if (wastage === null || wastage > 100) errors.wastage = 'validation.wastageRange';

  if (
    Object.keys(errors).length > 0 ||
    reqLen === null ||
    qty === null ||
    wastage === null
  ) {
    return {
      valid: false,
      errors,
      netLinearMm: 0,
      grossLinearMm: 0,
      netLinearFt: 0,
      netLinearM: 0,
      grossLinearFt: 0,
      grossLinearM: 0,
      exactStockPieces: 0,
      estimatedStockPieces: 0,
      netVolumeCuMm: 0,
      netVolumeCuFt: 0,
      netVolumeCuM: 0,
      grossVolumeCuFt: 0,
      grossVolumeCuM: 0,
      estimatedCostLkr: null,
    };
  }

  const netLinearMm = toMm(reqLen, input.lengthUnit) * qty;
  const grossLinearMm = netLinearMm * (1 + wastage / 100);
  const exactStockPieces = grossLinearMm / input.stockLengthMm;
  const estimatedStockPieces = safeCeil(exactStockPieces);

  const crossSectionSqMm = input.stockWidthMm * input.stockThicknessMm;
  const netVolumeCuMm = crossSectionSqMm * netLinearMm;
  const grossVolumeCuMm = crossSectionSqMm * grossLinearMm;

  const estimatedCostLkr =
    input.unitPriceLkr !== undefined && input.unitPriceLkr !== null && input.unitPriceLkr >= 0
      ? estimatedStockPieces * input.unitPriceLkr
      : null;

  return {
    valid: true,
    errors: {},
    netLinearMm,
    grossLinearMm,
    netLinearFt: fromMm(netLinearMm, 'ft'),
    netLinearM: fromMm(netLinearMm, 'm'),
    grossLinearFt: fromMm(grossLinearMm, 'ft'),
    grossLinearM: fromMm(grossLinearMm, 'm'),
    exactStockPieces,
    estimatedStockPieces,
    netVolumeCuMm,
    netVolumeCuFt: netVolumeCuMm / CU_MM_PER_CU_FT,
    netVolumeCuM: netVolumeCuMm / CU_MM_PER_CU_M,
    grossVolumeCuFt: grossVolumeCuMm / CU_MM_PER_CU_FT,
    grossVolumeCuM: grossVolumeCuMm / CU_MM_PER_CU_M,
    estimatedCostLkr,
  };
}
