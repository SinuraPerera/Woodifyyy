import type { GrainLock, MaterialPreset, SavedOffcut } from '../types/karumate';
import { cleanFloat, SQ_MM_PER_SQ_M } from './units';

export interface OptimizerPartInput {
  id: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  quantity: number;
  grainLock: GrainLock;
}

export interface OffcutStockInput {
  id: string;
  label: string;
  lengthMm: number;
  widthMm: number;
  grainDirection?: GrainLock;
}

export interface EdgeMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface StockSheetOption {
  id: string;
  label: string;
  lengthMm: number;
  widthMm: number;
  sheetGrain?: 'length' | 'width';
  unitPriceLkr?: number | null;
  availableCount?: number | null;
  edgeTrimMm?: number;
  edgeMarginsMm?: EdgeMarginsMm;
}

export interface SheetOptimizerConfig {
  sheetLengthMm: number;
  sheetWidthMm: number;
  kerfMm: number;
  edgeTrimMm?: number;
  edgeMarginsMm?: EdgeMarginsMm;
  sheetGrain: 'length' | 'width';
  allowRotation: boolean;
  unitPriceLkr?: number | null;
  stockSheets?: StockSheetOption[];
  availableOffcuts?: OffcutStockInput[];
  minReusableOffcutLengthMm?: number;
  minReusableOffcutWidthMm?: number;
}

export interface PlacedPiece {
  instanceId: string;
  partId: string;
  name: string;
  xMm: number;
  yMm: number;
  placedWidthMm: number;
  placedHeightMm: number;
  originalLengthMm: number;
  originalWidthMm: number;
  rotated: boolean;
  grainLock: GrainLock;
}

export interface CutSequenceStep {
  stepNumber: number;
  instanceId: string;
  pieceName: string;
  xMm: number;
  yMm: number;
  cutWidthMm: number;
  cutHeightMm: number;
  rotated: boolean;
  grainLock: GrainLock;
}

export interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ReusableOffcutCandidate {
  id: string;
  sheetIndex: number;
  sourceOffcutId?: string;
  xMm: number;
  yMm: number;
  lengthMm: number;
  widthMm: number;
  areaSqM: number;
}

export interface OptimizedSheet {
  sheetIndex: number;
  sheetSource: 'offcut' | 'full_sheet';
  sourceOffcutId?: string;
  stockId?: string;
  sourceLabel: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  usableWidthMm: number;
  usableHeightMm: number;
  trimMm: number;
  marginsMm: EdgeMarginsMm;
  sheetGrain: 'length' | 'width';
  unitPriceLkr: number | null;
  placements: PlacedPiece[];
  cutSteps: CutSequenceStep[];
  freeRects: FreeRect[];
  reusableOffcuts: ReusableOffcutCandidate[];
  usedAreaSqMm: number;
  wasteAreaSqMm: number;
  utilizationPercent: number;
  wastePercent: number;
  reusableRecoveryPercent: number;
}

export interface OffcutUsageSummary {
  offcutId: string;
  label: string;
  originalLengthMm: number;
  originalWidthMm: number;
  piecesCut: number;
  usedAreaSqM: number;
  remainingReusableOffcuts: ReusableOffcutCandidate[];
}

export interface UnplacedPartIssue {
  partId: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  quantity: number;
  reason:
    | 'exceeds_sheet'
    | 'grain_rotation_blocked'
    | 'invalid_dimensions'
    | 'stock_exhausted';
}

export interface LayoutAlternative {
  id: string;
  label: string;
  strategyUsed: string;
  totalSheetsUsed: number;
  fullSheetsUsed: number;
  offcutsUsedCount: number;
  totalPiecesPlaced: number;
  totalSheetAreaSqM: number;
  totalUsedAreaSqM: number;
  totalWasteAreaSqM: number;
  overallUtilizationPercent: number;
  overallWastePercent: number;
  netPlusReusablePercent: number;
  reusableOffcutAreaSqM: number;
  totalReusableOffcuts: number;
  estimatedFullSheetCostLkr: number | null;
  sheetBreakdownSummary: string;
  sheets: OptimizedSheet[];
  offcutUsage: OffcutUsageSummary[];
  unplacedAfterPacking: UnplacedPartIssue[];
}

export interface SheetOptimizationResult {
  valid: boolean;
  error?: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  kerfMm: number;
  edgeTrimMm: number;
  marginsMm: EdgeMarginsMm;
  sheetGrain: 'length' | 'width';
  strategyUsed: string;
  totalSheetsUsed: number;
  fullSheetsUsed: number;
  offcutsUsedCount: number;
  totalPiecesPlaced: number;
  totalSheetAreaSqM: number;
  totalUsedAreaSqM: number;
  totalWasteAreaSqM: number;
  overallUtilizationPercent: number;
  overallWastePercent: number;
  netPlusReusablePercent: number;
  reusableOffcutAreaSqM: number;
  totalReusableOffcuts: number;
  estimatedFullSheetCostLkr: number | null;
  sheetBreakdownSummary: string;
  sheets: OptimizedSheet[];
  offcutUsage: OffcutUsageSummary[];
  unplacedParts: UnplacedPartIssue[];
  alternatives: LayoutAlternative[];
}

interface ExpandedPiece {
  instanceId: string;
  partId: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  grainLock: GrainLock;
}

interface NormalizedStockSheet {
  id: string;
  label: string;
  lengthMm: number;
  widthMm: number;
  usableW: number;
  usableH: number;
  margins: EdgeMarginsMm;
  trimMax: number;
  sheetGrain: 'length' | 'width';
  unitPriceLkr: number | null;
  availableCount: number | null;
}

interface RawBin {
  sheetSource: 'offcut' | 'full_sheet';
  sourceOffcutId?: string;
  stockId?: string;
  sourceLabel: string;
  sheetLengthMm: number;
  sheetWidthMm: number;
  usableWidthMm: number;
  usableHeightMm: number;
  trimMm: number;
  marginsMm: EdgeMarginsMm;
  sheetGrain: 'length' | 'width';
  unitPriceLkr: number | null;
  placements: PlacedPiece[];
  freeRects: FreeRect[];
}

