import type { OptimizerAdviceResult } from '../types/karumate';

export interface ValidatedOptimizerAdvicePayload {
  sheetLengthMm: number;
  sheetWidthMm: number;
  kerfMm: number;
  sheetGrain: 'length' | 'width';
  allowRotation: boolean;
  fullSheetsUsed: number;
  offcutsUsedCount: number;
  overallUtilizationPercent: number;
  overallWastePercent: number;
  partsSummary: string[];
  reusableOffcutsSummary: string[];
}

export function validateOptimizerAdvicePayload(body: unknown): ValidatedOptimizerAdvicePayload {
  if (!body || typeof body !== 'object') {
    throw new Error('Request payload is required.');
  }
  const obj = body as Record<string, unknown>;
  const sheetLengthMm = Number(obj.sheetLengthMm);
  const sheetWidthMm = Number(obj.sheetWidthMm);
  const kerfMm = Number(obj.kerfMm ?? 0);

  if (!Number.isFinite(sheetLengthMm) || sheetLengthMm <= 0 || !Number.isFinite(sheetWidthMm) || sheetWidthMm <= 0) {
    throw new Error('Valid positive sheet dimensions are required.');
  }

  const partsSummary = Array.isArray(obj.partsSummary)
    ? obj.partsSummary.map((x) => String(x).trim()).filter(Boolean).slice(0, 40)
    : [];
  if (partsSummary.length === 0) {
    throw new Error('At least one cutting piece is required for optimization analysis.');
  }

  const reusableOffcutsSummary = Array.isArray(obj.reusableOffcutsSummary)
    ? obj.reusableOffcutsSummary.map((x) => String(x).trim()).filter(Boolean).slice(0, 20)
    : [];

  return {
    sheetLengthMm,
    sheetWidthMm,
    kerfMm: Number.isFinite(kerfMm) && kerfMm >= 0 ? kerfMm : 0,
    sheetGrain: obj.sheetGrain === 'width' ? 'width' : 'length',
    allowRotation: Boolean(obj.allowRotation),
    fullSheetsUsed: Math.max(0, Math.round(Number(obj.fullSheetsUsed) || 0)),
    offcutsUsedCount: Math.max(0, Math.round(Number(obj.offcutsUsedCount) || 0)),
    overallUtilizationPercent: Math.max(0, Math.min(100, Number(obj.overallUtilizationPercent) || 0)),
    overallWastePercent: Math.max(0, Math.min(100, Number(obj.overallWastePercent) || 0)),
    partsSummary,
    reusableOffcutsSummary,
  };
}

export function normalizeOptimizerAdviceResponse(rawText: string): OptimizerAdviceResult {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error('Could not parse AI optimization guidance JSON.');
  }

  const toList = (val: unknown): string[] =>
    Array.isArray(val) ? val.map((v) => String(v).trim()).filter(Boolean).slice(0, 6) : [];

  return {
    summary:
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : 'Review sheet rip cuts before cross-cuts to maintain square reference edges.',
    cuttingSequence: toList(parsed.cuttingSequence),
    wasteReductionTips: toList(parsed.wasteReductionTips),
    offcutReuseIdeas: toList(parsed.offcutReuseIdeas),
  };
}
