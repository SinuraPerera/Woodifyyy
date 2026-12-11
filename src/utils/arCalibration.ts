export interface ArCalibrationInput {
  referencePixelLength: number;
  referenceRealCm: number;
}

export interface ArDistanceInput {
  viewportHeightPx: number;
  pixelsPerMeter: number;
  cameraFovDeg: number;
}

/**
 * Computes calibrated pixels-per-meter ratio from an on-screen reference ruler bar
 * matched against a known real-world physical length in centimetres.
 */
export function computePixelsPerMeter(input: ArCalibrationInput): number {
  const px = Number.isFinite(input.referencePixelLength) ? Math.max(20, input.referencePixelLength) : 160;
  const cm = Number.isFinite(input.referenceRealCm) ? Math.max(10, Math.min(1000, input.referenceRealCm)) : 100;
  const meters = cm / 100;
  return Number((px / meters).toFixed(2));
}

/**
 * Solves perspective camera distance (in metres) so that 1 vertical world-space metre
 * at the target plane projects accurately to `pixelsPerMeter` CSS pixels on screen.
 */
export function computeArCameraDistanceMeters(input: ArDistanceInput): number {
  const viewportHeightPx = Math.max(180, input.viewportHeightPx || 420);
  const pixelsPerMeter = Math.max(20, input.pixelsPerMeter || 150);
  const fovDeg = Math.min(85, Math.max(20, input.cameraFovDeg || 42));
  const halfFovRad = ((fovDeg / 2) * Math.PI) / 180;
  const visibleWorldHeightM = viewportHeightPx / pixelsPerMeter;
  const distanceM = visibleWorldHeightM / (2 * Math.tan(halfFovRad));
  return Number(Math.min(14, Math.max(1.1, distanceM)).toFixed(3));
}

export function clampArOffset(valueMeters: number, maxRangeMeters = 2.5): number {
  if (!Number.isFinite(valueMeters)) return 0;
  return Number(Math.min(maxRangeMeters, Math.max(-maxRangeMeters, valueMeters)).toFixed(3));
}

export function computeCalibratedFootprintPx(params: {
  widthMm: number;
  heightMm: number;
  pixelsPerMeter: number;
}): { widthPx: number; heightPx: number } {
  const pxPerM = Math.max(20, params.pixelsPerMeter || 150);
  return {
    widthPx: Math.round((Math.max(100, params.widthMm) / 1000) * pxPerM),
    heightPx: Math.round((Math.max(100, params.heightMm) / 1000) * pxPerM),
  };
}