const EPS = 1e-6;

export function resolveEdgeMargins(
  edgeTrimMm?: number,
  edgeMarginsMm?: Partial<EdgeMarginsMm>
): EdgeMarginsMm {
  const base = Math.max(0, Number.isFinite(edgeTrimMm ?? 0) ? (edgeTrimMm ?? 0) : 0);
  return {
    top: Math.max(0, Number.isFinite(edgeMarginsMm?.top) ? (edgeMarginsMm!.top as number) : base),
    right: Math.max(0, Number.isFinite(edgeMarginsMm?.right) ? (edgeMarginsMm!.right as number) : base),
    bottom: Math.max(0, Number.isFinite(edgeMarginsMm?.bottom) ? (edgeMarginsMm!.bottom as number) : base),
    left: Math.max(0, Number.isFinite(edgeMarginsMm?.left) ? (edgeMarginsMm!.left as number) : base),
  };
}

function getAllowedOrientations(
  lengthMm: number,
  widthMm: number,
  grainLock: GrainLock,
  sheetGrain: 'length' | 'width',
  allowRotation: boolean
): Array<{ w: number; h: number; rotated: boolean }> {
  const normal = { w: lengthMm, h: widthMm, rotated: false };
  const rotated = { w: widthMm, h: lengthMm, rotated: true };

  if (grainLock === 'none') {
    if (!allowRotation || Math.abs(lengthMm - widthMm) < EPS) {
      return [normal];
    }
    return [normal, rotated];
  }

  // Sheet length runs along X axis; sheet width runs along Y axis.
  if (sheetGrain === 'length') {
    return grainLock === 'length' ? [normal] : [rotated];
  }

  return grainLock === 'length' ? [rotated] : [normal];
}

type SplitHeuristic = 'shorter_axis' | 'longer_axis' | 'max_remnant';
type SortOrder = 'area_desc' | 'max_side_desc' | 'perimeter_desc';
type StockPickMode = 'smallest_fit' | 'largest_sheet' | 'best_cost';
type OrientMode = 'short_side' | 'tiling_efficiency';

function scoreOrientationInRect(
  rectW: number,
  rectH: number,
  orientW: number,
  orientH: number,
  kerfMm: number,
  orientMode: OrientMode
): number {
  if (orientMode === 'tiling_efficiency') {
    const stepW = Math.max(1, orientW + kerfMm);
    const stepH = Math.max(1, orientH + kerfMm);
    const cols = Math.max(1, Math.floor((rectW + kerfMm + EPS) / stepW));
    const rows = Math.max(1, Math.floor((rectH + kerfMm + EPS) / stepH));
    const tiledW = cols * orientW + (cols - 1) * kerfMm;
    const tiledH = rows * orientH + (rows - 1) * kerfMm;
    const remW = Math.max(0, rectW - tiledW);
    const remH = Math.max(0, rectH - tiledH);
    const deadArea = remW * rectH + remH * rectW - remW * remH;
    const singleWaste = rectW * rectH - orientW * orientH;
    return deadArea + singleWaste * 0.001;
  }

  const leftover = Math.min(rectW - orientW, rectH - orientH);
  const areaWaste = rectW * rectH - orientW * orientH;
  return leftover * 1000 + areaWaste / 1000;
}

function splitFreeRect(
  rect: FreeRect,
  pw: number,
  ph: number,
  kerfMm: number,
  splitStrategy: SplitHeuristic
): FreeRect[] {
  const remRight = rect.w - pw - kerfMm;
  const remBottom = rect.h - ph - kerfMm;

  const rightStrip = remRight > EPS;
  const bottomStrip = remBottom > EPS;

  const horizontalCut = (): FreeRect[] => {
    const out: FreeRect[] = [];
    if (rightStrip) out.push({ x: rect.x + pw + kerfMm, y: rect.y, w: remRight, h: ph });
    if (bottomStrip) out.push({ x: rect.x, y: rect.y + ph + kerfMm, w: rect.w, h: remBottom });
    return out;
  };

  const verticalCut = (): FreeRect[] => {
    const out: FreeRect[] = [];
    if (rightStrip) out.push({ x: rect.x + pw + kerfMm, y: rect.y, w: remRight, h: rect.h });
    if (bottomStrip) out.push({ x: rect.x, y: rect.y + ph + kerfMm, w: pw, h: remBottom });
    return out;
  };

  let results: FreeRect[];
  if (splitStrategy === 'shorter_axis') {
    results = remRight <= remBottom ? horizontalCut() : verticalCut();
  } else if (splitStrategy === 'longer_axis') {
    results = remRight >= remBottom ? horizontalCut() : verticalCut();
  } else {
    const hCut = horizontalCut();
    const vCut = verticalCut();
    const maxH = hCut.reduce((m, r) => Math.max(m, r.w * r.h), 0);
    const maxV = vCut.reduce((m, r) => Math.max(m, r.w * r.h), 0);
    results = maxH >= maxV ? hCut : vCut;
  }

  return results.filter((r) => r.w > 1 && r.h > 1);
}

