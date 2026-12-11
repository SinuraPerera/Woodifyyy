import type { LengthUnit } from '../types/karumate';
import { cleanFloat, parseNonNegativeNumber, parseStrictPositiveNumber, toMm } from './units';

export type JoineryType =
  | 'dovetail'
  | 'mortise_tenon'
  | 'dado_groove'
  | 'rebate'
  | 'butt'
  | 'mitre';

export type DovetailSlope = 6 | 7 | 8;

export interface JoineryInput {
  jointType: JoineryType;
  unit: LengthUnit;
  /** Primary stock thickness (A) in selected unit */
  stockThicknessRaw: string;
  /** Joint width / height / board width in selected unit */
  jointWidthRaw: string;
  /** Mating stock thickness (B) — optional override; falls back to stockThickness */
  matingThicknessRaw?: string;
  /** Dovetail specific */
  dovetailSlope?: DovetailSlope;
  halfPinRatio?: number;
  requestedTails?: number;
  /** Mortise & tenon specific */
  tenonLengthRaw?: string;
  tenonShoulderSides?: 2 | 4;
  haunchDepthRaw?: string;
  /** Dado / Rebate specific */
  dadoDepthFraction?: number;
  fitClearanceMm?: number;
  rebateWidthRaw?: string;
  rebateDepthRaw?: string;
  /** Butt joint specific */
  screwSpacingRaw?: string;
  /** Mitre joint specific */
  frameSides?: number;
  customCornerAngleDeg?: number;
  slopeAngleDeg?: number;
}

export interface JoineryMetric {
  key: string;
  label: string;
  valueMm: number | null;
  displayValue: string;
  subtext?: string;
}

export interface JoineryResult {
  valid: boolean;
  error?: string;
  jointType: JoineryType;
  unit: LengthUnit;
  warnings: string[];
  metrics: JoineryMetric[];
  diagramParams: {
    stockThicknessMm: number;
    matingThicknessMm: number;
    jointWidthMm: number;
    primaryDimMm: number;
    secondaryDimMm: number;
    tertiaryDimMm: number;
    count: number;
    angleDeg: number;
  };
}

