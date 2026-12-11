import type { LengthUnit } from '../types/karumate';
import {
  CU_MM_PER_CU_FT,
  CU_MM_PER_CU_M,
  SQ_MM_PER_SQ_FT,
  SQ_MM_PER_SQ_M,
  fromMm,
  parseStrictPositiveNumber,
  toMm,
} from './units';

export interface DimensionInput {
  lengthRaw: string | number;
  widthRaw: string | number;
  heightRaw?: string | number | null;
  unit: LengthUnit;
}

export interface GeometryResult {
  valid: boolean;
  errors: {
    length?: string;
    width?: string;
    height?: string;
  };
  unit: LengthUnit;
  lengthMm: number;
  widthMm: number;
  heightMm: number | null;
  areaSqMm: number;
  areaSqUnit: number;
  areaSqM: number;
  areaSqFt: number;
  perimeterMm: number;
  perimeterUnit: number;
  diagonal2dMm: number;
  diagonal2dUnit: number;
  volumeCuMm: number | null;
  volumeCuM: number | null;
  volumeCuFt: number | null;
  diagonal3dMm: number | null;
  diagonal3dUnit: number | null;
}

export function calculateGeometry(input: DimensionInput): GeometryResult {
  const lengthVal = parseStrictPositiveNumber(input.lengthRaw);
  const widthVal = parseStrictPositiveNumber(input.widthRaw);

  const hasHeightText =
    input.heightRaw !== undefined &&
    input.heightRaw !== null &&
    String(input.heightRaw).trim() !== '';
  const heightVal = hasHeightText ? parseStrictPositiveNumber(input.heightRaw) : null;

  const errors: GeometryResult['errors'] = {};
  if (lengthVal === null) errors.length = 'validation.positiveLength';
  if (widthVal === null) errors.width = 'validation.positiveWidth';
  if (hasHeightText && heightVal === null) errors.height = 'validation.positiveHeight';

  if (errors.length || errors.width || errors.height || lengthVal === null || widthVal === null) {
    return {
      valid: false,
      errors,
      unit: input.unit,
      lengthMm: 0,
      widthMm: 0,
      heightMm: null,
      areaSqMm: 0,
      areaSqUnit: 0,
      areaSqM: 0,
      areaSqFt: 0,
      perimeterMm: 0,
      perimeterUnit: 0,
      diagonal2dMm: 0,
      diagonal2dUnit: 0,
      volumeCuMm: null,
      volumeCuM: null,
      volumeCuFt: null,
      diagonal3dMm: null,
      diagonal3dUnit: null,
    };
  }

  const lengthMm = toMm(lengthVal, input.unit);
  const widthMm = toMm(widthVal, input.unit);
  const heightMm = heightVal !== null ? toMm(heightVal, input.unit) : null;

  const areaSqMm = lengthMm * widthMm;
  const areaSqUnit = lengthVal * widthVal;
  const areaSqM = areaSqMm / SQ_MM_PER_SQ_M;
  const areaSqFt = areaSqMm / SQ_MM_PER_SQ_FT;

  const perimeterMm = 2 * (lengthMm + widthMm);
  const perimeterUnit = 2 * (lengthVal + widthVal);

  const diagonal2dMm = Math.hypot(lengthMm, widthMm);
  const diagonal2dUnit = fromMm(diagonal2dMm, input.unit);

  let volumeCuMm: number | null = null;
  let volumeCuM: number | null = null;
  let volumeCuFt: number | null = null;
  let diagonal3dMm: number | null = null;
  let diagonal3dUnit: number | null = null;

  if (heightMm !== null) {
    volumeCuMm = lengthMm * widthMm * heightMm;
    volumeCuM = volumeCuMm / CU_MM_PER_CU_M;
    volumeCuFt = volumeCuMm / CU_MM_PER_CU_FT;
    diagonal3dMm = Math.hypot(lengthMm, widthMm, heightMm);
    diagonal3dUnit = fromMm(diagonal3dMm, input.unit);
  }

  return {
    valid: true,
    errors: {},
    unit: input.unit,
    lengthMm,
    widthMm,
    heightMm,
    areaSqMm,
    areaSqUnit,
    areaSqM,
    areaSqFt,
    perimeterMm,
    perimeterUnit,
    diagonal2dMm,
    diagonal2dUnit,
    volumeCuMm,
    volumeCuM,
    volumeCuFt,
    diagonal3dMm,
    diagonal3dUnit,
  };
}
