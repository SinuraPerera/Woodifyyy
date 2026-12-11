import type { CostLineItem, CutPart, LengthUnit } from '../types/karumate';
import { cleanFloat, toMm } from './units';

export interface EdgeFlags {
  top: boolean; // Edge along Length 1
  bottom: boolean; // Edge along Length 2
  left: boolean; // Edge along Width 1
  right: boolean; // Edge along Width 2
}

export interface EdgeBandingPartInput {
  id: string;
  name: string;
  length: number;
  width: number;
  unit: LengthUnit;
  quantity: number;
  edges: EdgeFlags;
}

export interface EdgeBandingConfig {
  /** Overhang trim allowance per banded edge (typically 25-40 mm total per edge) */
  overhangPerEdgeMm: number;
  /** Extra wastage buffer (%) for offcuts & joints */
  wastagePercent: number;
  /** Length of one purchased roll in metres (e.g. 50 m or 100 m) */
  rollLengthMeters: number;
  /** Tape width & thickness metadata (e.g. 22 mm × 0.8 mm) */
  tapeWidthMm: number;
  tapeThicknessMm: number;
  /** User-configurable roll price in LKR (null = not priced yet) */
  pricePerRollLkr: number | null;
}

export interface EdgeBandingPieceBreakdown {
  id: string;
  name: string;
  quantity: number;
  bandedEdgeCount: number;
  bandedEdgesLabel: string;
  netPerPieceMm: number;
  netTotalMm: number;
  grossTotalMm: number;
  grossTotalMeters: number;
}

export interface EdgeBandingResult {
  valid: boolean;
  error?: string;
  totalBandedEdges: number;
  netMeters: number;
  netFeet: number;
  grossMeters: number;
  grossFeet: number;
  rollsNeeded: number;
  exactRolls: number;
  estimatedCostLkr: number | null;
  pieces: EdgeBandingPieceBreakdown[];
}

export function edgeFlagsFromPreset(preset: 'front_only' | 'all_four' | 'two_long' | 'none'): EdgeFlags {
  if (preset === 'all_four') return { top: true, bottom: true, left: true, right: true };
  if (preset === 'two_long') return { top: true, bottom: true, left: false, right: false };
  if (preset === 'front_only') return { top: true, bottom: false, left: false, right: false };
  return { top: false, bottom: false, left: false, right: false };
}

export function edgeBandingPartsFromCutList(parts: CutPart[]): EdgeBandingPartInput[] {
  return parts.map((p) => {
    const lower = p.name.toLowerCase();
    const isDoorOrDrawer = /door|drawer|front|shutter/.test(lower);
    const isShelfOrDivider = /shelf|divider|side|top|bottom/.test(lower);
    const edges: EdgeFlags = isDoorOrDrawer
      ? { top: true, bottom: true, left: true, right: true }
      : isShelfOrDivider
        ? { top: true, bottom: false, left: false, right: false }
        : { top: true, bottom: false, left: false, right: false };
    return {
      id: p.id,
      name: p.name,
      length: p.length,
      width: p.width,
      unit: p.unit,
      quantity: p.quantity,
      edges,
    };
  });
}

