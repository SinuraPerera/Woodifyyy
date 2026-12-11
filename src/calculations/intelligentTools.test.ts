import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateJoinery } from './joinery';
import {
  calculateHardwareEstimate,
  hardwareToCostLineItems,
  recommendDrawerSlideLengthMm,
} from './hardware';
import {
  calculateEdgeBanding,
  edgeBandingPartsFromCutList,
  edgeBandingToCostLineItem,
  edgeFlagsFromPreset,
} from './edgeBanding';
import {
  calculateCompoundMiter,
  calculatePolygonAndArch,
  calculateRoofRafter,
  calculateSlopePitch,
  calculateStaircase,
} from './advancedGeometry';

test('joinery calculator calculates exact dovetail, mortise & tenon, dado, rebate, butt, and mitre dimensions', () => {
  const dt = calculateJoinery({
    jointType: 'dovetail',
    unit: 'mm',
    stockThicknessRaw: '18',
    jointWidthRaw: '180',
    dovetailSlope: 8,
    requestedTails: 4,
  });
  assert.equal(dt.valid, true);
  assert.equal(dt.diagramParams.count, 4);
  assert.ok(Math.abs(dt.diagramParams.angleDeg - 7.125) < 0.1);

  const mt = calculateJoinery({
    jointType: 'mortise_tenon',
    unit: 'mm',
    stockThicknessRaw: '45',
    jointWidthRaw: '90',
    matingThicknessRaw: '45',
    tenonLengthRaw: '30',
    tenonShoulderSides: 4,
  });
  assert.equal(mt.valid, true);
  assert.equal(mt.metrics.find((m) => m.key === 'tenonThickness')?.valueMm, 15);
  assert.equal(mt.metrics.find((m) => m.key === 'cheekShoulder')?.valueMm, 15);
  assert.equal(mt.metrics.find((m) => m.key === 'mortiseDepth')?.valueMm, 31.5);

  const dado = calculateJoinery({
    jointType: 'dado_groove',
    unit: 'mm',
    stockThicknessRaw: '18',
    jointWidthRaw: '500',
    matingThicknessRaw: '18',
    dadoDepthFraction: 1 / 3,
    fitClearanceMm: 0.3,
  });
  assert.equal(dado.valid, true);
  assert.equal(dado.metrics.find((m) => m.key === 'dadoWidth')?.valueMm, 18.3);
  assert.equal(dado.metrics.find((m) => m.key === 'dadoDepth')?.valueMm, 6);
  assert.equal(dado.metrics.find((m) => m.key === 'remainingWall')?.valueMm, 12);

  const rebate = calculateJoinery({
    jointType: 'rebate',
    unit: 'mm',
    stockThicknessRaw: '18',
    jointWidthRaw: '600',
    matingThicknessRaw: '6',
    rebateWidthRaw: '10',
    rebateDepthRaw: '6.5',
  });
  assert.equal(rebate.valid, true);
  assert.equal(rebate.metrics.find((m) => m.key === 'remainingLip')?.valueMm, 11.5);

  const butt = calculateJoinery({
    jointType: 'butt',
    unit: 'mm',
    stockThicknessRaw: '18',
    jointWidthRaw: '500',
    screwSpacingRaw: '150',
  });
  assert.equal(butt.valid, true);
  assert.equal(butt.diagramParams.count, 4);
  assert.equal(butt.metrics.find((m) => m.key === 'screwLen')?.valueMm, 42);

  const mitre = calculateJoinery({
    jointType: 'mitre',
    unit: 'mm',
    stockThicknessRaw: '20',
    jointWidthRaw: '60',
    frameSides: 6,
  });
  assert.equal(mitre.valid, true);
  assert.equal(mitre.diagramParams.angleDeg, 30);
});

test('hardware calculator applies height hinge rule, standard drawer slide clearance, and LKR costing', () => {
  assert.equal(recommendDrawerSlideLengthMm(500, 40), 450);
  assert.equal(recommendDrawerSlideLengthMm(420, 40), 350);

  const res = calculateHardwareEstimate({
    unit: 'mm',
    cabinetWidth: 1200,
    cabinetHeight: 2100,
    cabinetDepth: 550,
    doorCount: 2,
    doorHeight: 1950,
    drawerCount: 3,
    adjustableShelfCount: 4,
    shelfSpanWidth: 900,
    carcassModulesCount: 2,
    prices: {
      hingePriceLkr: 450,
      handlePriceLkr: 650,
      slidePairPriceLkr: 2400,
      screwPriceLkr: 15,
      shelfPinPriceLkr: 40,
      bracketPriceLkr: 120,
    },
  });

  assert.equal(res.valid, true);
  // 1950mm door with 900 threshold + 500 step => 2 + ceil(1050/500) = 2 + 3 = 5 hinges/door
  assert.equal(res.hingesPerDoor, 5);
  assert.equal(res.recommendedSlideLengthMm, 500);
  const hingesRow = res.rows.find((r) => r.key === 'hinges');
  assert.equal(hingesRow?.quantity, 10);
  const pinsRow = res.rows.find((r) => r.key === 'shelfPins');
  assert.equal(pinsRow?.quantity, 24); // 4 shelves * 6 pins for 900mm wide span
  assert.ok((res.totalHardwareCostLkr ?? 0) > 0);

  const lines = hardwareToCostLineItems(res.rows);
  assert.equal(lines.length, 6);
});

