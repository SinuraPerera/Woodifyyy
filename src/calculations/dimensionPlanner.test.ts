import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFurniturePlan,
  convertPlannedPartsToCutParts,
  getDefaultPlanSpec,
} from './dimensionPlanner.ts';
import type { MaterialPreset } from '../types/karumate.ts';

test('wardrobe plan calculates exact internal bay widths, shelf spacing, and door leaf clearances', () => {
  const spec = getDefaultPlanSpec('wardrobe');
  const plan = buildFurniturePlan(spec);

  assert.equal(plan.valid, true);
  assert.equal(plan.summary.overallWidthMm, 1200);
  // 1200 - 2*18 = 1164 internal width
  assert.equal(plan.summary.internalWidthMm, 1164);
  // 1 vertical divider -> (1164 - 18) / 2 = 573 mm per bay
  assert.equal(plan.summary.bayWidthMm, 573);
  // 2 doors with 3mm gap: (1200 - 3*3) / 2 = 595.5 mm
  assert.equal(plan.summary.doorLeafWidthMm, 595.5);
  assert.equal(plan.views.length, 2);
  assert.ok(plan.parts.some((p) => p.name === 'Internal Shelf' && p.quantity === 8));
});

test('table plan generates front and plan views with knee clearance and apron dimensions', () => {
  const spec = getDefaultPlanSpec('table');
  const plan = buildFurniturePlan(spec);

  assert.equal(plan.valid, true);
  // 750 height - 25 top - 90 apron = 635 mm under-table knee clearance
  assert.equal(plan.summary.underClearanceMm, 635);
  assert.equal(plan.views.length, 2);
  const longApron = plan.parts.find((p) => p.name === 'Long Apron Rail');
  assert.ok(longApron);
  // 1500 - 2*30 overhang - 2*65 leg = 1310 mm
  assert.equal(longApron.lengthMm, 1310);
});

test('door and bed plans enforce physical clearance checks and generate valid parts', () => {
  const doorPlan = buildFurniturePlan(getDefaultPlanSpec('door'));
  assert.equal(doorPlan.valid, true);
  // 900 - 2*45 frame - 2*3 gap = 804 mm leaf width
  assert.equal(doorPlan.summary.doorLeafWidthMm, 804);

  const bedPlan = buildFurniturePlan(getDefaultPlanSpec('bed'));
  assert.equal(bedPlan.valid, true);
  assert.equal(bedPlan.summary.underClearanceMm, 220);

  const invalidSpec = getDefaultPlanSpec('wardrobe');
  invalidSpec.widthMm = 30;
  const invalidPlan = buildFurniturePlan(invalidSpec);
  assert.equal(invalidPlan.valid, false);
  assert.ok(invalidPlan.errors.length > 0);
});

test('convertPlannedPartsToCutParts matches presets and converts units accurately', () => {
  const plan = buildFurniturePlan(getDefaultPlanSpec('cupboard'));
  const presets: MaterialPreset[] = [
    {
      id: 'preset-ply-18',
      name: '18mm Plywood',
      category: 'plywood',
      unitType: 'sheet',
      lengthMm: 2438.4,
      widthMm: 1219.2,
      thicknessMm: 18,
      displayUnit: 'ft',
      unitPriceLkr: null,
      isCustom: false,
      updatedAt: '2026-12-08T00:00:00.000Z',
    },
    {
      id: 'preset-ply-12',
      name: '12mm Plywood',
      category: 'plywood',
      unitType: 'sheet',
      lengthMm: 2438.4,
      widthMm: 1219.2,
      thicknessMm: 12,
      displayUnit: 'ft',
      unitPriceLkr: null,
      isCustom: false,
      updatedAt: '2026-12-08T00:00:00.000Z',
    },
  ];

  let count = 0;
  const cutParts = convertPlannedPartsToCutParts(plan.parts, 'cm', presets, (p) => `${p}-${++count}`);
  assert.equal(cutParts.length, plan.parts.length);
  const sidePart = cutParts.find((p) => p.name === 'Side Panel');
  assert.ok(sidePart);
  assert.equal(sidePart.unit, 'cm');
  assert.equal(sidePart.length, 85);
  assert.equal(sidePart.materialPresetId, 'preset-ply-18');
});
