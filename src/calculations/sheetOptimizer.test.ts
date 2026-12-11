import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOffcutConsumptionUpdates,
  optimizeSheetCutting,
} from './sheetOptimizer';
import type { SavedOffcut } from '../types/karumate';

test('kerf width enforces saw blade clearance between adjacent parts', () => {
  // Sheet: 2400 x 1200 mm. Two 1200 x 1200 parts fit on 1 sheet with 0mm kerf,
  // but require 2 sheets when 3mm saw kerf is enforced (1200 + 3 + 1200 = 2403 > 2400).
  const noKerf = optimizeSheetCutting(
    [{ id: 'p1', name: 'Half Sheet', lengthMm: 1200, widthMm: 1200, quantity: 2, grainLock: 'none' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 0,
      sheetGrain: 'length',
      allowRotation: true,
    }
  );
  assert.equal(noKerf.totalSheetsUsed, 1);
  assert.equal(noKerf.totalPiecesPlaced, 2);

  const withKerf = optimizeSheetCutting(
    [{ id: 'p1', name: 'Half Sheet', lengthMm: 1200, widthMm: 1200, quantity: 2, grainLock: 'none' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'length',
      allowRotation: true,
    }
  );
  assert.equal(withKerf.totalSheetsUsed, 2);
  assert.equal(withKerf.totalPiecesPlaced, 2);
});

test('rotation restriction prevents 90-degree rotation when allowRotation is false', () => {
  const noRot = optimizeSheetCutting(
    [{ id: 'p1', name: 'Door Leaf', lengthMm: 1200, widthMm: 700, quantity: 3, grainLock: 'none' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'length',
      allowRotation: false,
    }
  );
  assert.equal(noRot.totalSheetsUsed, 3);
  assert.equal(noRot.sheets[0].placements[0].rotated, false);

  const withRot = optimizeSheetCutting(
    [{ id: 'p1', name: 'Door Leaf', lengthMm: 1200, widthMm: 700, quantity: 3, grainLock: 'none' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'length',
      allowRotation: true,
    }
  );
  assert.equal(withRot.totalSheetsUsed, 1);
  assert.equal(withRot.sheets[0].placements[0].rotated, true);
});

test('grain lock strictly enforces grain alignment even when rotation is globally enabled', () => {
  const grainLocked = optimizeSheetCutting(
    [{ id: 'p1', name: 'Grain Panel', lengthMm: 1200, widthMm: 700, quantity: 3, grainLock: 'length' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'length',
      allowRotation: true,
    }
  );
  assert.equal(grainLocked.totalSheetsUsed, 3);
  assert.ok(grainLocked.sheets.every((s) => s.placements.every((p) => !p.rotated)));

  const widthGrain = optimizeSheetCutting(
    [{ id: 'p1', name: 'Grain Panel', lengthMm: 1200, widthMm: 700, quantity: 3, grainLock: 'length' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'width',
      allowRotation: true,
    }
  );
  assert.equal(widthGrain.totalSheetsUsed, 1);
  assert.ok(widthGrain.sheets[0].placements.every((p) => p.rotated));
});

test('flags parts blocked by grain lock or exceeding sheet dimensions in unplacedParts', () => {
  const result = optimizeSheetCutting(
    [
      { id: 'p1', name: 'Tall Side', lengthMm: 1800, widthMm: 600, quantity: 2, grainLock: 'length' },
      { id: 'p2', name: 'Giant Top', lengthMm: 3000, widthMm: 500, quantity: 1, grainLock: 'none' },
    ],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'width',
      allowRotation: true,
    }
  );
  assert.equal(result.totalPiecesPlaced, 0);
  assert.equal(result.unplacedParts.length, 2);
  assert.equal(result.unplacedParts[0].reason, 'grain_rotation_blocked');
  assert.equal(result.unplacedParts[1].reason, 'exceeds_sheet');
});

test('placed pieces never overlap and stay within usable sheet bounds including asymmetric edge margins', () => {
  const result = optimizeSheetCutting(
    [
      { id: 'side', name: 'Side', lengthMm: 2100, widthMm: 580, quantity: 2, grainLock: 'length' },
      { id: 'tb', name: 'Top/Btm', lengthMm: 1164, widthMm: 580, quantity: 2, grainLock: 'none' },
      { id: 'shelf', name: 'Shelf', lengthMm: 572, widthMm: 520, quantity: 4, grainLock: 'none' },
    ],
    {
      sheetLengthMm: 2438.4,
      sheetWidthMm: 1219.2,
      kerfMm: 3.2,
      edgeMarginsMm: { top: 10, right: 5, bottom: 8, left: 12 },
      sheetGrain: 'length',
      allowRotation: true,
    }
  );

  assert.equal(result.valid, true);
  assert.equal(result.totalPiecesPlaced, 8);
  assert.ok(Math.abs(result.overallUtilizationPercent + result.overallWastePercent - 100) < 1e-6);
  assert.ok(result.alternatives.length >= 1);

  for (const sheet of result.sheets) {
    assert.ok(sheet.cutSteps.length === sheet.placements.length);
    for (let i = 0; i < sheet.placements.length; i++) {
      const a = sheet.placements[i];
      assert.ok(a.xMm >= 12 - 1e-6);
      assert.ok(a.yMm >= 10 - 1e-6);
      assert.ok(a.xMm + a.placedWidthMm <= 2438.4 - 5 + 1e-6);
      assert.ok(a.yMm + a.placedHeightMm <= 1219.2 - 8 + 1e-6);
      for (let j = i + 1; j < sheet.placements.length; j++) {
        const b = sheet.placements[j];
        const overlapX = a.xMm < b.xMm + b.placedWidthMm - 1e-6 && b.xMm < a.xMm + a.placedWidthMm - 1e-6;
        const overlapY = a.yMm < b.yMm + b.placedHeightMm - 1e-6 && b.yMm < a.yMm + a.placedHeightMm - 1e-6;
        assert.equal(overlapX && overlapY, false, `Pieces ${a.name} and ${b.name} overlap!`);
      }
    }
  }
});

test('consumes available saved offcuts first before cutting new full sheets and identifies reusable remnants', () => {
  const result = optimizeSheetCutting(
    [
      { id: 's1', name: 'Shelf 1', lengthMm: 800, widthMm: 500, quantity: 2, grainLock: 'none' },
      { id: 'p2', name: 'Large Panel', lengthMm: 2000, widthMm: 600, quantity: 1, grainLock: 'length' },
    ],
    {
      sheetLengthMm: 2438.4,
      sheetWidthMm: 1219.2,
      kerfMm: 3,
      edgeTrimMm: 0,
      sheetGrain: 'length',
      allowRotation: true,
      availableOffcuts: [
        {
          id: 'off-1',
          label: '18mm Ply Offcut',
          lengthMm: 1700,
          widthMm: 520,
          grainDirection: 'none',
        },
      ],
      minReusableOffcutLengthMm: 400,
      minReusableOffcutWidthMm: 300,
    }
  );

  assert.equal(result.valid, true);
  assert.equal(result.offcutsUsedCount, 1);
  assert.equal(result.fullSheetsUsed, 1);
  assert.equal(result.totalSheetsUsed, 2);
  assert.equal(result.totalPiecesPlaced, 3);
  assert.equal(result.sheets[0].sheetSource, 'offcut');
  assert.equal(result.sheets[0].placements.length, 2);
  assert.equal(result.sheets[1].sheetSource, 'full_sheet');
  assert.ok(result.totalReusableOffcuts >= 1);
  assert.ok(result.reusableOffcutAreaSqM > 0);
  assert.equal(result.offcutUsage.length, 1);
  assert.equal(result.offcutUsage[0].piecesCut, 2);
});

test('supports multiple sheet sizes and selects smaller sheets when parts fit efficiently', () => {
  // Batch of small cabinet shelves that fits completely inside 1 x 6x4ft sheet (1828.8 x 1219.2)
  // rather than needing a full 8x4ft sheet (2438.4 x 1219.2).
  const result = optimizeSheetCutting(
    [
      { id: 'sh', name: 'Cabinet Shelf', lengthMm: 880, widthMm: 550, quantity: 4, grainLock: 'none' },
    ],
    {
      sheetLengthMm: 2438.4,
      sheetWidthMm: 1219.2,
      kerfMm: 3.2,
      edgeTrimMm: 5,
      sheetGrain: 'length',
      allowRotation: true,
      stockSheets: [
        {
          id: 'ply-8x4',
          label: '18mm Plywood (8×4 ft)',
          lengthMm: 2438.4,
          widthMm: 1219.2,
          unitPriceLkr: 9800,
        },
        {
          id: 'ply-6x4',
          label: '18mm Plywood (6×4 ft)',
          lengthMm: 1828.8,
          widthMm: 1219.2,
          unitPriceLkr: 7400,
        },
      ],
    }
  );

  assert.equal(result.valid, true);
  assert.equal(result.fullSheetsUsed, 1);
  assert.equal(result.sheets[0].stockId, 'ply-6x4');
  assert.equal(result.estimatedFullSheetCostLkr, 7400);
  assert.ok(result.overallUtilizationPercent > 80);
  assert.ok(result.alternatives.length >= 2);
});

test('never invents prices when stock sheets lack unit prices and enforces stock count limits', () => {
  const result = optimizeSheetCutting(
    [{ id: 'panel', name: 'Door', lengthMm: 1800, widthMm: 800, quantity: 3, grainLock: 'length' }],
    {
      sheetLengthMm: 2400,
      sheetWidthMm: 1200,
      kerfMm: 3,
      sheetGrain: 'length',
      allowRotation: false,
      stockSheets: [
        {
          id: 'unpriced-limited',
          label: 'Limited Teak Sheet',
          lengthMm: 2400,
          widthMm: 1200,
          unitPriceLkr: null,
          availableCount: 2,
        },
      ],
    }
  );

  assert.equal(result.valid, true);
  assert.equal(result.fullSheetsUsed, 2);
  assert.equal(result.totalPiecesPlaced, 2);
  assert.equal(result.estimatedFullSheetCostLkr, null);
  assert.equal(result.unplacedParts.length, 1);
  assert.equal(result.unplacedParts[0].reason, 'stock_exhausted');
});

test('buildOffcutConsumptionUpdates marks used offcuts consumed and creates updated remaining remnant records', () => {
  const savedOffcuts: SavedOffcut[] = [
    {
      id: 'off-1',
      label: 'Teak Ply Offcut',
      materialPresetId: 'ply-18',
      materialCategory: 'plywood',
      lengthMm: 2000,
      widthMm: 700,
      thicknessMm: 18,
      quantity: 1,
      grainDirection: 'none',
      status: 'available',
      notes: 'Shelf leftover',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  const opt = optimizeSheetCutting(
    [{ id: 'p1', name: 'Side', lengthMm: 900, widthMm: 600, quantity: 1, grainLock: 'none' }],
    {
      sheetLengthMm: 2438.4,
      sheetWidthMm: 1219.2,
      kerfMm: 3,
      sheetGrain: 'length',
      allowRotation: true,
      availableOffcuts: [
        {
          id: 'off-1',
          label: 'Teak Ply Offcut',
          lengthMm: 2000,
          widthMm: 700,
          grainDirection: 'none',
        },
      ],
      minReusableOffcutLengthMm: 300,
      minReusableOffcutWidthMm: 200,
    }
  );

  let seq = 0;
  const changes = buildOffcutConsumptionUpdates({
    savedOffcuts,
    layout: opt,
    includeRemainingFromUsedOffcuts: true,
    includeFullSheetRemnantIds: [],
    activePreset: null,
    createId: (p) => `${p}-${++seq}`,
    nowIso: '2026-12-10T00:00:00.000Z',
  });

  assert.equal(changes.updatedUsedOffcuts.length, 1);
  assert.equal(changes.updatedUsedOffcuts[0].status, 'used');
  assert.ok(changes.newRemnantOffcuts.length >= 1);
  assert.equal(changes.newRemnantOffcuts[0].thicknessMm, 18);
  assert.equal(changes.newRemnantOffcuts[0].status, 'available');
});