function chooseStockForRemainingPieces(
  currentPiece: ExpandedPiece,
  remainingPieces: ExpandedPiece[],
  stockPool: NormalizedStockSheet[],
  usageCounts: Map<string, number>,
  kerfMm: number,
  allowRotation: boolean,
  pickMode: StockPickMode,
  orientMode: OrientMode
): { stock: NormalizedStockSheet; orient: { w: number; h: number; rotated: boolean } } | null {
  const candidates: Array<{
    stock: NormalizedStockSheet;
    orient: { w: number; h: number; rotated: boolean };
    score: number;
  }> = [];

  const remainingArea = remainingPieces.reduce((s, p) => s + p.lengthMm * p.widthMm, 0);

  for (const stock of stockPool) {
    const used = usageCounts.get(stock.id) ?? 0;
    if (stock.availableCount !== null && used >= stock.availableCount) {
      continue;
    }

    const allowed = getAllowedOrientations(
      currentPiece.lengthMm,
      currentPiece.widthMm,
      currentPiece.grainLock,
      stock.sheetGrain,
      allowRotation
    );
    const fitting = allowed.filter((o) => o.w <= stock.usableW + EPS && o.h <= stock.usableH + EPS);
    if (fitting.length === 0) continue;

    let bestOrient = fitting[0];
    let bestOrientScore = Infinity;
    for (const o of fitting) {
      const oScore = scoreOrientationInRect(stock.usableW, stock.usableH, o.w, o.h, kerfMm, orientMode);
      if (oScore < bestOrientScore) {
        bestOrientScore = oScore;
        bestOrient = o;
      }
    }

    const stockArea = stock.lengthMm * stock.widthMm;
    const usableArea = stock.usableW * stock.usableH;
    let score = 0;

    if (pickMode === 'largest_sheet') {
      score = -stockArea + bestOrientScore * 0.0001;
    } else if (pickMode === 'best_cost') {
      const pricePerSqM =
        stock.unitPriceLkr !== null && stockArea > 0
          ? stock.unitPriceLkr / (stockArea / SQ_MM_PER_SQ_M)
          : stockArea / SQ_MM_PER_SQ_M;
      const fitsRemainderEasily = remainingArea <= usableArea * 0.9 ? 0 : 1;
      score =
        fitsRemainderEasily * 1_000_000 +
        (stock.unitPriceLkr ?? pricePerSqM * 1000) +
        stockArea / 1e6;
    } else {
      const fitsAllRemainingArea = remainingArea <= usableArea * 0.9;
      score = fitsAllRemainingArea
        ? stockArea + bestOrientScore * 0.0001
        : (remainingArea > usableArea ? stockArea * 0.25 : stockArea) -
          Math.min(remainingArea, usableArea) +
          bestOrientScore * 0.0001;
    }

    candidates.push({ stock, orient: bestOrient, score });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.score - b.score);
  return { stock: candidates[0].stock, orient: candidates[0].orient };
}

function packWithStrategy(
  pieces: ExpandedPiece[],
  stockPool: NormalizedStockSheet[],
  kerfMm: number,
  globalSheetGrain: 'length' | 'width',
  allowRotation: boolean,
  availableOffcuts: OffcutStockInput[],
  splitStrategy: SplitHeuristic,
  stockPickMode: StockPickMode,
  orientMode: OrientMode
): { bins: RawBin[]; unplacedDuringPack: ExpandedPiece[] } {
  const offcutBins: RawBin[] = availableOffcuts
    .filter(
      (off) =>
        Number.isFinite(off.lengthMm) &&
        Number.isFinite(off.widthMm) &&
        off.lengthMm > 0 &&
        off.widthMm > 0
    )
    .map((off) => {
      const binGrain: 'length' | 'width' =
        off.grainDirection === 'width'
          ? 'width'
          : off.grainDirection === 'length'
            ? 'length'
            : globalSheetGrain;
      return {
        sheetSource: 'offcut',
        sourceOffcutId: off.id,
        sourceLabel: off.label || `Offcut (${Math.round(off.lengthMm)}×${Math.round(off.widthMm)})`,
        sheetLengthMm: off.lengthMm,
        sheetWidthMm: off.widthMm,
        usableWidthMm: off.lengthMm,
        usableHeightMm: off.widthMm,
        trimMm: 0,
        marginsMm: { top: 0, right: 0, bottom: 0, left: 0 },
        sheetGrain: binGrain,
        unitPriceLkr: 0,
        placements: [],
        freeRects: [{ x: 0, y: 0, w: off.lengthMm, h: off.widthMm }],
      };
    });

  const fullSheetBins: RawBin[] = [];
  const stockUsageCounts = new Map<string, number>();
  const unplacedDuringPack: ExpandedPiece[] = [];

  for (let pIdx = 0; pIdx < pieces.length; pIdx++) {
    const piece = pieces[pIdx];

    // 1. Try placing onto an offcut first
    let bestPool: 'offcut' | 'full' | null = null;
    let bestBinIdx = -1;
    let bestRectIdx = -1;
    let bestOrient: { w: number; h: number; rotated: boolean } | null = null;
    let bestScore = Infinity;

    for (let oIdx = 0; oIdx < offcutBins.length; oIdx++) {
      const bin = offcutBins[oIdx];
      const allowedInOffcut = getAllowedOrientations(
        piece.lengthMm,
        piece.widthMm,
        piece.grainLock,
        bin.sheetGrain,
        allowRotation
      );
      for (let rIdx = 0; rIdx < bin.freeRects.length; rIdx++) {
        const rect = bin.freeRects[rIdx];
        for (const orient of allowedInOffcut) {
          if (orient.w <= rect.w + EPS && orient.h <= rect.h + EPS) {
            const score = scoreOrientationInRect(
              rect.w,
              rect.h,
              orient.w,
              orient.h,
              kerfMm,
              orientMode
            );
            if (score < bestScore) {
              bestScore = score;
              bestPool = 'offcut';
              bestBinIdx = oIdx;
              bestRectIdx = rIdx;
              bestOrient = orient;
            }
          }
        }
      }
    }

    // 2. If not placed on an offcut, search open full sheets
    if (bestPool === null) {
      bestScore = Infinity;
      for (let sIdx = 0; sIdx < fullSheetBins.length; sIdx++) {
        const sheet = fullSheetBins[sIdx];
        const allowedInSheet = getAllowedOrientations(
          piece.lengthMm,
          piece.widthMm,
          piece.grainLock,
          sheet.sheetGrain,
          allowRotation
        );
        for (let rIdx = 0; rIdx < sheet.freeRects.length; rIdx++) {
          const rect = sheet.freeRects[rIdx];
          for (const orient of allowedInSheet) {
            if (orient.w <= rect.w + EPS && orient.h <= rect.h + EPS) {
              const score = scoreOrientationInRect(
                rect.w,
                rect.h,
                orient.w,
                orient.h,
                kerfMm,
                orientMode
              );
              if (score < bestScore) {
                bestScore = score;
                bestPool = 'full';
                bestBinIdx = sIdx;
                bestRectIdx = rIdx;
                bestOrient = orient;
              }
            }
          }
        }
      }

      // 3. Open a new full stock sheet if available
      if (bestPool === null) {
        const chosen = chooseStockForRemainingPieces(
          piece,
          pieces.slice(pIdx),
          stockPool,
          stockUsageCounts,
          kerfMm,
          allowRotation,
          stockPickMode,
          orientMode
        );
        if (!chosen) {
          unplacedDuringPack.push(piece);
          continue;
        }

        const { stock, orient } = chosen;
        stockUsageCounts.set(stock.id, (stockUsageCounts.get(stock.id) ?? 0) + 1);
        fullSheetBins.push({
          sheetSource: 'full_sheet',
          stockId: stock.id,
          sourceLabel: stock.label,
          sheetLengthMm: stock.lengthMm,
          sheetWidthMm: stock.widthMm,
          usableWidthMm: stock.usableW,
          usableHeightMm: stock.usableH,
          trimMm: stock.trimMax,
          marginsMm: stock.margins,
          sheetGrain: stock.sheetGrain,
          unitPriceLkr: stock.unitPriceLkr,
          placements: [],
          freeRects: [
            {
              x: stock.margins.left,
              y: stock.margins.top,
              w: stock.usableW,
              h: stock.usableH,
            },
          ],
        });
        bestPool = 'full';
        bestBinIdx = fullSheetBins.length - 1;
        bestRectIdx = 0;
        bestOrient = orient;
      }
    }

    if (bestPool === null || bestBinIdx === -1 || bestRectIdx === -1 || !bestOrient) {
      unplacedDuringPack.push(piece);
      continue;
    }

    const targetBin = bestPool === 'offcut' ? offcutBins[bestBinIdx] : fullSheetBins[bestBinIdx];
    const targetRect = targetBin.freeRects[bestRectIdx];

    targetBin.placements.push({
      instanceId: piece.instanceId,
      partId: piece.partId,
      name: piece.name,
      xMm: cleanFloat(targetRect.x),
      yMm: cleanFloat(targetRect.y),
      placedWidthMm: cleanFloat(bestOrient.w),
      placedHeightMm: cleanFloat(bestOrient.h),
      originalLengthMm: piece.lengthMm,
      originalWidthMm: piece.widthMm,
      rotated: bestOrient.rotated,
      grainLock: piece.grainLock,
    });

    const newFree = splitFreeRect(
      targetRect,
      bestOrient.w,
      bestOrient.h,
      kerfMm,
      splitStrategy
    );
    targetBin.freeRects.splice(bestRectIdx, 1, ...newFree);
  }

  const usedOffcuts = offcutBins.filter((b) => b.placements.length > 0);
  return { bins: [...usedOffcuts, ...fullSheetBins], unplacedDuringPack };
}

