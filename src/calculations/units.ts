import type { LengthUnit } from '../types/karumate';

/**
 * Exact millimetre conversion factors.
 * International inch = 25.4 mm exact; foot = 12 * 25.4 = 304.8 mm exact.
 */
export const UNIT_TO_MM: Record<LengthUnit, number> = {
  mm: 1,
  cm: 10,
  m: 1000,
  in: 25.4,
  ft: 304.8,
};

export const LENGTH_UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];

export const SQ_MM_PER_SQ_M = 1_000_000;
export const SQ_MM_PER_SQ_FT = 304.8 * 304.8; // 92903.04 exact
export const CU_MM_PER_CU_M = 1_000_000_000;
export const CU_MM_PER_CU_FT = 304.8 * 304.8 * 304.8; // 28316846.592 exact

export function parseStrictPositiveNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  }
  if (!Number.isFinite(raw) || raw <= 0) return null;
  return raw;
}

export function parseNonNegativeNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return null;
    return parsed;
  }
  if (!Number.isFinite(raw) || raw < 0) return null;
  return raw;
}

export function cleanFloat(value: number, decimals?: number): number {
  if (!Number.isFinite(value)) return value;
  if (typeof decimals === 'number') {
    const rounded = Number(value.toFixed(decimals));
    return Object.is(rounded, -0) ? 0 : rounded;
  }
  return Number(value.toPrecision(12));
}

export function safeCeil(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.ceil(value - 1e-9);
}

export function toMm(value: number, unit: LengthUnit): number {
  return value * UNIT_TO_MM[unit];
}

export function fromMm(mm: number, unit: LengthUnit): number {
  return cleanFloat(mm / UNIT_TO_MM[unit]);
}

export function convertLength(value: number, fromUnit: LengthUnit, toUnit: LengthUnit): number {
  if (fromUnit === toUnit) return value;
  if (fromUnit === 'ft' && toUnit === 'in') return cleanFloat(value * 12);
  if (fromUnit === 'in' && toUnit === 'ft') return cleanFloat(value / 12);
  const mm = toMm(value, fromUnit);
  return fromMm(mm, toUnit);
}

export function convertAllUnits(value: number, fromUnit: LengthUnit): Record<LengthUnit, number> {
  const mm = toMm(value, fromUnit);
  return {
    mm: fromUnit === 'mm' ? value : mm,
    cm: fromUnit === 'cm' ? value : fromMm(mm, 'cm'),
    m: fromUnit === 'm' ? value : fromMm(mm, 'm'),
    in: fromUnit === 'in' ? value : fromMm(mm, 'in'),
    ft: fromUnit === 'ft' ? value : fromMm(mm, 'ft'),
  };
}

export function feetAndInchesToMm(feet: number, inches: number): number {
  return feet * UNIT_TO_MM.ft + inches * UNIT_TO_MM.in;
}

export function mmToFeetAndInches(mm: number): { feet: number; inches: number } {
  const totalInches = fromMm(mm, 'in');
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches - feet * 12;
  return { feet, inches };
}

export function formatFeetAndInchesBreakdown(mm: number): {
  feet: number;
  inchesDecimal: number;
  decimalLabel: string;
  tapeFractionLabel: string;
} {
  const { feet, inches } = mmToFeetAndInches(mm);
  const roundedDec = Number(inches.toFixed(2));
  const safeFeet = roundedDec >= 12 ? feet + 1 : feet;
  const safeInches = roundedDec >= 12 ? 0 : roundedDec;

  const decimalLabel = `${safeFeet} ft ${formatMeasure(safeInches, 2)} in`;

  // Nearest 1/8" carpenter tape fraction
  const totalEighths = Math.round(inches * 8);
  let tapeFeet = feet;
  let remEighths = totalEighths;
  if (remEighths >= 96) {
    tapeFeet += Math.floor(remEighths / 96);
    remEighths = remEighths % 96;
  }
  const wholeIn = Math.floor(remEighths / 8);
  let fracEighths = remEighths % 8;
  let fracStr = '';
  if (fracEighths > 0) {
    let denom = 8;
    while (fracEighths % 2 === 0 && denom > 1) {
      fracEighths /= 2;
      denom /= 2;
    }
    fracStr = ` ${fracEighths}/${denom}`;
  }
  const tapeFractionLabel = `${tapeFeet}' ${wholeIn}${fracStr}"`;

  return {
    feet: safeFeet,
    inchesDecimal: safeInches,
    decimalLabel,
    tapeFractionLabel,
  };
}

/**
 * Formats numbers cleanly for display without mutating stored precision.
 * Strips IEEE-754 noise (e.g. 0.30000000000000004 -> 0.3) while keeping up to `maxDecimals`.
 */
export function formatMeasure(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = Number(value.toFixed(maxDecimals));
  if (Object.is(rounded, -0)) return '0';
  return rounded.toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
  });
}

export function formatCurrencyLkr(amount: number): string {
  if (!Number.isFinite(amount)) return 'LKR 0.00';
  return `LKR ${amount.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
