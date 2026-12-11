import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertAllUnits,
  convertLength,
  feetAndInchesToMm,
  formatFeetAndInchesBreakdown,
  formatMeasure,
  mmToFeetAndInches,
} from './units';
import { calculateGeometry } from './geometry';
import {
  calculateSheetEstimate,
  calculateSingleSheetYield,
  calculateTimberEstimate,
} from './materials';
import { summarizeCutList } from './cutlist';
import { calculateCostEstimate } from './costing';
import type { MaterialPreset } from '../types/karumate';

test('exact unit conversions across mm, cm, m, in, ft', () => {
  assert.equal(convertLength(1, 'in', 'mm'), 25.4);
  assert.equal(convertLength(1, 'ft', 'mm'), 304.8);
  assert.equal(convertLength(8, 'ft', 'in'), 96);
  assert.equal(convertLength(2400, 'mm', 'm'), 2.4);
  assert.equal(convertLength(150, 'cm', 'mm'), 1500);

  const all = convertAllUnits(1, 'ft');
  assert.equal(all.mm, 304.8);
  assert.equal(all.cm, 30.48);
  assert.equal(all.m, 0.3048);
  assert.equal(all.in, 12);
  assert.equal(all.ft, 1);
});

test('compound feet and inches conversion preserves accuracy', () => {
  const mm = feetAndInchesToMm(6, 3.5); // 6ft 3.5in = 75.5in = 1917.7mm
  assert.ok(Math.abs(mm - 1917.7) < 1e-9);
  const back = mmToFeetAndInches(mm);
  assert.equal(back.feet, 6);
  assert.ok(Math.abs(back.inches - 3.5) < 1e-9);
});

test('formatMeasure eliminates floating point noise without mutating valid decimals', () => {
  assert.equal(formatMeasure(0.1 + 0.2), '0.3');
  assert.equal(formatMeasure(12.3456), '12.3456');
});

test('geometry calculator computes area, perimeter, volume, and 2D/3D diagonals', () => {
  const res = calculateGeometry({
    lengthRaw: '3',
    widthRaw: '4',
    heightRaw: '5',
    unit: 'ft',
  });
  assert.equal(res.valid, true);
  assert.equal(res.areaSqUnit, 12);
  assert.equal(res.perimeterUnit, 14);
  assert.ok(Math.abs(res.diagonal2dUnit - 5) < 1e-9); // 3-4-5 squaring check
  assert.ok(Math.abs((res.volumeCuFt ?? 0) - 60) < 1e-9);
  assert.ok(Math.abs((res.diagonal3dUnit ?? 0) - Math.hypot(3, 4, 5)) < 1e-9);
});

test('geometry calculator rejects invalid or empty dimensions', () => {
  const res = calculateGeometry({
    lengthRaw: '',
    widthRaw: '-5',
    heightRaw: 'abc',
    unit: 'mm',
  });
  assert.equal(res.valid, false);
  assert.equal(res.errors.length, 'validation.positiveLength');
  assert.equal(res.errors.width, 'validation.positiveWidth');
  assert.equal(res.errors.height, 'validation.positiveHeight');
});

test('sheet material estimator applies wastage and flags oversized parts', () => {
  // 8ft x 4ft sheet = 2438.4 x 1219.2 mm
  const sheetRes = calculateSheetEstimate({
    targetLengthRaw: '1219.2',
    targetWidthRaw: '1219.2',
    quantityRaw: '2',
    targetUnit: 'mm',
    sheetLengthMm: 2438.4,
    sheetWidthMm: 1219.2,
    wastagePercentRaw: '10',
    unitPriceLkr: 14000,
  });
  assert.equal(sheetRes.valid, true);
  assert.equal(sheetRes.oversizedPartWarning, false);
  assert.ok(Math.abs(sheetRes.exactSheets - 1.1) < 1e-9);
  assert.equal(sheetRes.estimatedSheets, 2);
  assert.equal(sheetRes.estimatedCostLkr, 28000);

  // Part wider than sheet in both orientations triggers oversizedPartWarning
  const oversized = calculateSheetEstimate({
    targetLengthRaw: '2600',
    targetWidthRaw: '1300',
    quantityRaw: '1',
    targetUnit: 'mm',
    sheetLengthMm: 2438.4,
    sheetWidthMm: 1219.2,
    wastagePercentRaw: '0',
  });
  assert.equal(oversized.oversizedPartWarning, true);
});

