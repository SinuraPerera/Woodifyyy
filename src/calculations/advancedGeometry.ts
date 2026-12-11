import type { LengthUnit } from '../types/karumate';
import { cleanFloat, fromMm, parseNonNegativeNumber, parseStrictPositiveNumber, toMm } from './units';

export type GeometryToolMode =
  | 'compound_miter'
  | 'slope_pitch'
  | 'staircase'
  | 'roof_rafter'
  | 'polygon_arch';

export interface CompoundMiterResult {
  valid: boolean;
  error?: string;
  cornerAngleDeg: number;
  slopeOrSpringDeg: number;
  flatMiterDeg: number;
  compoundMiterSawDeg: number;
  compoundBevelDeg: number;
}

export function calculateCompoundMiter(
  cornerAngleDegRaw: string | number,
  slopeOrSpringDegRaw: string | number
): CompoundMiterResult {
  const corner = parseStrictPositiveNumber(cornerAngleDegRaw);
  const slope = parseNonNegativeNumber(slopeOrSpringDegRaw);

  if (corner === null || corner >= 180 || slope === null || slope >= 90) {
    return {
      valid: false,
      error: 'Enter corner angle between 1° and 179° and slope angle between 0° and 89°.',
      cornerAngleDeg: 0,
      slopeOrSpringDeg: 0,
      flatMiterDeg: 0,
      compoundMiterSawDeg: 0,
      compoundBevelDeg: 0,
    };
  }

  // Standard woodworking compound miter formula for splayed box or sloped molding
  // Half supplementary angle theta = (180 - corner) / 2
  const thetaDeg = (180 - corner) / 2;
  const theta = (thetaDeg * Math.PI) / 180;
  const alpha = (slope * Math.PI) / 180;

  const miterRad = Math.atan(Math.tan(theta) * Math.cos(alpha));
  const bevelRad = Math.asin(Math.sin(theta) * Math.sin(alpha));

  return {
    valid: true,
    cornerAngleDeg: cleanFloat(corner, 2),
    slopeOrSpringDeg: cleanFloat(slope, 2),
    flatMiterDeg: cleanFloat(thetaDeg, 2),
    compoundMiterSawDeg: cleanFloat((miterRad * 180) / Math.PI, 2),
    compoundBevelDeg: cleanFloat((bevelRad * 180) / Math.PI, 2),
  };
}

export interface SlopePitchResult {
  valid: boolean;
  error?: string;
  riseMm: number;
  runMm: number;
  hypotenuseMm: number;
  angleDeg: number;
  pitchPer12: number;
  gradePercent: number;
}

export function calculateSlopePitch(
  riseRaw: string | number,
  runRaw: string | number,
  unit: LengthUnit
): SlopePitchResult {
  const rise = parseStrictPositiveNumber(riseRaw);
  const run = parseStrictPositiveNumber(runRaw);
  if (rise === null || run === null) {
    return {
      valid: false,
      error: 'validation.positiveLength',
      riseMm: 0,
      runMm: 0,
      hypotenuseMm: 0,
      angleDeg: 0,
      pitchPer12: 0,
      gradePercent: 0,
    };
  }

  const riseMm = toMm(rise, unit);
  const runMm = toMm(run, unit);
  const hypotenuseMm = Math.hypot(riseMm, runMm);
  const angleDeg = (Math.atan2(riseMm, runMm) * 180) / Math.PI;
  const pitchPer12 = (riseMm / runMm) * 12;
  const gradePercent = (riseMm / runMm) * 100;

  return {
    valid: true,
    riseMm: cleanFloat(riseMm, 3),
    runMm: cleanFloat(runMm, 3),
    hypotenuseMm: cleanFloat(hypotenuseMm, 3),
    angleDeg: cleanFloat(angleDeg, 2),
    pitchPer12: cleanFloat(pitchPer12, 2),
    gradePercent: cleanFloat(gradePercent, 2),
  };
}

export interface StaircaseResult {
  valid: boolean;
  error?: string;
  stepCount: number;
  treadCount: number;
  actualRiserMm: number;
  treadRunMm: number;
  totalRunMm: number;
  stringerLengthMm: number;
  pitchAngleDeg: number;
  comfortValueMm: number; // Blondel ergonomic rule: 2R + T ideally 600–650 mm
  comfortStatus: 'optimal' | 'steep' | 'shallow';
}