export function calculateEdgeBanding(
  parts: EdgeBandingPartInput[],
  config: EdgeBandingConfig
): EdgeBandingResult {
  if (
    !Number.isFinite(config.rollLengthMeters) ||
    config.rollLengthMeters <= 0 ||
    !Number.isFinite(config.overhangPerEdgeMm) ||
    config.overhangPerEdgeMm < 0 ||
    !Number.isFinite(config.wastagePercent) ||
    config.wastagePercent < 0 ||
    config.wastagePercent > 100
  ) {
    return {
      valid: false,
      error: 'validation.wastageRange',
      totalBandedEdges: 0,
      netMeters: 0,
      netFeet: 0,
      grossMeters: 0,
      grossFeet: 0,
      rollsNeeded: 0,
      exactRolls: 0,
      estimatedCostLkr: null,
      pieces: [],
    };
  }

  let totalBandedEdges = 0;
  let totalNetMm = 0;
  let totalWithOverhangMm = 0;

  const pieces: EdgeBandingPieceBreakdown[] = [];

  for (const part of parts) {
    const lenMm = toMm(part.length, part.unit);
    const widMm = toMm(part.width, part.unit);
    const qty = Math.max(0, Math.round(part.quantity));
    if (lenMm <= 0 || widMm <= 0 || qty <= 0) continue;

    const edgeTags: string[] = [];
    let perPieceNetMm = 0;
    let bandedEdgesPerPiece = 0;

    if (part.edges.top) {
      perPieceNetMm += lenMm;
      bandedEdgesPerPiece += 1;
      edgeTags.push('L1');
    }
    if (part.edges.bottom) {
      perPieceNetMm += lenMm;
      bandedEdgesPerPiece += 1;
      edgeTags.push('L2');
    }
    if (part.edges.left) {
      perPieceNetMm += widMm;
      bandedEdgesPerPiece += 1;
      edgeTags.push('W1');
    }
    if (part.edges.right) {
      perPieceNetMm += widMm;
      bandedEdgesPerPiece += 1;
      edgeTags.push('W2');
    }

    const perPieceWithOverhangMm = perPieceNetMm + bandedEdgesPerPiece * config.overhangPerEdgeMm;
    const lineNetMm = perPieceNetMm * qty;
    const lineWithOverhangMm = perPieceWithOverhangMm * qty;
    const lineGrossMm = lineWithOverhangMm * (1 + config.wastagePercent / 100);

    totalBandedEdges += bandedEdgesPerPiece * qty;
    totalNetMm += lineNetMm;
    totalWithOverhangMm += lineWithOverhangMm;

    pieces.push({
      id: part.id,
      name: part.name,
      quantity: qty,
      bandedEdgeCount: bandedEdgesPerPiece * qty,
      bandedEdgesLabel: edgeTags.length > 0 ? edgeTags.join(', ') : 'None',
      netPerPieceMm: cleanFloat(perPieceNetMm, 2),
      netTotalMm: cleanFloat(lineNetMm, 2),
      grossTotalMm: cleanFloat(lineGrossMm, 2),
      grossTotalMeters: cleanFloat(lineGrossMm / 1000, 3),
    });
  }

  const netMeters = cleanFloat(totalNetMm / 1000, 3);
  const netFeet = cleanFloat(totalNetMm / 304.8, 2);
  const grossMm = totalWithOverhangMm * (1 + config.wastagePercent / 100);
  const grossMeters = cleanFloat(grossMm / 1000, 3);
  const grossFeet = cleanFloat(grossMm / 304.8, 2);

  const exactRolls = grossMeters > 0 ? cleanFloat(grossMeters / config.rollLengthMeters, 2) : 0;
  const rollsNeeded = grossMeters > 0 ? Math.ceil(grossMeters / config.rollLengthMeters) : 0;
  const estimatedCostLkr =
    config.pricePerRollLkr !== null && config.pricePerRollLkr >= 0
      ? cleanFloat(rollsNeeded * config.pricePerRollLkr, 2)
      : null;

  return {
    valid: true,
    totalBandedEdges,
    netMeters,
    netFeet,
    grossMeters,
    grossFeet,
    rollsNeeded,
    exactRolls,
    estimatedCostLkr,
    pieces,
  };
}

export function edgeBandingToCostLineItem(
  result: EdgeBandingResult,
  config: EdgeBandingConfig
): CostLineItem[] {
  if (result.rollsNeeded <= 0) return [];
  const price = config.pricePerRollLkr ?? 0;
  return [
    {
      id: `eb-cost-${Date.now()}`,
      label: `PVC Edge Banding (${config.tapeWidthMm}×${config.tapeThicknessMm} mm, ${config.rollLengthMeters} m roll)`,
      materialPresetId: null,
      quantity: result.rollsNeeded,
      unitLabel: 'rolls',
      unitPriceLkr: price,
      lineTotalLkr: cleanFloat(result.rollsNeeded * price, 2),
    },
  ];
}