export function calculateJoinery(input: JoineryInput): JoineryResult {
  const thick = parseStrictPositiveNumber(input.stockThicknessRaw);
  const width = parseStrictPositiveNumber(input.jointWidthRaw);
  const matingRawText = (input.matingThicknessRaw ?? '').trim();
  const mating = matingRawText ? parseStrictPositiveNumber(matingRawText) : thick;

  if (thick === null || width === null || mating === null) {
    return {
      valid: false,
      error: 'validation.positiveLength',
      jointType: input.jointType,
      unit: input.unit,
      warnings: [],
      metrics: [],
      diagramParams: {
        stockThicknessMm: 0,
        matingThicknessMm: 0,
        jointWidthMm: 0,
        primaryDimMm: 0,
        secondaryDimMm: 0,
        tertiaryDimMm: 0,
        count: 0,
        angleDeg: 0,
      },
    };
  }

  const stockMm = toMm(thick, input.unit);
  const widthMm = toMm(width, input.unit);
  const matingMm = toMm(mating, input.unit);
  const warnings: string[] = [];

  if (input.jointType === 'dovetail') {
    const slope = input.dovetailSlope ?? 8; // 1:6 softwood, 1:7 medium, 1:8 hardwood
    const angleDeg = (Math.atan(1 / slope) * 180) / Math.PI;
    const minPinBaseMm = Math.max(5, Math.min(8, stockMm * 0.35));
    const halfPinBaseMm = Math.max(minPinBaseMm, stockMm * (input.halfPinRatio ?? 0.5));

    // Suggested tail count: approx width / (2 * stockThickness), clamped 1..12
    const autoTails = Math.max(1, Math.min(12, Math.round(widthMm / Math.max(24, stockMm * 2.1))));
    const tailCount =
      input.requestedTails && Number.isInteger(input.requestedTails) && input.requestedTails >= 1
        ? input.requestedTails
        : autoTails;

    const internalPins = Math.max(0, tailCount - 1);
    const remainingForTailsAndPins = widthMm - 2 * halfPinBaseMm;
    if (remainingForTailsAndPins <= tailCount * 6) {
      warnings.push('Board width is narrow for the selected tail count; reduce tails or half-pin width.');
    }

    // Divide interior span cleanly between tails (approx 68%) and pins (32%)
    const totalInterior = Math.max(10, remainingForTailsAndPins);
    const pinNarrowMm =
      internalPins > 0 ? Math.max(4, Math.min(stockMm * 0.45, (totalInterior * 0.3) / internalPins)) : 0;
    const tailWideMm = (totalInterior - internalPins * pinNarrowMm) / tailCount;
    const slopeOffsetMm = stockMm / slope;
    const tailNarrowMm = Math.max(2, tailWideMm - 2 * slopeOffsetMm);

    return {
      valid: true,
      jointType: 'dovetail',
      unit: input.unit,
      warnings,
      metrics: [
        {
          key: 'tails',
          label: 'Recommended Tail Count',
          valueMm: null,
          displayValue: `${tailCount} tails`,
          subtext: `${internalPins} full pin(s) + 2 half-pins`,
        },
        {
          key: 'slope',
          label: 'Dovetail Slope & Angle',
          valueMm: null,
          displayValue: `1:${slope} (${cleanFloat(angleDeg, 1)}°)`,
          subtext: slope === 6 ? 'Softwood ratio' : slope === 8 ? 'Hardwood ratio' : 'General joinery ratio',
        },
        {
          key: 'socketDepth',
          label: 'Baseline / Socket Depth',
          valueMm: cleanFloat(matingMm, 2),
          displayValue: `${cleanFloat(matingMm, 2)} mm`,
          subtext: 'Matches mating board thickness',
        },
        {
          key: 'halfPin',
          label: 'Edge Half-Pin Outer Width',
          valueMm: cleanFloat(halfPinBaseMm, 2),
          displayValue: `${cleanFloat(halfPinBaseMm, 2)} mm`,
        },
        {
          key: 'tailWide',
          label: 'Tail Outer Width (Wide)',
          valueMm: cleanFloat(tailWideMm, 2),
          displayValue: `${cleanFloat(tailWideMm, 2)} mm`,
          subtext: `Narrow neck: ${cleanFloat(tailNarrowMm, 2)} mm`,
        },
        {
          key: 'pinNarrow',
          label: 'Internal Pin Waist Width',
          valueMm: cleanFloat(pinNarrowMm, 2),
          displayValue: `${cleanFloat(pinNarrowMm, 2)} mm`,
          subtext: 'Minimum 4 mm chisel clearance',
        },
      ],
      diagramParams: {
        stockThicknessMm: stockMm,
        matingThicknessMm: matingMm,
        jointWidthMm: widthMm,
        primaryDimMm: tailWideMm,
        secondaryDimMm: pinNarrowMm,
        tertiaryDimMm: halfPinBaseMm,
        count: tailCount,
        angleDeg,
      },
    };
  }

  if (input.jointType === 'mortise_tenon') {
    const tenonThicknessMm = Math.max(4, cleanFloat(stockMm / 3, 2));
    const cheekShoulderMm = cleanFloat((stockMm - tenonThicknessMm) / 2, 2);
    const shoulderSides = input.tenonShoulderSides ?? 4;
    const edgeShoulderMm = shoulderSides === 4 ? cleanFloat(Math.max(4, widthMm * 0.12), 2) : 0;
    const tenonWidthMm = cleanFloat(Math.max(6, widthMm - 2 * edgeShoulderMm), 2);

    const parsedTenonLen = input.tenonLengthRaw?.trim()
      ? parseStrictPositiveNumber(input.tenonLengthRaw)
      : null;
    const tenonLengthMm =
      parsedTenonLen !== null
        ? toMm(parsedTenonLen, input.unit)
        : cleanFloat(Math.max(12, matingMm * 0.67), 2);
    const mortiseDepthMm = cleanFloat(tenonLengthMm + 1.5, 2); // 1.5mm bottom glue relief

    const parsedHaunch = input.haunchDepthRaw?.trim()
      ? parseNonNegativeNumber(input.haunchDepthRaw)
      : null;
    const haunchDepthMm = parsedHaunch !== null ? toMm(parsedHaunch, input.unit) : 0;

    if (mortiseDepthMm > matingMm - 3) {
      warnings.push('Mortise depth approaches or breaks through mating stock thickness.');
    }

    return {
      valid: true,
      jointType: 'mortise_tenon',
      unit: input.unit,
      warnings,
      metrics: [
        {
          key: 'tenonThickness',
          label: 'Tenon Thickness & Mortise Width',
          valueMm: tenonThicknessMm,
          displayValue: `${cleanFloat(tenonThicknessMm, 2)} mm`,
          subtext: '1/3 stock rule (match closest chisel/bit)',
        },
        {
          key: 'cheekShoulder',
          label: 'Cheek Shoulder (Each Face)',
          valueMm: cheekShoulderMm,
          displayValue: `${cleanFloat(cheekShoulderMm, 2)} mm`,
        },
        {
          key: 'tenonWidth',
          label: 'Tenon Width (Rail Height)',
          valueMm: tenonWidthMm,
          displayValue: `${cleanFloat(tenonWidthMm, 2)} mm`,
          subtext:
            shoulderSides === 4
              ? `4-sided shoulder: ${cleanFloat(edgeShoulderMm, 2)} mm top/bottom`
              : '2-sided shoulder (flush top & bottom)',
        },
        {
          key: 'tenonLength',
          label: 'Tenon Length',
          valueMm: tenonLengthMm,
          displayValue: `${cleanFloat(tenonLengthMm, 2)} mm`,
        },
        {
          key: 'mortiseDepth',
          label: 'Mortise Pocket Depth',
          valueMm: mortiseDepthMm,
          displayValue: `${cleanFloat(mortiseDepthMm, 2)} mm`,
          subtext: 'Includes 1.5 mm glue relief',
        },
        ...(haunchDepthMm > 0
          ? [
              {
                key: 'haunch',
                label: 'Haunch Stepped Depth',
                valueMm: haunchDepthMm,
                displayValue: `${cleanFloat(haunchDepthMm, 2)} mm`,
              },
            ]
          : []),
      ],
      diagramParams: {
        stockThicknessMm: stockMm,
        matingThicknessMm: matingMm,
        jointWidthMm: widthMm,
        primaryDimMm: tenonThicknessMm,
        secondaryDimMm: tenonLengthMm,
        tertiaryDimMm: tenonWidthMm,
        count: shoulderSides,
        angleDeg: 90,
      },
    };
  }

  if (input.jointType === 'dado_groove') {
    const clearance = Math.max(0, input.fitClearanceMm ?? 0.3);
    const dadoWidthMm = cleanFloat(matingMm + clearance, 2);
    const depthFrac = Math.min(0.65, Math.max(0.15, input.dadoDepthFraction ?? 0.3333));
    const dadoDepthMm = cleanFloat(stockMm * depthFrac, 2);
    const remainingWallMm = cleanFloat(stockMm - dadoDepthMm, 2);
    const netPanelAddMm = cleanFloat(dadoDepthMm * 2, 2);

    if (dadoDepthMm > stockMm * 0.5) {
      warnings.push('Dado exceeds 50% of host board thickness and may weaken carcass strength.');
    }

    return {
      valid: true,
      jointType: 'dado_groove',
      unit: input.unit,
      warnings,
      metrics: [
        {
          key: 'dadoWidth',
          label: 'Dado / Groove Width',
          valueMm: dadoWidthMm,
          displayValue: `${dadoWidthMm} mm`,
          subtext: `Mating ${cleanFloat(matingMm, 2)} mm + ${clearance} mm fit clearance`,
        },
        {
          key: 'dadoDepth',
          label: 'Cut Depth',
          valueMm: dadoDepthMm,
          displayValue: `${dadoDepthMm} mm`,
          subtext: `${cleanFloat(depthFrac * 100, 1)}% of ${cleanFloat(stockMm, 1)} mm host board`,
        },
        {
          key: 'remainingWall',
          label: 'Remaining Board Thickness',
          valueMm: remainingWallMm,
          displayValue: `${remainingWallMm} mm`,
        },
        {
          key: 'shelfSpanAdd',
          label: 'Shelf / Divider Length Allowance',
          valueMm: netPanelAddMm,
          displayValue: `+${netPanelAddMm} mm`,
          subtext: 'Add to clear internal opening if dados on both ends',
        },
      ],
      diagramParams: {
        stockThicknessMm: stockMm,
        matingThicknessMm: matingMm,
        jointWidthMm: widthMm,
        primaryDimMm: dadoWidthMm,
        secondaryDimMm: dadoDepthMm,
        tertiaryDimMm: remainingWallMm,
        count: 1,
        angleDeg: 90,
      },
    };
  }

  if (input.jointType === 'rebate') {
    const reqWidth = input.rebateWidthRaw?.trim()
      ? parseStrictPositiveNumber(input.rebateWidthRaw)
      : null;
    const reqDepth = input.rebateDepthRaw?.trim()
      ? parseStrictPositiveNumber(input.rebateDepthRaw)
      : null;

    const rebateDepthMm = cleanFloat(
      reqDepth !== null ? toMm(reqDepth, input.unit) : matingMm + 0.5,
      2
    );
    const rebateWidthMm = cleanFloat(
      reqWidth !== null ? toMm(reqWidth, input.unit) : Math.max(8, stockMm * 0.5),
      2
    );
    const remainingLipMm = cleanFloat(stockMm - rebateDepthMm, 2);

    if (remainingLipMm < 4) {
      warnings.push('Remaining rebate lip is thinner than 4 mm and may split when nailing/screwing.');
    }

    return {
      valid: true,
      jointType: 'rebate',
      unit: input.unit,
      warnings,
      metrics: [
        {
          key: 'rebateWidth',
          label: 'Rebate Width (Across Face)',
          valueMm: rebateWidthMm,
          displayValue: `${rebateWidthMm} mm`,
        },
        {
          key: 'rebateDepth',
          label: 'Rebate Depth',
          valueMm: rebateDepthMm,
          displayValue: `${rebateDepthMm} mm`,
          subtext: 'Matched for back panel or overlap',
        },
        {
          key: 'remainingLip',
          label: 'Remaining Edge Lip',
          valueMm: remainingLipMm,
          displayValue: `${remainingLipMm} mm`,
        },
        {
          key: 'backPanelSize',
          label: 'Panel Gain per Side',
          valueMm: rebateWidthMm,
          displayValue: `+${cleanFloat(Math.max(0, rebateWidthMm - 1), 1)} mm`,
          subtext: 'Allows 1 mm expansion clearance inside rebate',
        },
      ],
      diagramParams: {
        stockThicknessMm: stockMm,
        matingThicknessMm: matingMm,
        jointWidthMm: widthMm,
        primaryDimMm: rebateWidthMm,
        secondaryDimMm: rebateDepthMm,
        tertiaryDimMm: remainingLipMm,
        count: 1,
        angleDeg: 90,
      },
    };
  }

  if (input.jointType === 'butt') {
    const parsedSpacing = input.screwSpacingRaw?.trim()
      ? parseStrictPositiveNumber(input.screwSpacingRaw)
      : null;
    const spacingMm = parsedSpacing !== null ? toMm(parsedSpacing, input.unit) : 150;
    const edgeInsetMm = Math.min(35, Math.max(20, widthMm * 0.08));
    const usableSpanMm = Math.max(0, widthMm - 2 * edgeInsetMm);
    const fastenerCount =
      widthMm <= edgeInsetMm * 2.5 ? 2 : Math.max(2, Math.ceil(usableSpanMm / spacingMm) + 1);
    const recommendedScrewMm = Math.round(stockMm * 2.35);
    const pilotMm = cleanFloat(Math.max(2, Math.min(4.5, stockMm * 0.16)), 1);
    const centerLineMm = cleanFloat(matingMm / 2, 2);

    if (stockMm < 12) {
      warnings.push('Board under 12 mm thick; pre-drill pilot & countersink carefully to prevent splitting.');
    }

    return {
      valid: true,
      jointType: 'butt',
      unit: input.unit,
      warnings,
      metrics: [
        {
          key: 'fasteners',
          label: 'Recommended Fasteners',
          valueMm: null,
          displayValue: `${fastenerCount} screws / dowels`,
          subtext: `End inset ${cleanFloat(edgeInsetMm, 1)} mm (~${cleanFloat(spacingMm, 0)} mm max gap)`,
        },
        {
          key: 'screwLen',
          label: 'Recommended Wood Screw Length',
          valueMm: recommendedScrewMm,
          displayValue: `${recommendedScrewMm} mm`,
          subtext: `~2.35× face board (${cleanFloat(stockMm, 1)} mm)`,
        },
        {
          key: 'centerLine',
          label: 'Fastener Centerline from End',
          valueMm: centerLineMm,
          displayValue: `${centerLineMm} mm`,
        },
        {
          key: 'pilotBit',
          label: 'Pre-Drill Pilot Bit Size',
          valueMm: pilotMm,
          displayValue: `${pilotMm} mm`,
        },
      ],
      diagramParams: {
        stockThicknessMm: stockMm,
        matingThicknessMm: matingMm,
        jointWidthMm: widthMm,
        primaryDimMm: recommendedScrewMm,
        secondaryDimMm: centerLineMm,
        tertiaryDimMm: edgeInsetMm,
        count: fastenerCount,
        angleDeg: 90,
      },
    };
  }

  // Mitre joint
  const sides = Math.max(3, Math.min(24, Math.round(input.frameSides ?? 4)));
  const cornerAngleDeg =
    input.customCornerAngleDeg && input.customCornerAngleDeg > 0 && input.customCornerAngleDeg < 180
      ? input.customCornerAngleDeg
      : 180 - 360 / sides;
  const miterAngleDeg = cleanFloat((180 - cornerAngleDeg) / 2, 2);
  const sawScaleDeg = cleanFloat(90 - cornerAngleDeg / 2, 2);
  const miterRad = (sawScaleDeg * Math.PI) / 180;
  const bevelAngleDeg = cleanFloat(input.slopeAngleDeg ?? 0, 2);
  const outerToInnerDeltaMm = cleanFloat(2 * widthMm * Math.tan(miterRad), 2);
  const diagonalJointCutMm = cleanFloat(widthMm / Math.cos(miterRad), 2);

  return {
    valid: true,
    jointType: 'mitre',
    unit: input.unit,
    warnings,
    metrics: [
      {
        key: 'miterSawSetting',
        label: 'Miter Saw Angle Setting',
        valueMm: null,
        displayValue: `${sawScaleDeg}°`,
        subtext: `On standard 0° = 90° square cut scale (${sides}-sided corner ${cleanFloat(cornerAngleDeg, 1)}°)`,
      },
      {
        key: 'internalAngle',
        label: 'Included Cut Angle (Inside Point)',
        valueMm: null,
        displayValue: `${cleanFloat(90 - miterAngleDeg, 2)}° / ${cleanFloat(miterAngleDeg, 2)}°`,
      },
      {
        key: 'lengthDelta',
        label: 'Outer vs Inner Frame Delta',
        valueMm: outerToInnerDeltaMm,
        displayValue: `+${outerToInnerDeltaMm} mm`,
        subtext: 'Add 2× frame width × tan(miter°) to sight opening',
      },
      {
        key: 'cutLineLen',
        label: 'Miter Face Cut Length',
        valueMm: diagonalJointCutMm,
        displayValue: `${diagonalJointCutMm} mm`,
      },
      ...(bevelAngleDeg > 0
        ? [
            {
              key: 'bevel',
              label: 'Splay / Bevel Tilt',
              valueMm: null,
              displayValue: `${bevelAngleDeg}°`,
            },
          ]
        : []),
    ],
    diagramParams: {
      stockThicknessMm: stockMm,
      matingThicknessMm: matingMm,
      jointWidthMm: widthMm,
      primaryDimMm: diagonalJointCutMm,
      secondaryDimMm: outerToInnerDeltaMm,
      tertiaryDimMm: stockMm,
      count: sides,
      angleDeg: sawScaleDeg,
    },
  };
}