export function calculateStaircase(
  totalRiseRaw: string | number,
  targetRiserRaw: string | number,
  treadRunRaw: string | number,
  unit: LengthUnit
): StaircaseResult {
  const totalRise = parseStrictPositiveNumber(totalRiseRaw);
  const targetRiser = parseStrictPositiveNumber(targetRiserRaw);
  const treadRun = parseStrictPositiveNumber(treadRunRaw);

  if (totalRise === null || targetRiser === null || treadRun === null) {
    return {
      valid: false,
      error: 'validation.positiveLength',
      stepCount: 0,
      treadCount: 0,
      actualRiserMm: 0,
      treadRunMm: 0,
      totalRunMm: 0,
      stringerLengthMm: 0,
      pitchAngleDeg: 0,
      comfortValueMm: 0,
      comfortStatus: 'optimal',
    };
  }

  const totalRiseMm = toMm(totalRise, unit);
  const targetRiserMm = toMm(targetRiser, unit);
  const treadRunMm = toMm(treadRun, unit);

  const stepCount = Math.max(1, Math.round(totalRiseMm / targetRiserMm));
  const actualRiserMm = totalRiseMm / stepCount;
  const treadCount = Math.max(1, stepCount - 1); // Standard top tread flush with upper landing
  const totalRunMm = treadCount * treadRunMm;
  const fullGeometryRunMm = stepCount * treadRunMm;
  const stringerLengthMm = Math.hypot(totalRiseMm, fullGeometryRunMm);
  const pitchAngleDeg = (Math.atan2(actualRiserMm, treadRunMm) * 180) / Math.PI;
  const comfortValueMm = 2 * actualRiserMm + treadRunMm;

  const comfortStatus: 'optimal' | 'steep' | 'shallow' =
    comfortValueMm > 660 || pitchAngleDeg > 42
      ? 'steep'
      : comfortValueMm < 590 || pitchAngleDeg < 24
        ? 'shallow'
        : 'optimal';

  return {
    valid: true,
    stepCount,
    treadCount,
    actualRiserMm: cleanFloat(actualRiserMm, 2),
    treadRunMm: cleanFloat(treadRunMm, 2),
    totalRunMm: cleanFloat(totalRunMm, 2),
    stringerLengthMm: cleanFloat(stringerLengthMm, 2),
    pitchAngleDeg: cleanFloat(pitchAngleDeg, 2),
    comfortValueMm: cleanFloat(comfortValueMm, 1),
    comfortStatus,
  };
}

export interface RoofRafterResult {
  valid: boolean;
  error?: string;
  effectiveRunMm: number;
  riseMm: number;
  commonRafterRunLengthMm: number;
  overhangLengthMm: number;
  totalRafterLengthMm: number;
  pitchDeg: number;
  plumbCutDeg: number;
  seatCutDeg: number;
  recommendedBirdsmouthDepthMm: number;
  exceedsSafeBirdsmouth: boolean;
}

export function calculateRoofRafter(
  spanRaw: string | number,
  riseOrHeightRaw: string | number,
  ridgeThicknessRaw: string | number,
  overhangHorizRaw: string | number,
  rafterDepthRaw: string | number,
  unit: LengthUnit
): RoofRafterResult {
  const span = parseStrictPositiveNumber(spanRaw);
  const rise = parseStrictPositiveNumber(riseOrHeightRaw);
  const ridge = parseNonNegativeNumber(ridgeThicknessRaw);
  const overhang = parseNonNegativeNumber(overhangHorizRaw);
  const rafterDepth = parseStrictPositiveNumber(rafterDepthRaw);

  if (span === null || rise === null || ridge === null || overhang === null || rafterDepth === null) {
    return {
      valid: false,
      error: 'validation.positiveLength',
      effectiveRunMm: 0,
      riseMm: 0,
      commonRafterRunLengthMm: 0,
      overhangLengthMm: 0,
      totalRafterLengthMm: 0,
      pitchDeg: 0,
      plumbCutDeg: 0,
      seatCutDeg: 0,
      recommendedBirdsmouthDepthMm: 0,
      exceedsSafeBirdsmouth: false,
    };
  }

  const spanMm = toMm(span, unit);
  const riseMm = toMm(rise, unit);
  const ridgeMm = toMm(ridge, unit);
  const overhangMm = toMm(overhang, unit);
  const rafterDepthMm = toMm(rafterDepth, unit);

  const effectiveRunMm = Math.max(10, spanMm / 2 - ridgeMm / 2);
  const pitchRad = Math.atan2(riseMm, effectiveRunMm);
  const pitchDeg = (pitchRad * 180) / Math.PI;
  const commonRafterRunLengthMm = Math.hypot(effectiveRunMm, riseMm);
  const overhangLengthMm = overhangMm / Math.max(0.05, Math.cos(pitchRad));
  const totalRafterLengthMm = commonRafterRunLengthMm + overhangLengthMm;

  const plumbCutDeg = 90 - pitchDeg;
  const seatCutDeg = pitchDeg;
  const maxSafeHap = rafterDepthMm / 3;
  const recommendedBirdsmouthDepthMm = Math.min(maxSafeHap, Math.max(20, rafterDepthMm * 0.25));

  return {
    valid: true,
    effectiveRunMm: cleanFloat(effectiveRunMm, 2),
    riseMm: cleanFloat(riseMm, 2),
    commonRafterRunLengthMm: cleanFloat(commonRafterRunLengthMm, 2),
    overhangLengthMm: cleanFloat(overhangLengthMm, 2),
    totalRafterLengthMm: cleanFloat(totalRafterLengthMm, 2),
    pitchDeg: cleanFloat(pitchDeg, 2),
    plumbCutDeg: cleanFloat(plumbCutDeg, 2),
    seatCutDeg: cleanFloat(seatCutDeg, 2),
    recommendedBirdsmouthDepthMm: cleanFloat(recommendedBirdsmouthDepthMm, 2),
    exceedsSafeBirdsmouth: recommendedBirdsmouthDepthMm > maxSafeHap + 1e-4,
  };
}

