import type { CostLineItem, LengthUnit } from '../types/karumate';
import { cleanFloat, toMm } from './units';

export interface HardwareRules {
  /** Door height threshold above which a 3rd/4th hinge is triggered (e.g. 900 mm) */
  hingeHeightThresholdMm: number;
  /** Maximum spacing between hinges for tall doors (e.g. 500 mm) */
  hingeStepMm: number;
  /** Minimum hinges per door */
  minHingesPerDoor: number;
  /** Screws needed per hinge */
  screwsPerHinge: number;
  /** Handles per door */
  handlesPerDoor: number;
  /** Handles per drawer */
  handlesPerDrawer: number;
  /** Rear clearance subtracted from cabinet depth to choose slide length (e.g. 40 mm) */
  slideRearClearanceMm: number;
  /** Shelf width above which 6 pins are used instead of 4 (e.g. 800 mm) */
  wideShelfThresholdMm: number;
  /** Corner/L-brackets per fixed join/carcass corner */
  bracketsPerCornerSet: number;
  /** Assembly screws per bracket + extra carcass reserve % */
  screwsPerBracket: number;
  screwsPerCarcassJoin: number;
  spareScrewPercent: number;
}

export const DEFAULT_HARDWARE_RULES: HardwareRules = {
  hingeHeightThresholdMm: 900,
  hingeStepMm: 500,
  minHingesPerDoor: 2,
  screwsPerHinge: 4,
  handlesPerDoor: 1,
  handlesPerDrawer: 1,
  slideRearClearanceMm: 40,
  wideShelfThresholdMm: 800,
  bracketsPerCornerSet: 4,
  screwsPerBracket: 4,
  screwsPerCarcassJoin: 8,
  spareScrewPercent: 10,
};

export interface HardwarePricesLkr {
  hingePriceLkr: number | null;
  handlePriceLkr: number | null;
  slidePairPriceLkr: number | null;
  screwPriceLkr: number | null;
  shelfPinPriceLkr: number | null;
  bracketPriceLkr: number | null;
}

export const DEFAULT_HARDWARE_PRICES: HardwarePricesLkr = {
  hingePriceLkr: null,
  handlePriceLkr: null,
  slidePairPriceLkr: null,
  screwPriceLkr: null,
  shelfPinPriceLkr: null,
  bracketPriceLkr: null,
};

export interface HardwareEstimateInput {
  unit: LengthUnit;
  cabinetWidth: number;
  cabinetHeight: number;
  cabinetDepth: number;
  doorCount: number;
  doorHeight: number;
  drawerCount: number;
  adjustableShelfCount: number;
  shelfSpanWidth: number;
  carcassModulesCount: number;
  rules?: Partial<HardwareRules>;
  prices?: Partial<HardwarePricesLkr>;
}

export interface HardwareBreakdownRow {
  key: 'hinges' | 'handles' | 'slides' | 'screws' | 'shelfPins' | 'brackets';
  label: string;
  spec: string;
  quantity: number;
  unitLabel: string;
  unitPriceLkr: number | null;
  lineTotalLkr: number | null;
}

export interface HardwareEstimateResult {
  valid: boolean;
  error?: string;
  recommendedSlideLengthMm: number;
  hingesPerDoor: number;
  rows: HardwareBreakdownRow[];
  totalHardwareCostLkr: number | null;
  pricedItemsCount: number;
}

const STANDARD_SLIDE_LENGTHS_MM = [250, 300, 350, 400, 450, 500, 550, 600];

export function recommendDrawerSlideLengthMm(cabinetDepthMm: number, clearanceMm: number): number {
  const maxSlideMm = Math.max(0, cabinetDepthMm - Math.max(0, clearanceMm));
  let chosen = STANDARD_SLIDE_LENGTHS_MM[0];
  for (const std of STANDARD_SLIDE_LENGTHS_MM) {
    if (std <= maxSlideMm) {
      chosen = std;
    }
  }
  return chosen;
}