test('edge banding calculator tracks selected edges, overhang trim, wastage, and rolls in LKR', () => {
  const result = calculateEdgeBanding(
    [
      {
        id: 'p1',
        name: 'Door',
        length: 2000,
        width: 500,
        unit: 'mm',
        quantity: 2,
        edges: edgeFlagsFromPreset('all_four'),
      },
      {
        id: 'p2',
        name: 'Shelf',
        length: 800,
        width: 400,
        unit: 'mm',
        quantity: 3,
        edges: edgeFlagsFromPreset('front_only'),
      },
    ],
    {
      overhangPerEdgeMm: 30,
      wastagePercent: 10,
      rollLengthMeters: 50,
      tapeWidthMm: 22,
      tapeThicknessMm: 0.8,
      pricePerRollLkr: 3200,
    }
  );

  // Door net perimeter: 2*(2000+500)=5000mm * 2 = 10000mm (8 edges)
  // Shelf front only: 800mm * 3 = 2400mm (3 edges)
  // Net = 12400mm = 12.4 m; total edges = 11; overhang = 330mm => 12730 * 1.1 = 14003mm = 14.003 m
  assert.equal(result.valid, true);
  assert.equal(result.totalBandedEdges, 11);
  assert.equal(result.netMeters, 12.4);
  assert.equal(result.grossMeters, 14.003);
  assert.equal(result.rollsNeeded, 1);
  assert.equal(result.estimatedCostLkr, 3200);

  const fromCut = edgeBandingPartsFromCutList([
    {
      id: 'c1',
      name: 'Wardrobe Door',
      length: 1800,
      width: 450,
      thickness: 18,
      unit: 'mm',
      quantity: 2,
      materialPresetId: 'p',
    },
  ]);
  assert.deepEqual(fromCut[0].edges, { top: true, bottom: true, left: true, right: true });

  const costItems = edgeBandingToCostLineItem(result, {
    overhangPerEdgeMm: 30,
    wastagePercent: 10,
    rollLengthMeters: 50,
    tapeWidthMm: 22,
    tapeThicknessMm: 0.8,
    pricePerRollLkr: 3200,
  });
  assert.equal(costItems.length, 1);
  assert.equal(costItems[0].lineTotalLkr, 3200);
});

test('advanced geometry calculator computes compound miter, slope, staircase, roof rafter, and polygon/arch accurately', () => {
  const cm = calculateCompoundMiter(90, 38);
  assert.equal(cm.valid, true);
  assert.equal(cm.flatMiterDeg, 45);
  // tan(45)*cos(38) => atan(0.78801) ≈ 38.24°, asin(sin(45)*sin(38)) ≈ 25.81°
  assert.ok(Math.abs(cm.compoundMiterSawDeg - 38.24) < 0.05);
  assert.ok(Math.abs(cm.compoundBevelDeg - 25.81) < 0.05);

  const slope = calculateSlopePitch(300, 400, 'mm');
  assert.equal(slope.valid, true);
  assert.equal(slope.hypotenuseMm, 500);
  assert.equal(slope.pitchPer12, 9);
  assert.equal(slope.gradePercent, 75);

  const stair = calculateStaircase(2800, 175, 260, 'mm');
  assert.equal(stair.valid, true);
  assert.equal(stair.stepCount, 16);
  assert.equal(stair.actualRiserMm, 175);
  assert.equal(stair.comfortValueMm, 610);
  assert.equal(stair.comfortStatus, 'optimal');

  const rafter = calculateRoofRafter(6000, 1500, 50, 450, 150, 'mm');
  assert.equal(rafter.valid, true);
  assert.equal(rafter.effectiveRunMm, 2975);
  assert.ok(rafter.totalRafterLengthMm > rafter.commonRafterRunLengthMm);
  assert.ok(Math.abs(rafter.pitchDeg + rafter.plumbCutDeg - 90) < 0.05);

  const poly = calculatePolygonAndArch(8, 300, 1000, 200, 'mm');
  assert.equal(poly.valid, true);
  assert.equal(poly.interiorCornerDeg, 135);
  assert.equal(poly.miterCutAngleDeg, 22.5);
  // Arch radius: H/2 + W^2/(8H) = 100 + 1000000/1600 = 100 + 625 = 725 mm
  assert.equal(poly.archRadiusMm, 725);
});
