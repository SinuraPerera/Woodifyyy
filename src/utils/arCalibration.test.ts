import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampArOffset,
  computeArCameraDistanceMeters,
  computeCalibratedFootprintPx,
  computePixelsPerMeter,
} from './arCalibration.ts';

test('computePixelsPerMeter derives exact viewport px/m scale from known physical reference', () => {
  // 200px bar representing 100cm (1.0m) -> 200 px/m
  assert.equal(computePixelsPerMeter({ referencePixelLength: 200, referenceRealCm: 100 }), 200);
  // 210px bar representing 210cm door frame -> 100 px/m
  assert.equal(computePixelsPerMeter({ referencePixelLength: 210, referenceRealCm: 210 }), 100);
});

test('computeArCameraDistanceMeters solves calibrated perspective distance for target scale', () => {
  const dist = computeArCameraDistanceMeters({
    viewportHeightPx: 400,
    pixelsPerMeter: 200, // viewport height = 2.0m visible
    cameraFovDeg: 45,
  });
  // Half height = 1.0m, dist = 1.0 / tan(22.5deg) ≈ 2.414m
  assert.ok(Math.abs(dist - 2.414) < 0.01);
});

test('computeCalibratedFootprintPx & clampArOffset constrain placement values cleanly', () => {
  const px = computeCalibratedFootprintPx({
    widthMm: 1200,
    heightMm: 2000,
    pixelsPerMeter: 150,
  });
  assert.equal(px.widthPx, 180);
  assert.equal(px.heightPx, 300);

  assert.equal(clampArOffset(5, 2.5), 2.5);
  assert.equal(clampArOffset(-4, 2.5), -2.5);
  assert.equal(clampArOffset(Number.NaN, 2.5), 0);
});