export interface PolygonAndArchResult {
  valid: boolean;
  error?: string;
  sides: number;
  sideLengthMm: number;
  interiorCornerDeg: number;
  miterCutAngleDeg: number;
  circumRadiusMm: number;
  apothemMm: number;
  chordWidthMm: number;
  archRiseMm: number;
  archRadiusMm: number;
  arcLengthMm: number;
}

export function calculatePolygonAndArch(
  sidesRaw: number,
  sideLengthRaw: string | number,
  chordWidthRaw: string | number,
  archRiseRaw: string | number,
  unit: LengthUnit
): PolygonAndArchResult {
  const sideLen = parseStrictPositiveNumber(sideLengthRaw);
  const chord = parseStrictPositiveNumber(chordWidthRaw);
  const archRise = parseStrictPositiveNumber(archRiseRaw);
  const sides = Math.max(3, Math.min(36, Math.round(sidesRaw)));

  if (sideLen === null || chord === null || archRise === null) {
    return {
      valid: false,
      error: 'validation.positiveLength',
      sides,
      sideLengthMm: 0,
      interiorCornerDeg: 0,
      miterCutAngleDeg: 0,
      circumRadiusMm: 0,
      apothemMm: 0,
      chordWidthMm: 0,
      archRiseMm: 0,
      archRadiusMm: 0,
      arcLengthMm: 0,
    };
  }

  const sideLenMm = toMm(sideLen, unit);
  const chordMm = toMm(chord, unit);
  const archRiseMm = toMm(archRise, unit);

  const interiorCornerDeg = ((sides - 2) * 180) / sides;
  const miterCutAngleDeg = 180 / sides;
  const circumRadiusMm = sideLenMm / (2 * Math.sin(Math.PI / sides));
  const apothemMm = sideLenMm / (2 * Math.tan(Math.PI / sides));

  // Circle segment / arch radius: R = H/2 + W^2/(8H)
  const archRadiusMm = archRiseMm / 2 + (chordMm * chordMm) / (8 * archRiseMm);
  const halfChordRatio = Math.min(1, chordMm / (2 * archRadiusMm));
  const centralAngleRad = 2 * Math.asin(halfChordRatio);
  const arcLengthMm = archRadiusMm * centralAngleRad;

  return {
    valid: true,
    sides,
    sideLengthMm: cleanFloat(sideLenMm, 2),
    interiorCornerDeg: cleanFloat(interiorCornerDeg, 2),
    miterCutAngleDeg: cleanFloat(miterCutAngleDeg, 2),
    circumRadiusMm: cleanFloat(circumRadiusMm, 2),
    apothemMm: cleanFloat(apothemMm, 2),
    chordWidthMm: cleanFloat(chordMm, 2),
    archRiseMm: cleanFloat(archRiseMm, 2),
    archRadiusMm: cleanFloat(archRadiusMm, 2),
    arcLengthMm: cleanFloat(arcLengthMm, 2),
  };
}

export function formatMmInUnit(mm: number, unit: LengthUnit, decimals = 2): string {
  return `${cleanFloat(fromMm(mm, unit), decimals)} ${unit}`;
}