test('timber estimator calculates running length, pieces, and cubic feet volume', () => {
  const timber = calculateTimberEstimate({
    requiredLengthRaw: '6',
    lengthUnit: 'ft',
    quantityRaw: '4',
    stockWidthMm: 101.6, // 4 in
    stockThicknessMm: 50.8, // 2 in
    stockLengthMm: 3657.6, // 12 ft
    wastagePercentRaw: '0',
  });
  assert.equal(timber.valid, true);
  assert.ok(Math.abs(timber.netLinearFt - 24) < 1e-9);
  assert.equal(timber.estimatedStockPieces, 2);
  // 24 ft * (4/12 ft) * (2/12 ft) = 1.3333... cu ft
  assert.ok(Math.abs(timber.netVolumeCuFt - 4 / 3) < 1e-6);
});

test('cut list summary groups by material and computes estimated sheets without hardcoded prices', () => {
  const presets: MaterialPreset[] = [
    {
      id: 'ply-18',
      name: '18mm Plywood (8x4 ft)',
      category: 'plywood',
      unitType: 'sheet',
      lengthMm: 2438.4,
      widthMm: 1219.2,
      thicknessMm: 18,
      displayUnit: 'mm',
      unitPriceLkr: null,
      isCustom: false,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  const summary = summarizeCutList(
    [
      {
        id: 'p1',
        name: 'Side',
        length: 2000,
        width: 600,
        thickness: 18,
        unit: 'mm',
        quantity: 2,
        materialPresetId: 'ply-18',
      },
      {
        id: 'p2',
        name: 'Shelf',
        length: 800,
        width: 550,
        thickness: 18,
        unit: 'mm',
        quantity: 3,
        materialPresetId: 'ply-18',
      },
    ],
    presets,
    10
  );
  assert.equal(summary.totalPartsCount, 5);
  assert.equal(summary.groups.length, 1);
  assert.equal(summary.totalEstimatedCostLkr, null);
  assert.ok(summary.groups[0].estimatedRequiredUnits >= 2);
});

test('cost calculator computes LKR totals accurately in markup and margin modes', () => {
  const markup = calculateCostEstimate({
    materialItems: [
      {
        id: '1',
        label: 'Plywood',
        materialPresetId: null,
        quantity: 4,
        unitLabel: 'sheets',
        unitPriceLkr: 10000,
        lineTotalLkr: 40000,
      },
    ],
    labourCostRaw: '15000',
    transportCostRaw: '5000',
    additionalExpensesRaw: '0',
    profitPercentRaw: '20',
    pricingMode: 'markup',
  });
  assert.equal(markup.valid, true);
  assert.equal(markup.subtotalCostLkr, 60000);
  assert.equal(markup.profitAmountLkr, 12000);
  assert.equal(markup.finalQuotationLkr, 72000);

  const margin = calculateCostEstimate({
    materialItems: [],
    labourCostRaw: '80000',
    transportCostRaw: '0',
    additionalExpensesRaw: '0',
    profitPercentRaw: '20',
    pricingMode: 'margin',
  });
  assert.equal(margin.valid, true);
  assert.equal(margin.finalQuotationLkr, 100000);
  assert.equal(margin.profitAmountLkr, 20000);

  const invalidMargin = calculateCostEstimate({
    materialItems: [],
    labourCostRaw: '1000',
    transportCostRaw: '0',
    additionalExpensesRaw: '0',
    profitPercentRaw: '100',
    pricingMode: 'margin',
  });
  assert.equal(invalidMargin.valid, false);
  assert.equal(invalidMargin.errors.profitPercent, 'validation.marginBelow100');
});

test('formatFeetAndInchesBreakdown and calculateSingleSheetYield compute accurate workshop helpers', () => {
  const breakdown = formatFeetAndInchesBreakdown(feetAndInchesToMm(6, 6.75));
  assert.equal(breakdown.decimalLabel, '6 ft 6.75 in');
  assert.equal(breakdown.tapeFractionLabel, `6' 6 3/4"`);

  const yieldInfo = calculateSingleSheetYield(1200, 600, 2440, 1220);
  assert.equal(yieldInfo.normalCount, 4);
  assert.equal(yieldInfo.rotatedCount, 4);
  assert.equal(yieldInfo.bestCount, 4);
});