function sortPieces(pieces: ExpandedPiece[], order: SortOrder): ExpandedPiece[] {
  const copy = [...pieces];
  copy.sort((a, b) => {
    if (order === 'max_side_desc') {
      const sideDiff = Math.max(b.lengthMm, b.widthMm) - Math.max(a.lengthMm, a.widthMm);
      if (Math.abs(sideDiff) > EPS) return sideDiff;
      return b.lengthMm * b.widthMm - a.lengthMm * a.widthMm;
    }
    if (order === 'perimeter_desc') {
      const perimDiff = 2 * (b.lengthMm + b.widthMm) - 2 * (a.lengthMm + a.widthMm);
      if (Math.abs(perimDiff) > EPS) return perimDiff;
      return b.lengthMm * b.widthMm - a.lengthMm * a.widthMm;
    }
    const areaDiff = b.lengthMm * b.widthMm - a.lengthMm * a.widthMm;
    if (Math.abs(areaDiff) > EPS) return areaDiff;
    return Math.max(b.lengthMm, b.widthMm) - Math.max(a.lengthMm, a.widthMm);
  });
  return copy;
}

function buildCutSteps(placements: PlacedPiece[]): CutSequenceStep[] {
  const ordered = [...placements].sort((a, b) => {
    if (Math.abs(a.yMm - b.yMm) > 1) return a.yMm - b.yMm;
    return a.xMm - b.xMm;
  });
  return ordered.map((p, idx) => ({
    stepNumber: idx + 1,
    instanceId: p.instanceId,
    pieceName: p.name,
    xMm: p.xMm,
    yMm: p.yMm,
    cutWidthMm: p.placedWidthMm,
    cutHeightMm: p.placedHeightMm,
    rotated: p.rotated,
    grainLock: p.grainLock,
  }));
}