export function calculateHardwareEstimate(input: HardwareEstimateInput): HardwareEstimateResult {
  if (
    !Number.isFinite(input.cabinetWidth) ||
    !Number.isFinite(input.cabinetHeight) ||
    !Number.isFinite(input.cabinetDepth) ||
    input.cabinetWidth <= 0 ||
    input.cabinetHeight <= 0 ||
    input.cabinetDepth <= 0
  ) {
    return {
      valid: false,
      error: 'validation.positiveLength',
      recommendedSlideLengthMm: 0,
      hingesPerDoor: 0,
      rows: [],
      totalHardwareCostLkr: null,
      pricedItemsCount: 0,
    };
  }

  const rules: HardwareRules = { ...DEFAULT_HARDWARE_RULES, ...(input.rules ?? {}) };
  const prices: HardwarePricesLkr = { ...DEFAULT_HARDWARE_PRICES, ...(input.prices ?? {}) };

  const doorHeightMm = toMm(Math.max(0, input.doorHeight), input.unit);
  const cabinetDepthMm = toMm(input.cabinetDepth, input.unit);
  const shelfWidthMm = toMm(Math.max(0, input.shelfSpanWidth), input.unit);

  const doors = Math.max(0, Math.round(input.doorCount));
  const drawers = Math.max(0, Math.round(input.drawerCount));
  const shelves = Math.max(0, Math.round(input.adjustableShelfCount));
  const modules = Math.max(1, Math.round(input.carcassModulesCount));

  // Hinges per door rule
  let hingesPerDoor = rules.minHingesPerDoor;
  if (doors > 0 && doorHeightMm > rules.hingeHeightThresholdMm) {
    const extra = Math.ceil((doorHeightMm - rules.hingeHeightThresholdMm) / Math.max(150, rules.hingeStepMm));
    hingesPerDoor = rules.minHingesPerDoor + extra;
  }
  const totalHinges = doors * hingesPerDoor;

  // Handles
  const totalHandles = doors * rules.handlesPerDoor + drawers * rules.handlesPerDrawer;

  // Drawer slides
  const slideLenMm = recommendDrawerSlideLengthMm(cabinetDepthMm, rules.slideRearClearanceMm);
  const slidePairs = drawers;

  // Shelf pins
  const pinsPerShelf = shelfWidthMm >= rules.wideShelfThresholdMm ? 6 : 4;
  const totalShelfPins = shelves * pinsPerShelf;

  // Corner brackets
  const totalBrackets = modules * rules.bracketsPerCornerSet;

  // Screws: hinge screws + bracket screws + drawer slide screws (approx 8 per pair) + carcass screws + spare %
  const baseScrews =
    totalHinges * rules.screwsPerHinge +
    totalBrackets * rules.screwsPerBracket +
    slidePairs * 8 +
    modules * rules.screwsPerCarcassJoin;
  const totalScrews =
    baseScrews > 0 ? Math.ceil(baseScrews * (1 + Math.max(0, rules.spareScrewPercent) / 100)) : 0;

  const makeRow = (
    key: HardwareBreakdownRow['key'],
    label: string,
    spec: string,
    quantity: number,
    unitLabel: string,
    unitPriceLkr: number | null
  ): HardwareBreakdownRow => ({
    key,
    label,
    spec,
    quantity,
    unitLabel,
    unitPriceLkr,
    lineTotalLkr: unitPriceLkr !== null ? cleanFloat(quantity * unitPriceLkr, 2) : null,
  });

  const rows: HardwareBreakdownRow[] = [
    makeRow(
      'hinges',
      'Concealed / Butt Hinges',
      doors > 0 ? `${hingesPerDoor} per door (${Math.round(doorHeightMm)} mm tall)` : 'No doors configured',
      totalHinges,
      'pcs',
      prices.hingePriceLkr
    ),
    makeRow(
      'handles',
      'Cabinet Handles / Knobs',
      `${doors} door(s) + ${drawers} drawer(s)`,
      totalHandles,
      'pcs',
      prices.handlePriceLkr
    ),
    makeRow(
      'slides',
      'Telescopic Drawer Slides',
      drawers > 0 ? `${slideLenMm} mm length (${rules.slideRearClearanceMm} mm rear clearance)` : 'No drawers',
      slidePairs,
      'pairs',
      prices.slidePairPriceLkr
    ),
    makeRow(
      'shelfPins',
      'Shelf Support Pins',
      shelves > 0 ? `${pinsPerShelf} pins/shelf (span ${Math.round(shelfWidthMm)} mm)` : 'No adjustable shelves',
      totalShelfPins,
      'pcs',
      prices.shelfPinPriceLkr
    ),
    makeRow(
      'brackets',
      'Corner / Mounting Brackets',
      `${modules} unit(s) × ${rules.bracketsPerCornerSet} brackets`,
      totalBrackets,
      'pcs',
      prices.bracketPriceLkr
    ),
    makeRow(
      'screws',
      'Wood & Hardware Screws',
      `${baseScrews} net + ${rules.spareScrewPercent}% spare`,
      totalScrews,
      'pcs',
      prices.screwPriceLkr
    ),
  ];

  let pricedItemsCount = 0;
  let totalCost = 0;
  for (const r of rows) {
    if (r.quantity > 0 && r.lineTotalLkr !== null) {
      pricedItemsCount += 1;
      totalCost += r.lineTotalLkr;
    }
  }

  return {
    valid: true,
    recommendedSlideLengthMm: slideLenMm,
    hingesPerDoor: doors > 0 ? hingesPerDoor : 0,
    rows,
    totalHardwareCostLkr: pricedItemsCount > 0 ? cleanFloat(totalCost, 2) : null,
    pricedItemsCount,
  };
}

export function hardwareToCostLineItems(rows: HardwareBreakdownRow[]): CostLineItem[] {
  return rows
    .filter((r) => r.quantity > 0)
    .map((r, idx) => {
      const unitPrice = r.unitPriceLkr ?? 0;
      return {
        id: `hw-cost-${idx + 1}-${Date.now()}`,
        label: `${r.label} (${r.spec})`,
        materialPresetId: null,
        quantity: r.quantity,
        unitLabel: r.unitLabel,
        unitPriceLkr: unitPrice,
        lineTotalLkr: cleanFloat(r.quantity * unitPrice, 2),
      };
    });
}
