import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_MATERIAL_PRESETS } from '../storage/seedData';
import type { StudioFurnitureType } from '../types/karumate';
import {
  buildFurnitureStudioPlan,
  convertStudioSpecUnit,
  createDefaultStudioSpec,
  studioPlanToCostLineItems,
} from './furnitureStudio';

const ALL_TYPES: StudioFurnitureType[] = [
  'wardrobe',
  'kitchen_cupboard',
  'office_table',
  'bed',
  'bookshelf',
  'shoe_rack',
  'drawer_chest',
  'tv_cabinet',
  'custom',
];

test('All 9 furniture types generate valid plans, 3-view drawings, 3D parts, materials, hardware, and edge banding', () => {
  for (const type of ALL_TYPES) {
    const spec = createDefaultStudioSpec(type, 'mm', 'preset-ply-18-8x4', 'preset-ply-12-8x4', 10);
    const plan = buildFurnitureStudioPlan(spec, { presets: DEFAULT_MATERIAL_PRESETS });
    assert.equal(plan.valid, true, `Expected ${type} to be valid`);
    assert.ok(plan.components.length >= 2, `Expected ${type} components`);
    assert.ok(plan.cutParts.length >= 2, `Expected ${type} cutParts`);
    assert.ok(plan.boxes3d.length >= 4, `Expected ${type} 3D parts`);
    assert.ok(plan.orthographic.front.rects.length >= 2, `Expected ${type} front rects`);
    assert.ok(plan.orthographic.side.rects.length >= 2, `Expected ${type} side rects`);
    assert.ok(plan.orthographic.top.rects.length >= 1, `Expected ${type} top rects`);
    assert.equal(plan.hardware.valid, true);
    assert.equal(plan.edgeBanding.valid, true);
  }
});

test('Wardrobe 100x200x60 cm matches tapered leg, 2-door, 2-drawer & hanging rod architecture', () => {
  const spec = createDefaultStudioSpec('wardrobe', 'cm', 'preset-ply-18-8x4', 'preset-ply-12-8x4', 10);
  const plan = buildFurnitureStudioPlan(spec, { presets: DEFAULT_MATERIAL_PRESETS });

  assert.equal(plan.valid, true);
  assert.equal(plan.dimensionsMm.widthMm, 1000);
  assert.equal(plan.dimensionsMm.heightMm, 2000);
  assert.equal(plan.dimensionsMm.depthMm, 600);
  assert.equal(plan.dimensionsMm.baseHeightMm, 200);
  assert.equal(plan.hangingRodCount, 1);

  const taperedLegs = plan.boxes3d.filter((b) => b.role === 'leg' && (b.taperBottomRatio ?? 1) < 1);
  assert.equal(taperedLegs.length, 4);

  const doors = plan.boxes3d.filter((b) => b.role === 'door');
  const drawers = plan.boxes3d.filter((b) => b.role === 'drawer');
  assert.equal(doors.length, 2);
  assert.equal(drawers.length, 2);

  // Hardware: hinges, handles, telescopic slides
  const hinges = plan.hardware.rows.find((r) => r.key === 'hinges');
  const slides = plan.hardware.rows.find((r) => r.key === 'slides');
  assert.ok((hinges?.quantity ?? 0) >= 6); // tall doors trigger >= 3 hinges each
  assert.equal(slides?.quantity, 2);
});

test('Joinery construction rule (over_sides vs between_sides) updates Top/Bottom and Side cut dimensions', () => {
  const baseSpec = createDefaultStudioSpec('kitchen_cupboard', 'mm', 'preset-ply-18-8x4', 'preset-ply-12-8x4', 10);

  const overSpec = {
    ...baseSpec,
    rules: { ...baseSpec.rules, joineryConstruction: 'over_sides' as const },
  };
  const betweenSpec = {
    ...baseSpec,
    rules: { ...baseSpec.rules, joineryConstruction: 'between_sides' as const },
  };

  const overPlan = buildFurnitureStudioPlan(overSpec, { presets: DEFAULT_MATERIAL_PRESETS });
  const betweenPlan = buildFurnitureStudioPlan(betweenSpec, { presets: DEFAULT_MATERIAL_PRESETS });

  const overTopBtm = overPlan.components.find((c) => c.id === 'comp-top-btm')!;
  const betweenTopBtm = betweenPlan.components.find((c) => c.id === 'comp-top-btm')!;
  const overSide = overPlan.components.find((c) => c.id === 'comp-sides')!;
  const betweenSide = betweenPlan.components.find((c) => c.id === 'comp-sides')!;

  assert.equal(overTopBtm.lengthMm, 1200);
  assert.equal(betweenTopBtm.lengthMm, 1200 - 36);
  assert.equal(overSide.lengthMm, betweenSide.lengthMm - 36);
});

test('Unit conversion and backMethod=none behave cleanly', () => {
  const mmSpec = createDefaultStudioSpec('bookshelf', 'mm', 'preset-ply-18-8x4', 'preset-ply-12-8x4', 10);
  const cmSpec = convertStudioSpecUnit(mmSpec, 'cm');
  assert.equal(cmSpec.width, 90);
  assert.equal(cmSpec.height, 185);
  assert.equal(cmSpec.depth, 34);

  const noBackSpec = { ...cmSpec, rules: { ...cmSpec.rules, backMethod: 'none' as const } };
  const noBackPlan = buildFurnitureStudioPlan(noBackSpec, { presets: DEFAULT_MATERIAL_PRESETS });
  assert.equal(noBackPlan.components.some((c) => c.id === 'comp-back'), false);
});

test('Priced materials + hardware aggregate LKR cost breakdown and CostLineItem handoff', () => {
  const spec = createDefaultStudioSpec('wardrobe', 'mm', 'preset-ply-18-8x4', 'preset-ply-12-8x4', 10);
  const pricedPresets = DEFAULT_MATERIAL_PRESETS.map((p) => ({
    ...p,
    unitPriceLkr: p.id === 'preset-ply-18-8x4' ? 12500 : 8500,
  }));

  const plan = buildFurnitureStudioPlan(spec, {
    presets: pricedPresets,
    hardwarePrices: { hingePriceLkr: 650, handlePriceLkr: 450, slidePairPriceLkr: 2400 },
    edgeBandPricePerRollLkr: 3200,
  });

  assert.ok(plan.costBreakdown.materialsCostLkr !== null && plan.costBreakdown.materialsCostLkr > 0);
  assert.ok(plan.costBreakdown.hardwareCostLkr !== null && plan.costBreakdown.hardwareCostLkr > 0);
  assert.ok(plan.costBreakdown.edgeBandingCostLkr !== null && plan.costBreakdown.edgeBandingCostLkr > 0);
  assert.ok(plan.costBreakdown.totalEstimatedCostLkr !== null && plan.costBreakdown.totalEstimatedCostLkr > 0);

  const items = studioPlanToCostLineItems(plan, pricedPresets, 3200);
  assert.ok(items.length >= 3);
  assert.ok(items.some((i) => i.lineTotalLkr > 0));
});

test('Invalid negative dimensions return valid=false safely', () => {
  const spec = createDefaultStudioSpec('wardrobe', 'mm', 'preset-ply-18-8x4', 'preset-ply-12-8x4', 10);
  spec.width = -100;
  const plan = buildFurnitureStudioPlan(spec, { presets: DEFAULT_MATERIAL_PRESETS });
  assert.equal(plan.valid, false);
});