function summarizeSheetBreakdown(sheets: OptimizedSheet[]): string {
  const full = sheets.filter((s) => s.sheetSource === 'full_sheet');
  const offcuts = sheets.filter((s) => s.sheetSource === 'offcut');
  const counts = new Map<string, { label: string; count: number }>();
  for (const s of full) {
    const key = `${Math.round(s.sheetLengthMm)}x${Math.round(s.sheetWidthMm)}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, {
        label: `${Math.round(s.sheetLengthMm)}×${Math.round(s.sheetWidthMm)}mm`,
        count: 1,
      });
    }
  }
  const parts: string[] = [];
  for (const { label, count } of counts.values()) {
    parts.push(`${count}× ${label}`);
  }
  if (offcuts.length > 0) {
    parts.push(`${offcuts.length}× Offcut`);
  }
  return parts.length > 0 ? parts.join(' + ') : '0 sheets';
}

function buildAlternativeSummary(
  altId: string,
  label: string,
  strategyUsed: string,
  bins: RawBin[],
  unplacedDuringPack: ExpandedPiece[],
  minReusableLen: number,
  minReusableWid: number
): LayoutAlternative {
  let reusableOffcutAreaSqMm = 0;
  let totalReusableOffcuts = 0;

  const sheets: OptimizedSheet[] = bins.map((raw, idx) => {
    const sheetIndex = idx + 1;
    const binAreaSqMm = raw.sheetLengthMm * raw.sheetWidthMm;
    const usedAreaSqMm = raw.placements.reduce(
      (sum, p) => sum + p.placedWidthMm * p.placedHeightMm,
      0
    );
    const wasteAreaSqMm = Math.max(0, binAreaSqMm - usedAreaSqMm);
    const utilizationPercent = binAreaSqMm > 0 ? (usedAreaSqMm / binAreaSqMm) * 100 : 0;
    const wastePercent = Math.max(0, 100 - utilizationPercent);

    let sheetReusableSqMm = 0;
    const reusableOffcuts: ReusableOffcutCandidate[] = raw.freeRects
      .filter((r) => {
        const longSide = Math.max(r.w, r.h);
        const shortSide = Math.min(r.w, r.h);
        return longSide >= minReusableLen - EPS && shortSide >= minReusableWid - EPS;
      })
      .map((r, rIdx) => {
        const lenMm = cleanFloat(Math.max(r.w, r.h));
        const widMm = cleanFloat(Math.min(r.w, r.h));
        const areaSqMm = r.w * r.h;
        const areaSqM = areaSqMm / SQ_MM_PER_SQ_M;
        reusableOffcutAreaSqMm += areaSqMm;
        sheetReusableSqMm += areaSqMm;
        totalReusableOffcuts += 1;
        return {
          id: `offcut-s${sheetIndex}-${rIdx + 1}`,
          sheetIndex,
          sourceOffcutId: raw.sourceOffcutId,
          xMm: cleanFloat(r.x),
          yMm: cleanFloat(r.y),
          lengthMm: lenMm,
          widthMm: widMm,
          areaSqM: cleanFloat(areaSqM),
        };
      })
      .sort((a, b) => b.areaSqM - a.areaSqM);

    const reusableRecoveryPercent =
      binAreaSqMm > 0 ? Math.min(100, (sheetReusableSqMm / binAreaSqMm) * 100) : 0;

    return {
      sheetIndex,
      sheetSource: raw.sheetSource,
      sourceOffcutId: raw.sourceOffcutId,
      stockId: raw.stockId,
      sourceLabel: raw.sourceLabel,
      sheetLengthMm: raw.sheetLengthMm,
      sheetWidthMm: raw.sheetWidthMm,
      usableWidthMm: raw.usableWidthMm,
      usableHeightMm: raw.usableHeightMm,
      trimMm: raw.trimMm,
      marginsMm: raw.marginsMm,
      sheetGrain: raw.sheetGrain,
      unitPriceLkr: raw.unitPriceLkr,
      placements: raw.placements,
      cutSteps: buildCutSteps(raw.placements),
      freeRects: raw.freeRects,
      reusableOffcuts,
      usedAreaSqMm,
      wasteAreaSqMm,
      utilizationPercent,
      wastePercent,
      reusableRecoveryPercent,
    };
  });

  const fullSheets = sheets.filter((s) => s.sheetSource === 'full_sheet');
  const offcutSheets = sheets.filter((s) => s.sheetSource === 'offcut');

  const offcutUsage: OffcutUsageSummary[] = offcutSheets.map((os) => ({
    offcutId: os.sourceOffcutId ?? os.sourceLabel,
    label: os.sourceLabel,
    originalLengthMm: os.sheetLengthMm,
    originalWidthMm: os.sheetWidthMm,
    piecesCut: os.placements.length,
    usedAreaSqM: cleanFloat(os.usedAreaSqMm / SQ_MM_PER_SQ_M, 3),
    remainingReusableOffcuts: os.reusableOffcuts,
  }));

  let estimatedFullSheetCostLkr: number | null = 0;
  if (fullSheets.length === 0) {
    estimatedFullSheetCostLkr = 0;
  } else {
    for (const s of fullSheets) {
      if (s.unitPriceLkr === null || !Number.isFinite(s.unitPriceLkr)) {
        estimatedFullSheetCostLkr = null;
        break;
      }
      estimatedFullSheetCostLkr += s.unitPriceLkr;
    }
    if (estimatedFullSheetCostLkr !== null) {
      estimatedFullSheetCostLkr = Math.round(estimatedFullSheetCostLkr * 100) / 100;
    }
  }

  const totalPiecesPlaced = sheets.reduce((s, sh) => s + sh.placements.length, 0);
  const totalSheetAreaSqMm = sheets.reduce((s, sh) => s + sh.sheetLengthMm * sh.sheetWidthMm, 0);
  const totalUsedAreaSqMm = sheets.reduce((s, sh) => s + sh.usedAreaSqMm, 0);
  const totalWasteAreaSqMm = Math.max(0, totalSheetAreaSqMm - totalUsedAreaSqMm);
  const overallUtilizationPercent =
    totalSheetAreaSqMm > 0 ? (totalUsedAreaSqMm / totalSheetAreaSqMm) * 100 : 0;
  const overallWastePercent =
    totalSheetAreaSqMm > 0 ? Math.max(0, 100 - overallUtilizationPercent) : 0;
  const netPlusReusablePercent =
    totalSheetAreaSqMm > 0
      ? Math.min(100, ((totalUsedAreaSqMm + reusableOffcutAreaSqMm) / totalSheetAreaSqMm) * 100)
      : 0;

  // Group any pieces that could not fit due to exhausted stock limits
  const exhaustedMap = new Map<string, UnplacedPartIssue>();
  for (const up of unplacedDuringPack) {
    const existing = exhaustedMap.get(up.partId);
    if (existing) {
      existing.quantity += 1;
    } else {
      exhaustedMap.set(up.partId, {
        partId: up.partId,
        name: up.name,
        lengthMm: up.lengthMm,
        widthMm: up.widthMm,
        quantity: 1,
        reason: 'stock_exhausted',
      });
    }
  }

  return {
    id: altId,
    label,
    strategyUsed,
    totalSheetsUsed: sheets.length,
    fullSheetsUsed: fullSheets.length,
    offcutsUsedCount: offcutSheets.length,
    totalPiecesPlaced,
    totalSheetAreaSqM: totalSheetAreaSqMm / SQ_MM_PER_SQ_M,
    totalUsedAreaSqM: totalUsedAreaSqMm / SQ_MM_PER_SQ_M,
    totalWasteAreaSqM: totalWasteAreaSqMm / SQ_MM_PER_SQ_M,
    overallUtilizationPercent,
    overallWastePercent,
    netPlusReusablePercent,
    reusableOffcutAreaSqM: reusableOffcutAreaSqMm / SQ_MM_PER_SQ_M,
    totalReusableOffcuts,
    estimatedFullSheetCostLkr,
    sheetBreakdownSummary: summarizeSheetBreakdown(sheets),
    sheets,
    offcutUsage,
    unplacedAfterPacking: Array.from(exhaustedMap.values()),
  };
}

function formatHumanStrategyName(
  order: SortOrder,
  split: SplitHeuristic,
  orientMode: OrientMode,
  pickMode: StockPickMode,
  multiStock: boolean
): string {
  const sortMap: Record<SortOrder, string> = {
    area_desc: 'Area First',
    max_side_desc: 'Longest Side',
    perimeter_desc: 'Perimeter First',
  };
  const splitMap: Record<SplitHeuristic, string> = {
    shorter_axis: 'Short Split',
    longer_axis: 'Long Split',
    max_remnant: 'Max Offcut',
  };
  const orientLabel = orientMode === 'tiling_efficiency' ? 'Strip Grid' : 'Tight Fit';
  const pickSuffix = multiStock
    ? pickMode === 'smallest_fit'
      ? ' · Best-Fit Sheets'
      : pickMode === 'best_cost'
        ? ' · Lowest Cost'
        : ' · Full-Size Sheets'
    : '';
  return `${sortMap[order]} · ${splitMap[split]} · ${orientLabel}${pickSuffix}`;
}

export function optimizeSheetCutting(
  parts: OptimizerPartInput[],
  config: SheetOptimizerConfig
): SheetOptimizationResult {
  const kerfMm = Math.max(0, config.kerfMm);
  const globalMargins = resolveEdgeMargins(config.edgeTrimMm, config.edgeMarginsMm);
  const trimMax = Math.max(
    globalMargins.top,
    globalMargins.right,
    globalMargins.bottom,
    globalMargins.left
  );
  const minReusableLen = Math.max(50, config.minReusableOffcutLengthMm ?? 300);
  const minReusableWid = Math.max(50, config.minReusableOffcutWidthMm ?? 200);
  const availableOffcuts = config.availableOffcuts ?? [];

  // Normalize stock sheet pool (single fallback sheet or multiple stockSheets)
  const rawPool: StockSheetOption[] =
    config.stockSheets && config.stockSheets.length > 0
      ? config.stockSheets
      : [
          {
            id: 'primary-sheet',
            label: 'Full Stock Sheet',
            lengthMm: config.sheetLengthMm,
            widthMm: config.sheetWidthMm,
            sheetGrain: config.sheetGrain,
            unitPriceLkr: config.unitPriceLkr ?? null,
            availableCount: null,
            edgeTrimMm: config.edgeTrimMm,
            edgeMarginsMm: globalMargins,
          },
        ];

  const stockPool: NormalizedStockSheet[] = [];
  for (const s of rawPool) {
    const margins = s.edgeMarginsMm
      ? resolveEdgeMargins(s.edgeTrimMm ?? config.edgeTrimMm, s.edgeMarginsMm)
      : s.edgeTrimMm !== undefined
        ? resolveEdgeMargins(s.edgeTrimMm)
        : globalMargins;
    const usableW = s.lengthMm - margins.left - margins.right;
    const usableH = s.widthMm - margins.top - margins.bottom;
    if (!Number.isFinite(s.lengthMm) || !Number.isFinite(s.widthMm) || usableW <= 0 || usableH <= 0) {
      continue;
    }
    const countLimit =
      s.availableCount !== undefined && s.availableCount !== null
        ? Math.max(0, Math.floor(s.availableCount))
        : null;
    if (countLimit === 0) continue;

    stockPool.push({
      id: s.id,
      label: s.label || `Sheet (${Math.round(s.lengthMm)}×${Math.round(s.widthMm)} mm)`,
      lengthMm: s.lengthMm,
      widthMm: s.widthMm,
      usableW,
      usableH,
      margins,
      trimMax: Math.max(margins.top, margins.right, margins.bottom, margins.left),
      sheetGrain: s.sheetGrain ?? config.sheetGrain,
      unitPriceLkr: s.unitPriceLkr !== undefined ? s.unitPriceLkr : null,
      availableCount: countLimit,
    });
  }

  if (stockPool.length === 0) {
    return {
      valid: false,
      error: 'validation.invalidStockSize',
      sheetLengthMm: config.sheetLengthMm,
      sheetWidthMm: config.sheetWidthMm,
      kerfMm,
      edgeTrimMm: trimMax,
      marginsMm: globalMargins,
      sheetGrain: config.sheetGrain,
      strategyUsed: 'none',
      totalSheetsUsed: 0,
      fullSheetsUsed: 0,
      offcutsUsedCount: 0,
      totalPiecesPlaced: 0,
      totalSheetAreaSqM: 0,
      totalUsedAreaSqM: 0,
      totalWasteAreaSqM: 0,
      overallUtilizationPercent: 0,
      overallWastePercent: 0,
      netPlusReusablePercent: 0,
      reusableOffcutAreaSqM: 0,
      totalReusableOffcuts: 0,
      estimatedFullSheetCostLkr: null,
      sheetBreakdownSummary: '0 sheets',
      sheets: [],
      offcutUsage: [],
      unplacedParts: [],
      alternatives: [],
    };
  }

  const placeablePieces: ExpandedPiece[] = [];
  const baseUnplacedParts: UnplacedPartIssue[] = [];

  for (const part of parts) {
    if (
      !Number.isFinite(part.lengthMm) ||
      !Number.isFinite(part.widthMm) ||
      part.lengthMm <= 0 ||
      part.widthMm <= 0 ||
      part.quantity <= 0
    ) {
      baseUnplacedParts.push({
        partId: part.id,
        name: part.name,
        lengthMm: part.lengthMm,
        widthMm: part.widthMm,
        quantity: part.quantity,
        reason: 'invalid_dimensions',
      });
      continue;
    }

    const fitsAnyStock = stockPool.some((st) => {
      const allowed = getAllowedOrientations(
        part.lengthMm,
        part.widthMm,
        part.grainLock,
        st.sheetGrain,
        config.allowRotation
      );
      return allowed.some((o) => o.w <= st.usableW + EPS && o.h <= st.usableH + EPS);
    });

    const fitsAnyOffcut = availableOffcuts.some((off) => {
      const offGrain: 'length' | 'width' =
        off.grainDirection === 'width'
          ? 'width'
          : off.grainDirection === 'length'
            ? 'length'
            : config.sheetGrain;
      const offAllowed = getAllowedOrientations(
        part.lengthMm,
        part.widthMm,
        part.grainLock,
        offGrain,
        config.allowRotation
      );
      return offAllowed.some((o) => o.w <= off.lengthMm + EPS && o.h <= off.widthMm + EPS);
    });

    if (!fitsAnyStock && !fitsAnyOffcut) {
      const fitsIfRotatedOnAnyStock = stockPool.some(
        (st) =>
          (part.lengthMm <= st.usableW + EPS && part.widthMm <= st.usableH + EPS) ||
          (part.widthMm <= st.usableW + EPS && part.lengthMm <= st.usableH + EPS)
      );

      baseUnplacedParts.push({
        partId: part.id,
        name: part.name,
        lengthMm: part.lengthMm,
        widthMm: part.widthMm,
        quantity: part.quantity,
        reason: fitsIfRotatedOnAnyStock ? 'grain_rotation_blocked' : 'exceeds_sheet',
      });
      continue;
    }

    for (let q = 0; q < part.quantity; q++) {
      placeablePieces.push({
        instanceId: `${part.id}#${q + 1}`,
        partId: part.id,
        name: part.name,
        lengthMm: part.lengthMm,
        widthMm: part.widthMm,
        grainLock: part.grainLock,
      });
    }
  }

  const orders: SortOrder[] = ['area_desc', 'max_side_desc', 'perimeter_desc'];
  const splits: SplitHeuristic[] = ['shorter_axis', 'longer_axis', 'max_remnant'];
  const orientModes: OrientMode[] = ['tiling_efficiency', 'short_side'];
  const multiStock = stockPool.length > 1;
  const pickModes: StockPickMode[] = multiStock
    ? ['smallest_fit', 'largest_sheet', 'best_cost']
    : ['smallest_fit'];

  const allCandidates: LayoutAlternative[] = [];

  if (placeablePieces.length > 0) {
    for (const pickMode of pickModes) {
      for (const orientMode of orientModes) {
        for (const order of orders) {
          const sorted = sortPieces(placeablePieces, order);
          for (const split of splits) {
            const { bins, unplacedDuringPack } = packWithStrategy(
              sorted,
              stockPool,
              kerfMm,
              config.sheetGrain,
              config.allowRotation,
              availableOffcuts,
              split,
              pickMode,
              orientMode
            );

            const strategyKey = `${order} + ${split} + ${orientMode}${multiStock ? ` + ${pickMode}` : ''}`;
            const humanLabel = formatHumanStrategyName(
              order,
              split,
              orientMode,
              pickMode,
              multiStock
            );
            const alt = buildAlternativeSummary(
              `alt-${pickMode}-${orientMode}-${order}-${split}`,
              humanLabel,
              strategyKey,
              bins,
              unplacedDuringPack,
              minReusableLen,
              minReusableWid
            );
            allCandidates.push(alt);
          }
        }
      }
    }
  }

  // Sort candidates: fewest unplaced -> highest overall utilisation / lowest total sheet area -> fewest sheets -> max reusable offcut area
  const ranked = [...allCandidates].sort((a, b) => {
    const unplacedA = a.unplacedAfterPacking.reduce((s, u) => s + u.quantity, 0);
    const unplacedB = b.unplacedAfterPacking.reduce((s, u) => s + u.quantity, 0);
    if (unplacedA !== unplacedB) return unplacedA - unplacedB;

    if (Math.abs(a.totalSheetAreaSqM - b.totalSheetAreaSqM) > 1e-4) {
      return a.totalSheetAreaSqM - b.totalSheetAreaSqM;
    }
    if (a.fullSheetsUsed !== b.fullSheetsUsed) {
      return a.fullSheetsUsed - b.fullSheetsUsed;
    }
    if (Math.abs(b.overallUtilizationPercent - a.overallUtilizationPercent) > 0.05) {
      return b.overallUtilizationPercent - a.overallUtilizationPercent;
    }
    return b.reusableOffcutAreaSqM - a.reusableOffcutAreaSqM;
  });

  // Deduplicate alternatives by signature so the user compares genuinely different layouts
  const distinctAlternatives: LayoutAlternative[] = [];
  const seenSignatures = new Set<string>();
  for (const cand of ranked) {
    const sig = [
      cand.sheetBreakdownSummary,
      cand.overallUtilizationPercent.toFixed(1),
      cand.reusableOffcutAreaSqM.toFixed(2),
      cand.totalReusableOffcuts,
    ].join('|');
    if (!seenSignatures.has(sig)) {
      seenSignatures.add(sig);
      distinctAlternatives.push({
        ...cand,
        label:
          distinctAlternatives.length === 0
            ? `Recommended · ${cand.label}`
            : cand.label,
      });
    }
    if (distinctAlternatives.length >= 6) break;
  }

  // Also ensure a "Max Offcut Yield" candidate is included if not already among top 6
  if (ranked.length > 1) {
    const bestOffcutCand = [...ranked].sort((a, b) => {
      if (a.fullSheetsUsed !== b.fullSheetsUsed) return a.fullSheetsUsed - b.fullSheetsUsed;
      return b.reusableOffcutAreaSqM - a.reusableOffcutAreaSqM;
    })[0];
    if (bestOffcutCand && !distinctAlternatives.some((d) => d.id === bestOffcutCand.id)) {
      distinctAlternatives.push({
        ...bestOffcutCand,
        label: `Max Reusable Offcuts · ${bestOffcutCand.label}`,
      });
    }
  }

  const primary = distinctAlternatives[0] ?? null;
  const combinedUnplaced: UnplacedPartIssue[] = [
    ...baseUnplacedParts,
    ...(primary?.unplacedAfterPacking ?? []),
  ];

  const primaryStock = stockPool[0];

  return {
    valid: true,
    sheetLengthMm: primaryStock.lengthMm,
    sheetWidthMm: primaryStock.widthMm,
    kerfMm,
    edgeTrimMm: trimMax,
    marginsMm: globalMargins,
    sheetGrain: config.sheetGrain,
    strategyUsed: primary?.strategyUsed ?? 'area_desc + shorter_axis',
    totalSheetsUsed: primary?.totalSheetsUsed ?? 0,
    fullSheetsUsed: primary?.fullSheetsUsed ?? 0,
    offcutsUsedCount: primary?.offcutsUsedCount ?? 0,
    totalPiecesPlaced: primary?.totalPiecesPlaced ?? 0,
    totalSheetAreaSqM: primary?.totalSheetAreaSqM ?? 0,
    totalUsedAreaSqM: primary?.totalUsedAreaSqM ?? 0,
    totalWasteAreaSqM: primary?.totalWasteAreaSqM ?? 0,
    overallUtilizationPercent: primary?.overallUtilizationPercent ?? 0,
    overallWastePercent: primary?.overallWastePercent ?? 0,
    netPlusReusablePercent: primary?.netPlusReusablePercent ?? 0,
    reusableOffcutAreaSqM: primary?.reusableOffcutAreaSqM ?? 0,
    totalReusableOffcuts: primary?.totalReusableOffcuts ?? 0,
    estimatedFullSheetCostLkr: primary?.estimatedFullSheetCostLkr ?? null,
    sheetBreakdownSummary: primary?.sheetBreakdownSummary ?? '0 sheets',
    sheets: primary?.sheets ?? [],
    offcutUsage: primary?.offcutUsage ?? [],
    unplacedParts: combinedUnplaced,
    alternatives: distinctAlternatives,
  };
}

export interface AppliedOffcutChanges {
  updatedUsedOffcuts: SavedOffcut[];
  newRemnantOffcuts: SavedOffcut[];
}

/**
 * Pure helper to mark consumed saved offcuts as 'used' and generate updated SavedOffcut
 * records for any remaining reusable remnants from used offcuts or full sheets.
 */
export function buildOffcutConsumptionUpdates(params: {
  savedOffcuts: SavedOffcut[];
  layout: Pick<LayoutAlternative, 'offcutUsage' | 'sheets'>;
  includeRemainingFromUsedOffcuts: boolean;
  includeFullSheetRemnantIds: string[];
  activePreset: MaterialPreset | null;
  createId: (prefix: string) => string;
  nowIso?: string;
}): AppliedOffcutChanges {
  const now = params.nowIso ?? new Date().toISOString();
  const usedIds = new Set(params.layout.offcutUsage.map((u) => u.offcutId));

  const updatedUsedOffcuts: SavedOffcut[] = params.savedOffcuts
    .filter((o) => usedIds.has(o.id))
    .map((o) => ({
      ...o,
      status: 'used' as const,
      notes: o.notes
        ? `${o.notes} · Consumed in cut layout`
        : 'Consumed in cut layout',
    }));

  const newRemnantOffcuts: SavedOffcut[] = [];

  if (params.includeRemainingFromUsedOffcuts) {
    for (const usage of params.layout.offcutUsage) {
      const parent = params.savedOffcuts.find((o) => o.id === usage.offcutId);
      for (const rem of usage.remainingReusableOffcuts) {
        newRemnantOffcuts.push({
          id: params.createId('offcut'),
          label: `${usage.label} Remnant (${Math.round(rem.lengthMm)}×${Math.round(rem.widthMm)} mm)`,
          materialPresetId: parent?.materialPresetId ?? params.activePreset?.id ?? null,
          materialCategory: parent?.materialCategory ?? params.activePreset?.category,
          lengthMm: rem.lengthMm,
          widthMm: rem.widthMm,
          thicknessMm: parent?.thicknessMm ?? params.activePreset?.thicknessMm ?? 18,
          quantity: 1,
          grainDirection: parent?.grainDirection ?? 'none',
          location: parent?.location,
          sourceJob: parent?.sourceJob,
          status: 'available',
          notes: `Remaining remnant after cutting ${usage.piecesCut} piece(s) from ${usage.label}`,
          createdAt: now,
        });
      }
    }
  }

  const selectedFullIds = new Set(params.includeFullSheetRemnantIds);
  for (const sh of params.layout.sheets) {
    if (sh.sheetSource !== 'full_sheet') continue;
    for (const cand of sh.reusableOffcuts) {
      if (!selectedFullIds.has(cand.id)) continue;
      newRemnantOffcuts.push({
        id: params.createId('offcut'),
        label: `${sh.sourceLabel.split('(')[0].trim()} Remnant (${Math.round(cand.lengthMm)}×${Math.round(cand.widthMm)} mm)`,
        materialPresetId: sh.stockId && sh.stockId !== 'custom' ? sh.stockId : (params.activePreset?.id ?? null),
        materialCategory: params.activePreset?.category,
        lengthMm: cand.lengthMm,
        widthMm: cand.widthMm,
        thicknessMm: params.activePreset?.thicknessMm ?? 18,
        quantity: 1,
        grainDirection: sh.sheetGrain,
        status: 'available',
        notes: `Leftover remnant from Board ${sh.sheetIndex} cut layout`,
        createdAt: now,
      });
    }
  }

  return { updatedUsedOffcuts, newRemnantOffcuts };
}
