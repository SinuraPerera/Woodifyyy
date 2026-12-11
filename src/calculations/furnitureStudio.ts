import type {
  CostLineItem,
  CutPart,
  FurnitureDesignTemplate,
  GrainLock,
  LengthUnit,
  MaterialPreset,
  StudioConstructionRules,
  StudioFinishId,
  StudioFurnitureType,
  StudioSpec,
} from '../types/karumate';
import { summarizeCutList, type CutListSummary } from './cutlist';
import {
  calculateEdgeBanding,
  edgeBandingPartsFromCutList,
  edgeBandingToCostLineItem,
  type EdgeBandingResult,
} from './edgeBanding';
import {
  calculateHardwareEstimate,
  hardwareToCostLineItems,
  type HardwareEstimateResult,
  type HardwarePricesLkr,
} from './hardware';
import { cleanFloat, formatMeasure, fromMm, toMm } from './units';

export interface StudioFinishDef {
  id: StudioFinishId;
  labelKey: string;
  baseHex: string;
  grainHex: string;
  edgeHex: string;
  handleHex: string;
  roughness: number;
  isMelamine: boolean;
}

export const STUDIO_FINISHES: StudioFinishDef[] = [
  {
    id: 'natural_teak',
    labelKey: 'studio.finish.naturalTeak',
    baseHex: '#A66A38',
    grainHex: '#7A471E',
    edgeHex: '#8E572A',
    handleHex: '#C9A24D',
    roughness: 0.58,
    isMelamine: false,
  },
  {
    id: 'warm_oak',
    labelKey: 'studio.finish.warmOak',
    baseHex: '#CCA06B',
    grainHex: '#A47844',
    edgeHex: '#B68A55',
    handleHex: '#3B3632',
    roughness: 0.62,
    isMelamine: false,
  },
  {
    id: 'dark_walnut',
    labelKey: 'studio.finish.darkWalnut',
    baseHex: '#593B28',
    grainHex: '#3B2518',
    edgeHex: '#4A3020',
    handleHex: '#D4AF5A',
    roughness: 0.54,
    isMelamine: false,
  },
  {
    id: 'cream_melamine',
    labelKey: 'studio.finish.creamMelamine',
    baseHex: '#EDE6DA',
    grainHex: '#E0D6C6',
    edgeHex: '#D8CEBD',
    handleHex: '#6F7378',
    roughness: 0.36,
    isMelamine: true,
  },
  {
    id: 'charcoal_matte',
    labelKey: 'studio.finish.charcoalMatte',
    baseHex: '#383A3D',
    grainHex: '#2C2E31',
    edgeHex: '#2E3033',
    handleHex: '#D6B15E',
    roughness: 0.44,
    isMelamine: true,
  },
  {
    id: 'honey_pine',
    labelKey: 'studio.finish.honeyPine',
    baseHex: '#D7AD72',
    grainHex: '#B48448',
    edgeHex: '#C2965B',
    handleHex: '#2F2C29',
    roughness: 0.65,
    isMelamine: false,
  },
];

export function getStudioFinish(finishId: StudioFinishId): StudioFinishDef {
  return STUDIO_FINISHES.find((f) => f.id === finishId) ?? STUDIO_FINISHES[0];
}

export interface StudioComponentDetail {
  id: string;
  name: string;
  category: 'carcass' | 'front' | 'internal' | 'base' | 'back';
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  quantity: number;
  materialPresetId: string;
  grainLock: GrainLock;
  edgeBandingNote: string;
  notes: string;
}

export interface BoxPart3D {
  id: string;
  name: string;
  role: 'carcass' | 'shelf' | 'door' | 'drawer' | 'leg' | 'handle' | 'rod' | 'back' | 'slat';
  /** Center position in mm: X=[-W/2..+W/2], Y=[0..H], Z=[-D/2..+D/2] */
  xMm: number;
  yMm: number;
  zMm: number;
  /** Size in mm along X, Y, Z */
  wMm: number;
  hMm: number;
  dMm: number;
  taperBottomRatio?: number;
  isCylinder?: boolean;
  cylinderAxis?: 'x' | 'y' | 'z';
  hingeSide?: 'left' | 'right';
  drawerPullZMm?: number;
  explodeVec: [number, number, number];
}

export interface OrthoRect {
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  kind: 'solid' | 'dashed' | 'fill' | 'handle' | 'slat';
  taperBottomRatio?: number;
}

export interface OrthoCircle {
  cxMm: number;
  cyMm: number;
  rMm: number;
  kind: 'solid' | 'dashed';
}

export interface OrthoDimensionCallout {
  id: string;
  orientation: 'horizontal' | 'vertical';
  /** Coordinate along perpendicular axis (mm in view local coords) */
  anchorMm: number;
  startMm: number;
  endMm: number;
  label: string;
  side: 'top' | 'bottom' | 'left' | 'right';
}

export interface StudioOrthographicViews {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  front: {
    rects: OrthoRect[];
    circles: OrthoCircle[];
    dimensions: OrthoDimensionCallout[];
  };
  side: {
    rects: OrthoRect[];
    circles: OrthoCircle[];
    dimensions: OrthoDimensionCallout[];
  };
  top: {
    rects: OrthoRect[];
    circles: OrthoCircle[];
    dimensions: OrthoDimensionCallout[];
  };
}

export interface StudioCostBreakdown {
  materialsCostLkr: number | null;
  edgeBandingCostLkr: number | null;
  hardwareCostLkr: number | null;
  totalEstimatedCostLkr: number | null;
  pricedSectionsCount: number;
}

export interface StudioPlanResult {
  valid: boolean;
  error?: string;
  spec: StudioSpec;
  dimensionsMm: {
    widthMm: number;
    heightMm: number;
    depthMm: number;
    boardThicknessMm: number;
    baseHeightMm: number;
    carcassHeightMm: number;
    carcassDepthMm: number;
    internalWidthMm: number;
    internalClearHeightMm: number;
    drawerBoxHeightMm: number;
  };
  components: StudioComponentDetail[];
  cutParts: CutPart[];
  materialSummary: CutListSummary;
  edgeBanding: EdgeBandingResult;
  hardware: HardwareEstimateResult;
  hangingRodCount: number;
  costBreakdown: StudioCostBreakdown;
  orthographic: StudioOrthographicViews;
  boxes3d: BoxPart3D[];
}

export interface StudioPresetDefaults {
  widthMm: number;
  heightMm: number;
  depthMm: number;
  boardThicknessMm: number;
  baseHeightMm: number;
  doorCount: number;
  drawerCount: number;
  shelfCount: number;
  verticalDividers: number;
  hasHangingRod: boolean;
  finishId: StudioFinishId;
  rules: StudioConstructionRules;
}

const STUDIO_TYPE_DEFAULTS: Record<StudioFurnitureType, StudioPresetDefaults> = {
  wardrobe: {
    widthMm: 1000,
    heightMm: 2000,
    depthMm: 600,
    boardThicknessMm: 18,
    baseHeightMm: 200,
    doorCount: 2,
    drawerCount: 2,
    shelfCount: 1,
    verticalDividers: 0,
    hasHangingRod: true,
    finishId: 'warm_oak',
    rules: {
      joineryConstruction: 'over_sides',
      baseStyle: 'tapered_legs',
      doorStyle: 'inset',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  kitchen_cupboard: {
    widthMm: 1200,
    heightMm: 850,
    depthMm: 600,
    boardThicknessMm: 18,
    baseHeightMm: 120,
    doorCount: 2,
    drawerCount: 2,
    shelfCount: 1,
    verticalDividers: 0,
    hasHangingRod: false,
    finishId: 'cream_melamine',
    rules: {
      joineryConstruction: 'between_sides',
      baseStyle: 'plinth',
      doorStyle: 'overlay',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  office_table: {
    widthMm: 1500,
    heightMm: 750,
    depthMm: 700,
    boardThicknessMm: 25,
    baseHeightMm: 540,
    doorCount: 0,
    drawerCount: 2,
    shelfCount: 0,
    verticalDividers: 1,
    hasHangingRod: false,
    finishId: 'natural_teak',
    rules: {
      joineryConstruction: 'over_sides',
      baseStyle: 'straight_legs',
      doorStyle: 'overlay',
      backMethod: 'none',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  bed: {
    widthMm: 1600,
    heightMm: 950,
    depthMm: 2050,
    boardThicknessMm: 25,
    baseHeightMm: 220,
    doorCount: 0,
    drawerCount: 2,
    shelfCount: 0,
    verticalDividers: 0,
    hasHangingRod: false,
    finishId: 'natural_teak',
    rules: {
      joineryConstruction: 'between_sides',
      baseStyle: 'straight_legs',
      doorStyle: 'inset',
      backMethod: 'none',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  bookshelf: {
    widthMm: 900,
    heightMm: 1850,
    depthMm: 340,
    boardThicknessMm: 18,
    baseHeightMm: 80,
    doorCount: 0,
    drawerCount: 0,
    shelfCount: 4,
    verticalDividers: 1,
    hasHangingRod: false,
    finishId: 'warm_oak',
    rules: {
      joineryConstruction: 'between_sides',
      baseStyle: 'plinth',
      doorStyle: 'inset',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  shoe_rack: {
    widthMm: 1000,
    heightMm: 1050,
    depthMm: 360,
    boardThicknessMm: 18,
    baseHeightMm: 120,
    doorCount: 2,
    drawerCount: 1,
    shelfCount: 4,
    verticalDividers: 1,
    hasHangingRod: false,
    finishId: 'honey_pine',
    rules: {
      joineryConstruction: 'over_sides',
      baseStyle: 'tapered_legs',
      doorStyle: 'overlay',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  drawer_chest: {
    widthMm: 900,
    heightMm: 1050,
    depthMm: 480,
    boardThicknessMm: 18,
    baseHeightMm: 140,
    doorCount: 0,
    drawerCount: 4,
    shelfCount: 0,
    verticalDividers: 0,
    hasHangingRod: false,
    finishId: 'warm_oak',
    rules: {
      joineryConstruction: 'over_sides',
      baseStyle: 'tapered_legs',
      doorStyle: 'inset',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  tv_cabinet: {
    widthMm: 1800,
    heightMm: 520,
    depthMm: 420,
    boardThicknessMm: 18,
    baseHeightMm: 160,
    doorCount: 2,
    drawerCount: 1,
    shelfCount: 1,
    verticalDividers: 2,
    hasHangingRod: false,
    finishId: 'dark_walnut',
    rules: {
      joineryConstruction: 'between_sides',
      baseStyle: 'tapered_legs',
      doorStyle: 'inset',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
  custom: {
    widthMm: 1200,
    heightMm: 900,
    depthMm: 500,
    boardThicknessMm: 18,
    baseHeightMm: 100,
    doorCount: 2,
    drawerCount: 0,
    shelfCount: 2,
    verticalDividers: 1,
    hasHangingRod: false,
    finishId: 'natural_teak',
    rules: {
      joineryConstruction: 'between_sides',
      baseStyle: 'plinth',
      doorStyle: 'overlay',
      backMethod: 'rabbeted',
      backThicknessMm: 12,
      doorGapMm: 3,
    },
  },
};

export function createDefaultStudioSpec(
  furnitureType: StudioFurnitureType,
  unit: LengthUnit,
  materialPresetId: string,
  backPresetId: string,
  wastagePercent: number
): StudioSpec {
  const def = STUDIO_TYPE_DEFAULTS[furnitureType];
  const digits = unit === 'mm' ? 0 : unit === 'cm' ? 1 : 2;
  const labelMap: Record<StudioFurnitureType, string> = {
    wardrobe: 'Wardrobe Design',
    kitchen_cupboard: 'Kitchen Cupboard Design',
    office_table: 'Office Table Design',
    bed: 'Bed Frame Design',
    bookshelf: 'Bookshelf Design',
    shoe_rack: 'Shoe Rack Design',
    drawer_chest: 'Drawer Chest Design',
    tv_cabinet: 'TV Cabinet Design',
    custom: 'Custom Furniture Design',
  };

  return {
    name: labelMap[furnitureType],
    furnitureType,
    unit,
    width: cleanFloat(fromMm(def.widthMm, unit), digits),
    height: cleanFloat(fromMm(def.heightMm, unit), digits),
    depth: cleanFloat(fromMm(def.depthMm, unit), digits),
    boardThickness: cleanFloat(fromMm(def.boardThicknessMm, unit), unit === 'mm' ? 0 : 2),
    baseHeight: cleanFloat(fromMm(def.baseHeightMm, unit), digits),
    doorCount: def.doorCount,
    drawerCount: def.drawerCount,
    shelfCount: def.shelfCount,
    verticalDividers: def.verticalDividers,
    hasHangingRod: def.hasHangingRod,
    finishId: def.finishId,
    materialPresetId,
    backPresetId,
    wastagePercent,
    rules: { ...def.rules },
  };
}

export function applyTemplateToStudioSpec(
  template: FurnitureDesignTemplate,
  materialPresetId: string,
  backPresetId: string,
  wastagePercent: number
): StudioSpec {
  return {
    name: template.name,
    furnitureType: template.furnitureType,
    unit: template.unit,
    width: template.width,
    height: template.height,
    depth: template.depth,
    boardThickness: template.boardThickness,
    baseHeight: template.baseHeight,
    doorCount: template.doorCount,
    drawerCount: template.drawerCount,
    shelfCount: template.shelfCount,
    verticalDividers: template.verticalDividers,
    hasHangingRod: template.hasHangingRod,
    finishId: template.finishId,
    materialPresetId,
    backPresetId,
    wastagePercent,
    rules: { ...template.rules },
  };
}

export function convertStudioSpecUnit(spec: StudioSpec, nextUnit: LengthUnit): StudioSpec {
  if (spec.unit === nextUnit) return spec;
  const digits = nextUnit === 'mm' ? 0 : nextUnit === 'cm' ? 1 : 2;
  const conv = (val: number, d = digits) => cleanFloat(fromMm(toMm(val, spec.unit), nextUnit), d);
  return {
    ...spec,
    unit: nextUnit,
    width: conv(spec.width),
    height: conv(spec.height),
    depth: conv(spec.depth),
    boardThickness: conv(spec.boardThickness, nextUnit === 'mm' ? 0 : 2),
    baseHeight: conv(spec.baseHeight),
  };
}

function fmtDim(mm: number, unit: LengthUnit): string {
  const val = fromMm(mm, unit);
  const dec = unit === 'mm' ? 0 : unit === 'cm' ? 1 : 2;
  return `${formatMeasure(val, dec)} ${unit}`;
}

function emptyInvalidResult(spec: StudioSpec, error: string): StudioPlanResult {
  return {
    valid: false,
    error,
    spec,
    dimensionsMm: {
      widthMm: 0,
      heightMm: 0,
      depthMm: 0,
      boardThicknessMm: 0,
      baseHeightMm: 0,
      carcassHeightMm: 0,
      carcassDepthMm: 0,
      internalWidthMm: 0,
      internalClearHeightMm: 0,
      drawerBoxHeightMm: 0,
    },
    components: [],
    cutParts: [],
    materialSummary: summarizeCutList([], [], 0),
    edgeBanding: calculateEdgeBanding([], {
      overhangPerEdgeMm: 30,
      wastagePercent: 10,
      rollLengthMeters: 50,
      tapeWidthMm: 22,
      tapeThicknessMm: 0.8,
      pricePerRollLkr: null,
    }),
    hardware: calculateHardwareEstimate({
      unit: 'mm',
      cabinetWidth: 0,
      cabinetHeight: 0,
      cabinetDepth: 0,
      doorCount: 0,
      doorHeight: 0,
      drawerCount: 0,
      adjustableShelfCount: 0,
      shelfSpanWidth: 0,
      carcassModulesCount: 1,
    }),
    hangingRodCount: 0,
    costBreakdown: {
      materialsCostLkr: null,
      edgeBandingCostLkr: null,
      hardwareCostLkr: null,
      totalEstimatedCostLkr: null,
      pricedSectionsCount: 0,
    },
    orthographic: {
      widthMm: 0,
      heightMm: 0,
      depthMm: 0,
      front: { rects: [], circles: [], dimensions: [] },
      side: { rects: [], circles: [], dimensions: [] },
      top: { rects: [], circles: [], dimensions: [] },
    },
    boxes3d: [],
  };
}

export interface StudioBuildOptions {
  presets: MaterialPreset[];
  hardwarePrices?: Partial<HardwarePricesLkr>;
  edgeBandPricePerRollLkr?: number | null;
}

export function buildFurnitureStudioPlan(
  spec: StudioSpec,
  options: StudioBuildOptions
): StudioPlanResult {
  const wMm = toMm(spec.width, spec.unit);
  const hMm = toMm(spec.height, spec.unit);
  const dMm = toMm(spec.depth, spec.unit);
  const tMm = toMm(spec.boardThickness, spec.unit);
  const rawBaseMm = spec.rules.baseStyle === 'flush' ? 0 : toMm(spec.baseHeight, spec.unit);

  if (
    !Number.isFinite(wMm) ||
    !Number.isFinite(hMm) ||
    !Number.isFinite(dMm) ||
    !Number.isFinite(tMm) ||
    wMm < 250 ||
    hMm < 250 ||
    dMm < 180 ||
    tMm < 6 ||
    tMm > 60
  ) {
    return emptyInvalidResult(spec, 'validation.positiveLength');
  }

  const baseMm = Math.max(0, Math.min(rawBaseMm, hMm - tMm * 3));
  const doors = Math.max(0, Math.min(6, Math.round(spec.doorCount)));
  const drawers = Math.max(0, Math.min(8, Math.round(spec.drawerCount)));
  const shelves = Math.max(0, Math.min(10, Math.round(spec.shelfCount)));
  const dividers = Math.max(0, Math.min(4, Math.round(spec.verticalDividers)));
  const backT = spec.rules.backMethod === 'none' ? 0 : Math.max(3, spec.rules.backThicknessMm);
  const gapMm = Math.max(1, Math.min(6, spec.rules.doorGapMm));

  const components: StudioComponentDetail[] = [];
  const boxes3d: BoxPart3D[] = [];
  const frontRects: OrthoRect[] = [];
  const frontCircles: OrthoCircle[] = [];
  const frontDims: OrthoDimensionCallout[] = [];
  const sideRects: OrthoRect[] = [];
  const sideCircles: OrthoCircle[] = [];
  const sideDims: OrthoDimensionCallout[] = [];
  const topRects: OrthoRect[] = [];
  const topCircles: OrthoCircle[] = [];
  const topDims: OrthoDimensionCallout[] = [];

  const unit = spec.unit;
  const mainPresetId = spec.materialPresetId;
  const backPresetId = spec.backPresetId || mainPresetId;

  const pushComponent = (item: StudioComponentDetail) => {
    if (item.quantity <= 0 || item.lengthMm <= 0 || item.widthMm <= 0) return;
    components.push({
      ...item,
      lengthMm: cleanFloat(item.lengthMm, 1),
      widthMm: cleanFloat(item.widthMm, 1),
      thicknessMm: cleanFloat(item.thicknessMm, 1),
    });
  };

  let carcassHeightMm = hMm - baseMm;
  let carcassDepthMm = dMm;
  let internalWidthMm = Math.max(50, wMm - 2 * tMm);
  let internalClearHeightMm = Math.max(50, carcassHeightMm - 2 * tMm);
  let drawerBoxHeightMm = 0;
  let doorHeightForHwMm = 0;
  let shelfSpanForHwMm = internalWidthMm / Math.max(1, dividers + 1);
  let hangingRodCount = 0;

  if (spec.furnitureType === 'office_table') {
    // Architectural Office Table / Study Desk
    const legW = Math.min(55, Math.max(38, tMm * 2));
    const hasDrawerBay = drawers > 0;
    const pedW = hasDrawerBay ? Math.min(440, Math.max(320, wMm * 0.3)) : 0;
    const apronH = hasDrawerBay
      ? Math.min(hMm - tMm - 100, Math.max(145 * Math.min(3, drawers) + 20, hMm - tMm - baseMm))
      : Math.min(110, Math.max(70, hMm * 0.14));
    const legH = hMm - tMm;

    pushComponent({
      id: 'comp-table-top',
      name: 'Table Top Panel',
      category: 'carcass',
      lengthMm: wMm,
      widthMm: dMm,
      thicknessMm: tMm,
      quantity: 1,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'All 4 edges',
      notes: 'Primary worktop surface',
    });
    pushComponent({
      id: 'comp-table-apron',
      name: 'Rear & Side Apron Rails',
      category: 'carcass',
      lengthMm: wMm - legW * 2,
      widthMm: 90,
      thicknessMm: tMm,
      quantity: 2,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'Bottom edge',
      notes: 'Under-top structural stiffener',
    });
    pushComponent({
      id: 'comp-table-legs',
      name: spec.rules.baseStyle === 'tapered_legs' ? 'Tapered Table Legs' : 'Square Table Legs',
      category: 'base',
      lengthMm: legH,
      widthMm: legW,
      thicknessMm: legW,
      quantity: 4,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'Solid / wrapped',
      notes: 'Corner support legs',
    });

    // Top 3D & Ortho
    boxes3d.push({
      id: 'top',
      name: 'Table Top',
      role: 'carcass',
      xMm: 0,
      yMm: hMm - tMm / 2,
      zMm: 0,
      wMm,
      hMm: tMm,
      dMm,
      explodeVec: [0, 1, 0],
    });
    frontRects.push({ xMm: 0, yMm: 0, wMm, hMm: tMm, kind: 'solid' });
    sideRects.push({ xMm: 0, yMm: 0, wMm: dMm, hMm: tMm, kind: 'solid' });
    topRects.push({ xMm: 0, yMm: 0, wMm, hMm: dMm, kind: 'solid' });

    // Apron rail
    boxes3d.push({
      id: 'rear-apron',
      name: 'Rear Modesty / Apron',
      role: 'carcass',
      xMm: 0,
      yMm: hMm - tMm - 55,
      zMm: -dMm / 2 + legW / 2 + tMm / 2,
      wMm: wMm - legW * 2,
      hMm: 110,
      dMm: tMm,
      explodeVec: [0, 0, -1],
    });
    frontRects.push({
      xMm: legW,
      yMm: tMm,
      wMm: wMm - legW * 2 - (hasDrawerBay ? pedW : 0),
      hMm: 95,
      kind: 'solid',
    });

    // 4 Legs
    const legOffsets: [number, number][] = [
      [-wMm / 2 + legW / 2 + 12, dMm / 2 - legW / 2 - 12],
      [wMm / 2 - legW / 2 - 12, dMm / 2 - legW / 2 - 12],
      [-wMm / 2 + legW / 2 + 12, -dMm / 2 + legW / 2 + 12],
      [wMm / 2 - legW / 2 - 12, -dMm / 2 + legW / 2 + 12],
    ];
    const taper = spec.rules.baseStyle === 'tapered_legs' ? 0.62 : 1;
    legOffsets.forEach(([lx, lz], idx) => {
      boxes3d.push({
        id: `leg-${idx}`,
        name: `Leg ${idx + 1}`,
        role: 'leg',
        xMm: lx,
        yMm: legH / 2,
        zMm: lz,
        wMm: legW,
        hMm: legH,
        dMm: legW,
        taperBottomRatio: taper,
        explodeVec: [Math.sign(lx) * 0.5, -0.8, Math.sign(lz) * 0.5],
      });
    });

    frontRects.push(
      { xMm: 12, yMm: tMm, wMm: legW, hMm: legH, kind: 'solid', taperBottomRatio: taper },
      {
        xMm: wMm - legW - 12,
        yMm: tMm,
        wMm: legW,
        hMm: legH,
        kind: 'solid',
        taperBottomRatio: taper,
      }
    );
    sideRects.push(
      { xMm: 12, yMm: tMm, wMm: legW, hMm: legH, kind: 'solid', taperBottomRatio: taper },
      {
        xMm: dMm - legW - 12,
        yMm: tMm,
        wMm: legW,
        hMm: legH,
        kind: 'solid',
        taperBottomRatio: taper,
      }
    );

    if (hasDrawerBay) {
      const visibleDrawers = Math.min(3, drawers);
      const pedDepth = dMm - 60;
      const pedLeftX = wMm - pedW - 12 - legW;
      const pedCenterX = wMm / 2 - 12 - legW - pedW / 2;
      drawerBoxHeightMm = cleanFloat((apronH - (visibleDrawers + 1) * gapMm) / visibleDrawers, 1);

      pushComponent({
        id: 'comp-ped-sides',
        name: 'Drawer Pedestal Sides',
        category: 'carcass',
        lengthMm: apronH,
        widthMm: pedDepth,
        thicknessMm: tMm,
        quantity: 2,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'Front edge',
        notes: 'Right-hand desk drawer box housing',
      });
      pushComponent({
        id: 'comp-ped-btm',
        name: 'Drawer Pedestal Bottom',
        category: 'carcass',
        lengthMm: pedW - 2 * tMm,
        widthMm: pedDepth,
        thicknessMm: tMm,
        quantity: 1,
        materialPresetId: mainPresetId,
        grainLock: 'none',
        edgeBandingNote: 'Front edge',
        notes: 'Pedestal floor',
      });
      pushComponent({
        id: 'comp-ped-drawers',
        name: 'Desk Drawer Fronts',
        category: 'front',
        lengthMm: pedW - gapMm * 2,
        widthMm: drawerBoxHeightMm,
        thicknessMm: tMm,
        quantity: visibleDrawers,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'All 4 edges',
        notes: 'Pedestal drawer fronts',
      });
      pushComponent({
        id: 'comp-ped-drawer-boxes',
        name: 'Drawer Inner Box Sets',
        category: 'internal',
        lengthMm: Math.max(150, pedDepth - 55),
        widthMm: Math.max(85, drawerBoxHeightMm - 35),
        thicknessMm: 12,
        quantity: visibleDrawers * 4,
        materialPresetId: backPresetId,
        grainLock: 'none',
        edgeBandingNote: 'Top edges',
        notes: 'Sides + front/back sub-boxes',
      });

      // Pedestal sides + bottom in 3D
      boxes3d.push(
        {
          id: 'ped-left',
          name: 'Pedestal Inner Side',
          role: 'carcass',
          xMm: pedCenterX - pedW / 2 + tMm / 2,
          yMm: hMm - tMm - apronH / 2,
          zMm: 0,
          wMm: tMm,
          hMm: apronH,
          dMm: pedDepth,
          explodeVec: [-0.4, 0, 0],
        },
        {
          id: 'ped-right',
          name: 'Pedestal Outer Side',
          role: 'carcass',
          xMm: pedCenterX + pedW / 2 - tMm / 2,
          yMm: hMm - tMm - apronH / 2,
          zMm: 0,
          wMm: tMm,
          hMm: apronH,
          dMm: pedDepth,
          explodeVec: [0.6, 0, 0],
        },
        {
          id: 'ped-btm',
          name: 'Pedestal Bottom',
          role: 'carcass',
          xMm: pedCenterX,
          yMm: hMm - tMm - apronH + tMm / 2,
          zMm: 0,
          wMm: pedW - 2 * tMm,
          hMm: tMm,
          dMm: pedDepth,
          explodeVec: [0, -0.5, 0],
        }
      );

      for (let dIdx = 0; dIdx < visibleDrawers; dIdx++) {
        const dyTop = tMm + gapMm + dIdx * (drawerBoxHeightMm + gapMm);
        frontRects.push({
          xMm: pedLeftX + gapMm,
          yMm: dyTop,
          wMm: pedW - gapMm * 2,
          hMm: drawerBoxHeightMm,
          kind: 'solid',
        });
        frontRects.push({
          xMm: pedLeftX + pedW / 2 - 42,
          yMm: dyTop + drawerBoxHeightMm * 0.25,
          wMm: 84,
          hMm: 8,
          kind: 'handle',
        });
        const yCenter = hMm - tMm - gapMm - dIdx * (drawerBoxHeightMm + gapMm) - drawerBoxHeightMm / 2;
        boxes3d.push({
          id: `drawer-front-${dIdx}`,
          name: `Drawer ${dIdx + 1}`,
          role: 'drawer',
          xMm: pedCenterX,
          yMm: yCenter,
          zMm: pedDepth / 2 + tMm / 2,
          wMm: pedW - gapMm * 2,
          hMm: drawerBoxHeightMm,
          dMm: tMm,
          drawerPullZMm: Math.min(260, pedDepth * 0.55),
          explodeVec: [0, 0, 1.2],
        });
        boxes3d.push({
          id: `drawer-handle-${dIdx}`,
          name: `Drawer Handle ${dIdx + 1}`,
          role: 'handle',
          xMm: pedCenterX,
          yMm: yCenter + drawerBoxHeightMm * 0.16,
          zMm: pedDepth / 2 + tMm + 11,
          wMm: Math.min(110, pedW * 0.28),
          hMm: 12,
          dMm: 20,
          drawerPullZMm: Math.min(260, pedDepth * 0.55),
          explodeVec: [0, 0, 1.4],
        });
      }
      sideRects.push({
        xMm: 30,
        yMm: tMm,
        wMm: pedDepth,
        hMm: apronH,
        kind: 'dashed',
      });
    }

    carcassHeightMm = apronH;
    carcassDepthMm = dMm;
    internalWidthMm = wMm - legW * 2;
    internalClearHeightMm = legH;

    topDims.push(
      { id: 'w', orientation: 'horizontal', anchorMm: 0, startMm: 0, endMm: wMm, label: fmtDim(wMm, unit), side: 'top' },
      { id: 'd', orientation: 'vertical', anchorMm: 0, startMm: 0, endMm: dMm, label: fmtDim(dMm, unit), side: 'left' }
    );
    frontDims.push(
      { id: 'h', orientation: 'vertical', anchorMm: 0, startMm: 0, endMm: hMm, label: fmtDim(hMm, unit), side: 'left' },
      { id: 'knee', orientation: 'vertical', anchorMm: 0, startMm: tMm + apronH, endMm: hMm, label: fmtDim(hMm - tMm - apronH, unit), side: 'left' }
    );
    sideDims.push(
      { id: 'sd', orientation: 'horizontal', anchorMm: 0, startMm: 0, endMm: dMm, label: fmtDim(dMm, unit), side: 'top' }
    );
  } else if (spec.furnitureType === 'bed') {
    // Timber / Panel Bed Frame (Headboard, Footboard, Side Rails, Center Beam, Mattress Slats, Optional Under-Bed Drawers)
    const headH = hMm;
    const footH = Math.max(320, Math.min(520, hMm * 0.44));
    const railH = Math.max(150, Math.min(240, footH - baseMm));
    const legH = Math.max(120, Math.min(300, baseMm));
    const slatCount = Math.max(8, Math.round((dMm - 2 * tMm) / 170));

    pushComponent({
      id: 'comp-bed-headboard',
      name: 'Headboard Panel',
      category: 'carcass',
      lengthMm: wMm,
      widthMm: headH - legH * 0.5,
      thicknessMm: tMm,
      quantity: 1,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'Top & side edges',
      notes: 'Full-width sculpted or straight headboard',
    });
    pushComponent({
      id: 'comp-bed-footboard',
      name: 'Footboard Panel',
      category: 'carcass',
      lengthMm: wMm,
      widthMm: footH - legH * 0.5,
      thicknessMm: tMm,
      quantity: 1,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'Top & side edges',
      notes: 'Lower foot panel',
    });
    pushComponent({
      id: 'comp-bed-rails',
      name: 'Side Rails (Long)',
      category: 'carcass',
      lengthMm: dMm - 2 * tMm,
      widthMm: railH,
      thicknessMm: tMm,
      quantity: 2,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'Top edge',
      notes: 'Left & right bed frame rails',
    });
    pushComponent({
      id: 'comp-bed-slats',
      name: 'Mattress Support Slats',
      category: 'internal',
      lengthMm: wMm - 2 * tMm,
      widthMm: 90,
      thicknessMm: Math.min(22, tMm),
      quantity: slatCount,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'None (raw/planed)',
      notes: `${slatCount} cross slats across center bearer`,
    });
    if (drawers > 0) {
      const underDrwW = cleanFloat((dMm - 2 * tMm - 140) / Math.max(1, Math.ceil(drawers / 2)), 1);
      pushComponent({
        id: 'comp-bed-drawers',
        name: 'Under-Bed Drawer Fronts',
        category: 'front',
        lengthMm: underDrwW,
        widthMm: Math.max(140, legH - 18),
        thicknessMm: tMm,
        quantity: drawers,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'All 4 edges',
        notes: 'Roll-out / slide under-bed storage drawers',
      });
    }

    // 3D & Ortho for Bed (X=Width, Y=Height, Z=Depth=Length of bed)
    boxes3d.push(
      {
        id: 'bed-headboard',
        name: 'Headboard',
        role: 'carcass',
        xMm: 0,
        yMm: legH * 0.4 + (headH - legH * 0.4) / 2,
        zMm: -dMm / 2 + tMm / 2,
        wMm,
        hMm: headH - legH * 0.4,
        dMm: tMm,
        explodeVec: [0, 0.3, -1],
      },
      {
        id: 'bed-footboard',
        name: 'Footboard',
        role: 'carcass',
        xMm: 0,
        yMm: legH * 0.4 + (footH - legH * 0.4) / 2,
        zMm: dMm / 2 - tMm / 2,
        wMm,
        hMm: footH - legH * 0.4,
        dMm: tMm,
        explodeVec: [0, 0.2, 1],
      },
      {
        id: 'bed-rail-l',
        name: 'Left Side Rail',
        role: 'carcass',
        xMm: -wMm / 2 + tMm / 2,
        yMm: legH + railH / 2,
        zMm: 0,
        wMm: tMm,
        hMm: railH,
        dMm: dMm - 2 * tMm,
        explodeVec: [-1, 0, 0],
      },
      {
        id: 'bed-rail-r',
        name: 'Right Side Rail',
        role: 'carcass',
        xMm: wMm / 2 - tMm / 2,
        yMm: legH + railH / 2,
        zMm: 0,
        wMm: tMm,
        hMm: railH,
        dMm: dMm - 2 * tMm,
        explodeVec: [1, 0, 0],
      }
    );

    // 4 Corner posts/legs
    const postW = 55;
    const postPositions: [number, number][] = [
      [-wMm / 2 + postW / 2, -dMm / 2 + postW / 2],
      [wMm / 2 - postW / 2, -dMm / 2 + postW / 2],
      [-wMm / 2 + postW / 2, dMm / 2 - postW / 2],
      [wMm / 2 - postW / 2, dMm / 2 - postW / 2],
    ];
    postPositions.forEach(([px, pz], idx) => {
      boxes3d.push({
        id: `bed-leg-${idx}`,
        name: `Bed Post ${idx + 1}`,
        role: 'leg',
        xMm: px,
        yMm: legH / 2,
        zMm: pz,
        wMm: postW,
        hMm: legH,
        dMm: postW,
        taperBottomRatio: spec.rules.baseStyle === 'tapered_legs' ? 0.7 : 1,
        explodeVec: [Math.sign(px) * 0.5, -0.7, Math.sign(pz) * 0.5],
      });
    });

    // Mattress Slats
    const slatSpan = dMm - 2 * tMm - 60;
    for (let s = 0; s < slatCount; s++) {
      const sz = -slatSpan / 2 + (s * slatSpan) / Math.max(1, slatCount - 1);
      boxes3d.push({
        id: `bed-slat-${s}`,
        name: `Slat ${s + 1}`,
        role: 'slat',
        xMm: 0,
        yMm: legH + railH * 0.45,
        zMm: sz,
        wMm: wMm - 2 * tMm,
        hMm: 20,
        dMm: 85,
        explodeVec: [0, 0.7, 0],
      });
      topRects.push({
        xMm: tMm,
        yMm: dMm / 2 + sz - 42,
        wMm: wMm - 2 * tMm,
        hMm: 85,
        kind: 'slat',
      });
    }

    // Ortho Front (Footboard + Headboard behind)
    frontRects.push(
      { xMm: 0, yMm: 0, wMm, hMm: headH - legH * 0.4, kind: 'dashed' },
      { xMm: 0, yMm: headH - footH, wMm, hMm: footH - legH * 0.4, kind: 'solid' },
      { xMm: 0, yMm: headH - legH, wMm: postW, hMm: legH, kind: 'solid' },
      { xMm: wMm - postW, yMm: headH - legH, wMm: postW, hMm: legH, kind: 'solid' }
    );
    // Ortho Side (Headboard on left, side rail, footboard on right)
    sideRects.push(
      { xMm: 0, yMm: 0, wMm: tMm, hMm: headH - legH * 0.4, kind: 'solid' },
      { xMm: dMm - tMm, yMm: headH - footH, wMm: tMm, hMm: footH - legH * 0.4, kind: 'solid' },
      { xMm: tMm, yMm: headH - legH - railH, wMm: dMm - 2 * tMm, hMm: railH, kind: 'solid' },
      { xMm: 0, yMm: headH - legH, wMm: postW, hMm: legH, kind: 'solid' },
      { xMm: dMm - postW, yMm: headH - legH, wMm: postW, hMm: legH, kind: 'solid' }
    );
    // Ortho Top
    topRects.push(
      { xMm: 0, yMm: 0, wMm, hMm: tMm, kind: 'solid' },
      { xMm: 0, yMm: dMm - tMm, wMm, hMm: tMm, kind: 'solid' },
      { xMm: 0, yMm: tMm, wMm: tMm, hMm: dMm - 2 * tMm, kind: 'solid' },
      { xMm: wMm - tMm, yMm: tMm, wMm: tMm, hMm: dMm - 2 * tMm, kind: 'solid' }
    );

    carcassHeightMm = railH;
    internalWidthMm = wMm - 2 * tMm;
    internalClearHeightMm = headH;

    topDims.push(
      { id: 'w', orientation: 'horizontal', anchorMm: 0, startMm: 0, endMm: wMm, label: fmtDim(wMm, unit), side: 'top' },
      { id: 'd', orientation: 'vertical', anchorMm: 0, startMm: 0, endMm: dMm, label: fmtDim(dMm, unit), side: 'left' }
    );
    frontDims.push(
      { id: 'h', orientation: 'vertical', anchorMm: 0, startMm: 0, endMm: headH, label: fmtDim(headH, unit), side: 'left' },
      { id: 'leg', orientation: 'vertical', anchorMm: 0, startMm: headH - legH, endMm: headH, label: fmtDim(legH, unit), side: 'left' }
    );
    sideDims.push(
      { id: 'sd', orientation: 'horizontal', anchorMm: 0, startMm: 0, endMm: dMm, label: fmtDim(dMm, unit), side: 'top' },
      { id: 'fh', orientation: 'vertical', anchorMm: 0, startMm: headH - footH, endMm: headH, label: fmtDim(footH, unit), side: 'right' }
    );
  } else {
    // Architectural Carcass Furniture:
    // Wardrobe, Kitchen Cupboard, Bookshelf, Shoe Rack, Drawer Chest, TV Cabinet, Custom
    const isOverlay = spec.rules.doorStyle === 'overlay' && (doors > 0 || drawers > 0);
    const hasFrontClosure = doors > 0 || drawers > 0;
    carcassDepthMm = isOverlay && hasFrontClosure ? Math.max(120, dMm - tMm) : dMm;
    const structuralDepth =
      spec.rules.backMethod === 'surface' ? Math.max(100, carcassDepthMm - backT) : carcassDepthMm;

    const isOverSides = spec.rules.joineryConstruction === 'over_sides';
    const topBottomWidthMm = isOverSides ? wMm : Math.max(80, wMm - 2 * tMm);
    const sideHeightMm = isOverSides ? Math.max(80, carcassHeightMm - 2 * tMm) : carcassHeightMm;

    internalWidthMm = Math.max(60, wMm - 2 * tMm);
    internalClearHeightMm = Math.max(80, carcassHeightMm - 2 * tMm);

    // 1. Carcass Side Panels
    pushComponent({
      id: 'comp-sides',
      name: 'Left & Right Side Panels',
      category: 'carcass',
      lengthMm: sideHeightMm,
      widthMm: structuralDepth,
      thicknessMm: tMm,
      quantity: 2,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: 'Front edge (+ top/bottom if between sides)',
      notes: isOverSides ? 'Captured between top & bottom boards' : 'Full-height carcass sides',
    });

    // 2. Top & Bottom Panels
    pushComponent({
      id: 'comp-top-btm',
      name: 'Top & Bottom Panels',
      category: 'carcass',
      lengthMm: topBottomWidthMm,
      widthMm: structuralDepth,
      thicknessMm: tMm,
      quantity: 2,
      materialPresetId: mainPresetId,
      grainLock: 'length',
      edgeBandingNote: isOverSides ? 'Front, Left & Right' : 'Front edge',
      notes: isOverSides ? 'Sits over side panels' : 'Fitted between side panels',
    });

    // Carcass Z center (back = -dMm/2, front = +dMm/2)
    const carcassCenterZ =
      isOverlay && hasFrontClosure
        ? -dMm / 2 + carcassDepthMm / 2
        : 0;
    const frontOverlayZ = dMm / 2 - tMm / 2;
    const frontInsetZ = carcassCenterZ + carcassDepthMm / 2 - tMm / 2;
    const frontFaceZ = isOverlay ? frontOverlayZ : frontInsetZ;

    // 3D Carcass boxes
    const sideCenterY = baseMm + carcassHeightMm / 2;
    boxes3d.push(
      {
        id: 'carcass-left',
        name: 'Left Side Panel',
        role: 'carcass',
        xMm: -wMm / 2 + tMm / 2,
        yMm: sideCenterY,
        zMm: carcassCenterZ - (spec.rules.backMethod === 'surface' ? -backT / 2 : 0),
        wMm: tMm,
        hMm: sideHeightMm,
        dMm: structuralDepth,
        explodeVec: [-1, 0, 0],
      },
      {
        id: 'carcass-right',
        name: 'Right Side Panel',
        role: 'carcass',
        xMm: wMm / 2 - tMm / 2,
        yMm: sideCenterY,
        zMm: carcassCenterZ - (spec.rules.backMethod === 'surface' ? -backT / 2 : 0),
        wMm: tMm,
        hMm: sideHeightMm,
        dMm: structuralDepth,
        explodeVec: [1, 0, 0],
      },
      {
        id: 'carcass-top',
        name: 'Top Panel',
        role: 'carcass',
        xMm: 0,
        yMm: hMm - tMm / 2,
        zMm: carcassCenterZ - (spec.rules.backMethod === 'surface' ? -backT / 2 : 0),
        wMm: topBottomWidthMm,
        hMm: tMm,
        dMm: structuralDepth,
        explodeVec: [0, 1, 0],
      },
      {
        id: 'carcass-bottom',
        name: 'Bottom Panel',
        role: 'carcass',
        xMm: 0,
        yMm: baseMm + tMm / 2,
        zMm: carcassCenterZ - (spec.rules.backMethod === 'surface' ? -backT / 2 : 0),
        wMm: topBottomWidthMm,
        hMm: tMm,
        dMm: structuralDepth,
        explodeVec: [0, -0.5, 0],
      }
    );

    // Ortho outer carcass outlines
    frontRects.push(
      { xMm: 0, yMm: 0, wMm, hMm: carcassHeightMm, kind: 'solid' },
      // Dashed internal wall thickness
      { xMm: tMm, yMm: tMm, wMm: internalWidthMm, hMm: internalClearHeightMm, kind: 'dashed' }
    );
    sideRects.push(
      { xMm: 0, yMm: 0, wMm: dMm, hMm: carcassHeightMm, kind: 'solid' },
      { xMm: backT > 0 ? backT + 8 : tMm, yMm: tMm, wMm: Math.max(30, dMm - (backT > 0 ? backT + 8 : tMm) - tMm), hMm: internalClearHeightMm, kind: 'dashed' }
    );
    topRects.push({ xMm: 0, yMm: 0, wMm, hMm: dMm, kind: 'solid' });

    // 3. Back Panel
    if (spec.rules.backMethod !== 'none') {
      const backW = spec.rules.backMethod === 'rabbeted' ? wMm - tMm : wMm;
      const backH = spec.rules.backMethod === 'rabbeted' ? carcassHeightMm - tMm : carcassHeightMm;
      pushComponent({
        id: 'comp-back',
        name: 'Back Panel',
        category: 'back',
        lengthMm: backH,
        widthMm: backW,
        thicknessMm: backT,
        quantity: 1,
        materialPresetId: backPresetId,
        grainLock: 'length',
        edgeBandingNote: 'None (hidden)',
        notes: spec.rules.backMethod === 'rabbeted' ? 'Set in rear rabbet groove' : 'Surface fixed behind carcass',
      });
      const backZ = spec.rules.backMethod === 'surface' ? -dMm / 2 + backT / 2 : -dMm / 2 + backT / 2 + 12;
      boxes3d.push({
        id: 'back-panel',
        name: 'Back Panel',
        role: 'back',
        xMm: 0,
        yMm: sideCenterY,
        zMm: backZ,
        wMm: backW,
        hMm: backH,
        dMm: backT,
        explodeVec: [0, 0, -1.2],
      });
    }

    // 4. Base Frame / Legs / Plinth
    if (baseMm > 0) {
      if (spec.rules.baseStyle === 'plinth') {
        const plinthRecess = 35;
        const plinthW = Math.max(80, wMm - 2 * plinthRecess);
        const plinthD = Math.max(80, carcassDepthMm - 2 * plinthRecess);
        pushComponent({
          id: 'comp-plinth-fb',
          name: 'Plinth Kickboard (Front & Back)',
          category: 'base',
          lengthMm: plinthW,
          widthMm: baseMm,
          thicknessMm: tMm,
          quantity: 2,
          materialPresetId: mainPresetId,
          grainLock: 'length',
          edgeBandingNote: 'Bottom edge sealed',
          notes: 'Recessed toe-kick plinth',
        });
        pushComponent({
          id: 'comp-plinth-sides',
          name: 'Plinth Side Return Rails',
          category: 'base',
          lengthMm: plinthD - 2 * tMm,
          widthMm: baseMm,
          thicknessMm: tMm,
          quantity: 2,
          materialPresetId: mainPresetId,
          grainLock: 'length',
          edgeBandingNote: 'Bottom edge sealed',
          notes: 'Supports carcass bottom panel',
        });
        boxes3d.push(
          {
            id: 'plinth-front',
            name: 'Front Plinth',
            role: 'leg',
            xMm: 0,
            yMm: baseMm / 2,
            zMm: carcassCenterZ + plinthD / 2 - tMm / 2,
            wMm: plinthW,
            hMm: baseMm,
            dMm: tMm,
            explodeVec: [0, -1, 0.3],
          },
          {
            id: 'plinth-back',
            name: 'Back Plinth',
            role: 'leg',
            xMm: 0,
            yMm: baseMm / 2,
            zMm: carcassCenterZ - plinthD / 2 + tMm / 2,
            wMm: plinthW,
            hMm: baseMm,
            dMm: tMm,
            explodeVec: [0, -1, -0.3],
          }
        );
        frontRects.push({
          xMm: plinthRecess,
          yMm: carcassHeightMm,
          wMm: plinthW,
          hMm: baseMm,
          kind: 'solid',
        });
        sideRects.push({
          xMm: plinthRecess,
          yMm: carcassHeightMm,
          wMm: plinthD,
          hMm: baseMm,
          kind: 'solid',
        });
      } else {
        // Tapered or Straight Corner Legs + Under-frame Apron & Stretcher Rails
        const legTopW = Math.min(48, Math.max(34, tMm * 2));
        const taper = spec.rules.baseStyle === 'tapered_legs' ? 0.56 : 1;
        const inset = Math.min(45, wMm * 0.05);
        const railH = Math.min(55, Math.max(28, baseMm * 0.25));
        const stretcherY = Math.max(25, baseMm * 0.22);

        pushComponent({
          id: 'comp-legs',
          name: spec.rules.baseStyle === 'tapered_legs' ? 'Tapered Timber Legs' : 'Straight Timber Legs',
          category: 'base',
          lengthMm: baseMm,
          widthMm: legTopW,
          thicknessMm: legTopW,
          quantity: 4,
          materialPresetId: mainPresetId,
          grainLock: 'length',
          edgeBandingNote: 'Solid timber / turned',
          notes: `Base leg height ${fmtDim(baseMm, unit)}`,
        });
        pushComponent({
          id: 'comp-leg-rails',
          name: 'Base Apron & Stretcher Rails',
          category: 'base',
          lengthMm: wMm - 2 * inset - 2 * legTopW,
          widthMm: railH,
          thicknessMm: Math.max(20, tMm),
          quantity: 4,
          materialPresetId: mainPresetId,
          grainLock: 'length',
          edgeBandingNote: 'Solid rail frame',
          notes: 'Front/back leg frame rails',
        });

        const legCoords: [number, number][] = [
          [-wMm / 2 + inset + legTopW / 2, carcassCenterZ + carcassDepthMm / 2 - inset - legTopW / 2],
          [wMm / 2 - inset - legTopW / 2, carcassCenterZ + carcassDepthMm / 2 - inset - legTopW / 2],
          [-wMm / 2 + inset + legTopW / 2, carcassCenterZ - carcassDepthMm / 2 + inset + legTopW / 2],
          [wMm / 2 - inset - legTopW / 2, carcassCenterZ - carcassDepthMm / 2 + inset + legTopW / 2],
        ];
        legCoords.forEach(([lx, lz], i) => {
          boxes3d.push({
            id: `leg-${i}`,
            name: `Corner Leg ${i + 1}`,
            role: 'leg',
            xMm: lx,
            yMm: baseMm / 2,
            zMm: lz,
            wMm: legTopW,
            hMm: baseMm,
            dMm: legTopW,
            taperBottomRatio: taper,
            explodeVec: [Math.sign(lx) * 0.4, -1, Math.sign(lz) * 0.4],
          });
        });

        // Under-carcass apron & lower stretcher rail (matches attached wardrobe reference!)
        boxes3d.push(
          {
            id: 'leg-apron-f',
            name: 'Front Apron Rail',
            role: 'leg',
            xMm: 0,
            yMm: baseMm - railH / 2,
            zMm: carcassCenterZ + carcassDepthMm / 2 - inset - legTopW / 2,
            wMm: wMm - 2 * inset - 2 * legTopW,
            hMm: railH,
            dMm: Math.min(28, legTopW * 0.7),
            explodeVec: [0, -0.8, 0.3],
          },
          {
            id: 'leg-apron-b',
            name: 'Back Apron Rail',
            role: 'leg',
            xMm: 0,
            yMm: baseMm - railH / 2,
            zMm: carcassCenterZ - carcassDepthMm / 2 + inset + legTopW / 2,
            wMm: wMm - 2 * inset - 2 * legTopW,
            hMm: railH,
            dMm: Math.min(28, legTopW * 0.7),
            explodeVec: [0, -0.8, -0.3],
          },
          {
            id: 'leg-stretcher-l',
            name: 'Left Side Stretcher',
            role: 'leg',
            xMm: -wMm / 2 + inset + legTopW / 2,
            yMm: stretcherY,
            zMm: carcassCenterZ,
            wMm: 22,
            hMm: 22,
            dMm: Math.max(60, carcassDepthMm - 2 * inset - 2 * legTopW),
            explodeVec: [-0.4, -1, 0],
          },
          {
            id: 'leg-stretcher-r',
            name: 'Right Side Stretcher',
            role: 'leg',
            xMm: wMm / 2 - inset - legTopW / 2,
            yMm: stretcherY,
            zMm: carcassCenterZ,
            wMm: 22,
            hMm: 22,
            dMm: Math.max(60, carcassDepthMm - 2 * inset - 2 * legTopW),
            explodeVec: [0.4, -1, 0],
          }
        );

        // Front & Side orthographic legs + rails
        frontRects.push(
          { xMm: inset, yMm: carcassHeightMm, wMm: legTopW, hMm: baseMm, kind: 'solid', taperBottomRatio: taper },
          { xMm: wMm - inset - legTopW, yMm: carcassHeightMm, wMm: legTopW, hMm: baseMm, kind: 'solid', taperBottomRatio: taper },
          { xMm: inset + legTopW, yMm: carcassHeightMm, wMm: wMm - 2 * inset - 2 * legTopW, hMm: railH, kind: 'solid' }
        );
        sideRects.push(
          { xMm: inset, yMm: carcassHeightMm, wMm: legTopW, hMm: baseMm, kind: 'solid', taperBottomRatio: taper },
          { xMm: dMm - inset - legTopW, yMm: carcassHeightMm, wMm: legTopW, hMm: baseMm, kind: 'solid', taperBottomRatio: taper },
          { xMm: inset + legTopW, yMm: carcassHeightMm + baseMm - stretcherY - 12, wMm: Math.max(40, dMm - 2 * inset - 2 * legTopW), hMm: 22, kind: 'solid' }
        );
      }
    }

    // 5. Internal Vertical Dividers
    const bayCount = dividers + 1;
    const totalDividerThickness = dividers * tMm;
    const bayClearWidthMm = Math.max(60, (internalWidthMm - totalDividerThickness) / bayCount);
    shelfSpanForHwMm = bayClearWidthMm;

    // Determine drawer bay height and placement
    const hasBothDoorsAndDrawers = doors > 0 && drawers > 0;
    const drawerCols =
      spec.furnitureType === 'wardrobe' || spec.furnitureType === 'kitchen_cupboard'
        ? Math.min(2, Math.max(1, drawers))
        : 1;
    const drawerRows = drawers > 0 ? Math.ceil(drawers / drawerCols) : 0;

    // Height reserved for drawer zone
    const maxDrawerZone = doors > 0 ? internalClearHeightMm * 0.42 : internalClearHeightMm;
    const rawDrawerFrontH =
      doors === 0 && drawers > 0
        ? (internalClearHeightMm - (drawerRows + 1) * gapMm) / drawerRows
        : spec.furnitureType === 'wardrobe'
          ? Math.min(185, Math.max(125, internalClearHeightMm * 0.115))
          : Math.min(180, Math.max(120, maxDrawerZone / Math.max(1, drawerRows)));

    const drawerZoneH =
      drawers > 0
        ? Math.min(maxDrawerZone, drawerRows * rawDrawerFrontH + (drawerRows + 1) * gapMm + tMm)
        : 0;
    drawerBoxHeightMm = drawers > 0 ? cleanFloat((drawerZoneH - tMm - (drawerRows + 1) * gapMm) / drawerRows, 1) : 0;

    const upperZoneClearH = Math.max(80, internalClearHeightMm - drawerZoneH);
    const drawerAtTop = spec.furnitureType === 'kitchen_cupboard' && doors > 0 && drawers > 0;

    // Divider panel height spans upper zone (or full internal height if dividers needed through drawers)
    if (dividers > 0) {
      pushComponent({
        id: 'comp-dividers',
        name: 'Vertical Divider Panels',
        category: 'internal',
        lengthMm: upperZoneClearH,
        widthMm: Math.max(80, structuralDepth - tMm - 15),
        thicknessMm: tMm,
        quantity: dividers,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'Front edge',
        notes: `Splits interior into ${bayCount} bays`,
      });
      for (let d = 1; d <= dividers; d++) {
        const divX = -internalWidthMm / 2 + d * bayClearWidthMm + (d - 0.5) * tMm;
        const divCenterY = drawerAtTop
          ? baseMm + tMm + upperZoneClearH / 2
          : baseMm + tMm + drawerZoneH + upperZoneClearH / 2;
        boxes3d.push({
          id: `divider-${d}`,
          name: `Vertical Divider ${d}`,
          role: 'shelf',
          xMm: divX,
          yMm: divCenterY,
          zMm: carcassCenterZ - tMm / 2,
          wMm: tMm,
          hMm: upperZoneClearH,
          dMm: Math.max(80, structuralDepth - tMm - 15),
          explodeVec: [0, 0, 0.2],
        });
        frontRects.push({
          xMm: wMm / 2 + divX - tMm / 2,
          yMm: hMm - (divCenterY + upperZoneClearH / 2),
          wMm: tMm,
          hMm: upperZoneClearH,
          kind: 'dashed',
        });
      }
    }

    // 6. Parting rail separating Doors and Drawers (when both exist)
    if (hasBothDoorsAndDrawers) {
      pushComponent({
        id: 'comp-drawer-rail',
        name: 'Drawer / Door Divider Shelf',
        category: 'internal',
        lengthMm: internalWidthMm,
        widthMm: Math.max(80, structuralDepth - tMm - 10),
        thicknessMm: tMm,
        quantity: 1,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'Front edge',
        notes: 'Horizontal divider between door & drawer zones',
      });
      const railY = drawerAtTop
        ? hMm - tMm - drawerZoneH + tMm / 2
        : baseMm + tMm + drawerZoneH - tMm / 2;
      boxes3d.push({
        id: 'drawer-parting-shelf',
        name: 'Drawer Divider Shelf',
        role: 'shelf',
        xMm: 0,
        yMm: railY,
        zMm: carcassCenterZ - tMm / 2,
        wMm: internalWidthMm,
        hMm: tMm,
        dMm: Math.max(80, structuralDepth - tMm - 10),
        explodeVec: [0, 0, 0.3],
      });
      const railTopInOrtho = hMm - (railY + tMm / 2);
      frontRects.push({ xMm: tMm, yMm: railTopInOrtho, wMm: internalWidthMm, hMm: tMm, kind: 'dashed' });
      sideRects.push({ xMm: backT + 8, yMm: railTopInOrtho, wMm: dMm - backT - 8 - tMm, hMm: tMm, kind: 'dashed' });
    }

    // 7. Internal Adjustable Shelves
    if (shelves > 0) {
      const shelfDepthMm = Math.max(80, structuralDepth - tMm - 25);
      pushComponent({
        id: 'comp-shelves',
        name: 'Internal Shelves',
        category: 'internal',
        lengthMm: bayClearWidthMm,
        widthMm: shelfDepthMm,
        thicknessMm: tMm,
        quantity: shelves,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'Front edge',
        notes: `${shelves} adjustable/fixed shelves across ${bayCount} bay(s)`,
      });

      const shelfZoneBottomY = drawerAtTop ? baseMm + tMm : baseMm + tMm + drawerZoneH;
      const topOffsetBias = spec.furnitureType === 'wardrobe' && spec.hasHangingRod ? 0.78 : 0;

      for (let s = 0; s < shelves; s++) {
        const frac =
          shelves === 1 && topOffsetBias > 0
            ? topOffsetBias
            : (s + 1) / (shelves + 1);
        const shelfY = shelfZoneBottomY + frac * upperZoneClearH;
        const bayIdx = s % bayCount;
        const bx = -internalWidthMm / 2 + bayIdx * (bayClearWidthMm + tMm) + bayClearWidthMm / 2;
        const boxW = dividers === 0 ? internalWidthMm : bayClearWidthMm;
        const centerX = dividers === 0 ? 0 : bx;

        boxes3d.push({
          id: `shelf-${s}`,
          name: `Shelf ${s + 1}`,
          role: 'shelf',
          xMm: centerX,
          yMm: shelfY,
          zMm: carcassCenterZ - tMm / 2,
          wMm: boxW,
          hMm: tMm,
          dMm: shelfDepthMm,
          explodeVec: [0, 0.25, 0.25],
        });

        const shelfTopOrtho = hMm - (shelfY + tMm / 2);
        frontRects.push({
          xMm: wMm / 2 + centerX - boxW / 2,
          yMm: shelfTopOrtho,
          wMm: boxW,
          hMm: tMm,
          kind: 'dashed',
        });
        sideRects.push({
          xMm: backT + 8,
          yMm: shelfTopOrtho,
          wMm: shelfDepthMm,
          hMm: tMm,
          kind: 'dashed',
        });
      }
    }

    // 8. Hanging Rod (for Wardrobe)
    if (spec.hasHangingRod) {
      hangingRodCount = 1;
      const rodY =
        baseMm + tMm + (drawerAtTop ? 0 : drawerZoneH) +
        (shelves > 0 && spec.furnitureType === 'wardrobe'
          ? upperZoneClearH * 0.71
          : upperZoneClearH * 0.86);
      const rodZ = carcassCenterZ;
      const rodSpan = dividers === 0 ? internalWidthMm : bayClearWidthMm;
      const rodX = dividers === 0 ? 0 : -internalWidthMm / 2 + bayClearWidthMm / 2;

      boxes3d.push({
        id: 'hanging-rod',
        name: 'Chrome Hanging Rod',
        role: 'rod',
        xMm: rodX,
        yMm: rodY,
        zMm: rodZ,
        wMm: rodSpan,
        hMm: 25,
        dMm: 25,
        isCylinder: true,
        cylinderAxis: 'x',
        explodeVec: [0, 0.15, 0.4],
      });

      const rodOrthoY = hMm - rodY;
      frontRects.push({
        xMm: wMm / 2 + rodX - rodSpan / 2,
        yMm: rodOrthoY - 11,
        wMm: rodSpan,
        hMm: 22,
        kind: 'dashed',
      });
      sideCircles.push({
        cxMm: dMm / 2,
        cyMm: rodOrthoY,
        rMm: 12,
        kind: 'solid',
      });
    }

    // 9. Doors
    if (doors > 0) {
      const doorZoneWidth = isOverlay ? wMm : internalWidthMm;
      const doorH = Math.max(
        100,
        (isOverlay ? carcassHeightMm - drawerZoneH : upperZoneClearH) - gapMm * 2
      );
      doorHeightForHwMm = doorH;
      const singleDoorW = cleanFloat((doorZoneWidth - (doors + 1) * gapMm) / doors, 1);

      pushComponent({
        id: 'comp-doors',
        name: 'Cabinet Doors / Shutters',
        category: 'front',
        lengthMm: doorH,
        widthMm: singleDoorW,
        thicknessMm: tMm,
        quantity: doors,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'All 4 edges',
        notes: `${spec.rules.doorStyle === 'overlay' ? 'Full-overlay' : 'Inset'} doors (${gapMm} mm reveal)`,
      });

      const doorStartX = -doorZoneWidth / 2 + gapMm;
      const doorCenterY = drawerAtTop
        ? baseMm + tMm + doorH / 2 + gapMm
        : baseMm + tMm + drawerZoneH + doorH / 2 + gapMm;
      const doorTopOrtho = hMm - (doorCenterY + doorH / 2);

      for (let dr = 0; dr < doors; dr++) {
        // For TV cabinet with 2 doors & 2 dividers, place doors on outer bays!
        let doorX = doorStartX + dr * (singleDoorW + gapMm) + singleDoorW / 2;
        let actualDoorW = singleDoorW;
        if (spec.furnitureType === 'tv_cabinet' && doors === 2 && dividers >= 2) {
          actualDoorW = bayClearWidthMm - gapMm * 2;
          doorX =
            dr === 0
              ? -internalWidthMm / 2 + bayClearWidthMm / 2
              : internalWidthMm / 2 - bayClearWidthMm / 2;
        }
        const hingeSide: 'left' | 'right' = dr % 2 === 0 ? 'left' : 'right';

        boxes3d.push({
          id: `door-${dr}`,
          name: `Door ${dr + 1}`,
          role: 'door',
          xMm: doorX,
          yMm: doorCenterY,
          zMm: frontFaceZ,
          wMm: actualDoorW,
          hMm: doorH,
          dMm: tMm,
          hingeSide,
          explodeVec: [0, 0, 1.1],
        });

        // Vertical handle near meeting stile
        const handleX =
          hingeSide === 'left'
            ? doorX + actualDoorW / 2 - Math.min(34, actualDoorW * 0.14)
            : doorX - actualDoorW / 2 + Math.min(34, actualDoorW * 0.14);
        const handleH = Math.min(220, Math.max(90, doorH * 0.15));
        boxes3d.push({
          id: `door-handle-${dr}`,
          name: `Door Handle ${dr + 1}`,
          role: 'handle',
          xMm: handleX,
          yMm: doorCenterY - doorH * 0.08,
          zMm: frontFaceZ + tMm / 2 + 12,
          wMm: 14,
          hMm: handleH,
          dMm: 22,
          hingeSide,
          explodeVec: [0, 0, 1.3],
        });

        const orthoDoorX = wMm / 2 + doorX - actualDoorW / 2;
        frontRects.push({
          xMm: orthoDoorX,
          yMm: doorTopOrtho,
          wMm: actualDoorW,
          hMm: doorH,
          kind: 'solid',
        });
        frontRects.push({
          xMm: wMm / 2 + handleX - 6,
          yMm: hMm - (doorCenterY - doorH * 0.08 + handleH / 2),
          wMm: 12,
          hMm: handleH,
          kind: 'handle',
        });
      }
    }

    // 10. Drawers
    if (drawers > 0) {
      const drawerZoneW = isOverlay ? wMm : internalWidthMm;
      const singleDrawerW = cleanFloat((drawerZoneW - (drawerCols + 1) * gapMm) / drawerCols, 1);
      const drawerBoxDepth = Math.max(180, structuralDepth - 60);

      pushComponent({
        id: 'comp-drawer-fronts',
        name: 'Drawer Fronts',
        category: 'front',
        lengthMm: singleDrawerW,
        widthMm: drawerBoxHeightMm,
        thicknessMm: tMm,
        quantity: drawers,
        materialPresetId: mainPresetId,
        grainLock: 'length',
        edgeBandingNote: 'All 4 edges',
        notes: `${drawerCols} col × ${drawerRows} row drawer grid`,
      });
      pushComponent({
        id: 'comp-drawer-subboxes',
        name: 'Drawer Box Sides & Sub-Fronts',
        category: 'internal',
        lengthMm: drawerBoxDepth,
        widthMm: Math.max(85, drawerBoxHeightMm - 32),
        thicknessMm: 12,
        quantity: drawers * 4,
        materialPresetId: backPresetId,
        grainLock: 'none',
        edgeBandingNote: 'Top edges',
        notes: `Sized for ${Math.min(550, Math.floor((drawerBoxDepth) / 50) * 50)} mm telescopic slides`,
      });

      let placed = 0;
      for (let r = 0; r < drawerRows; r++) {
        const yBottom = drawerAtTop
          ? hMm - tMm - (r + 1) * (drawerBoxHeightMm + gapMm)
          : baseMm + tMm + gapMm + (drawerRows - 1 - r) * (drawerBoxHeightMm + gapMm);
        const yCenter = yBottom + drawerBoxHeightMm / 2;

        for (let c = 0; c < drawerCols; c++) {
          if (placed >= drawers) break;
          placed += 1;
          const xCenter =
            -drawerZoneW / 2 + gapMm + c * (singleDrawerW + gapMm) + singleDrawerW / 2;
          const pullDist = Math.min(260, drawerBoxDepth * 0.55);

          boxes3d.push({
            id: `drawer-${placed}`,
            name: `Drawer ${placed}`,
            role: 'drawer',
            xMm: xCenter,
            yMm: yCenter,
            zMm: frontFaceZ,
            wMm: singleDrawerW,
            hMm: drawerBoxHeightMm,
            dMm: tMm,
            drawerPullZMm: pullDist,
            explodeVec: [0, 0, 1.2],
          });
          boxes3d.push({
            id: `drawer-handle-${placed}`,
            name: `Drawer Pull ${placed}`,
            role: 'handle',
            xMm: xCenter,
            yMm: yCenter + drawerBoxHeightMm * 0.14,
            zMm: frontFaceZ + tMm / 2 + 10,
            wMm: Math.min(115, singleDrawerW * 0.3),
            hMm: 12,
            dMm: 20,
            drawerPullZMm: pullDist,
            explodeVec: [0, 0, 1.4],
          });

          const orthoX = wMm / 2 + xCenter - singleDrawerW / 2;
          const orthoY = hMm - (yCenter + drawerBoxHeightMm / 2);
          frontRects.push({
            xMm: orthoX,
            yMm: orthoY,
            wMm: singleDrawerW,
            hMm: drawerBoxHeightMm,
            kind: 'solid',
          });
          const hW = Math.min(100, singleDrawerW * 0.28);
          frontRects.push({
            xMm: wMm / 2 + xCenter - hW / 2,
            yMm: orthoY + drawerBoxHeightMm * 0.2,
            wMm: hW,
            hMm: 10,
            kind: 'handle',
          });
        }
      }
    }

    // Orthographic Dimension Callouts matching the architectural wardrobe sheet style
    topDims.push(
      { id: 'top-w', orientation: 'horizontal', anchorMm: 0, startMm: 0, endMm: wMm, label: fmtDim(wMm, unit), side: 'top' },
      { id: 'top-d', orientation: 'vertical', anchorMm: 0, startMm: 0, endMm: dMm, label: fmtDim(dMm, unit), side: 'left' }
    );
    frontDims.push({
      id: 'front-h',
      orientation: 'vertical',
      anchorMm: 0,
      startMm: 0,
      endMm: hMm,
      label: fmtDim(hMm, unit),
      side: 'left',
    });
    if (baseMm > 0) {
      frontDims.push({
        id: 'front-base',
        orientation: 'vertical',
        anchorMm: 0,
        startMm: carcassHeightMm,
        endMm: hMm,
        label: fmtDim(baseMm, unit),
        side: 'left',
      });
    }
    sideDims.push({
      id: 'side-d',
      orientation: 'horizontal',
      anchorMm: 0,
      startMm: 0,
      endMm: dMm,
      label: fmtDim(dMm, unit),
      side: 'top',
    });
    if (drawers > 0 && drawerBoxHeightMm > 0) {
      sideDims.push({
        id: 'side-drawer',
        orientation: 'vertical',
        anchorMm: 0,
        startMm: carcassHeightMm - drawerZoneH + tMm,
        endMm: carcassHeightMm - tMm,
        label: fmtDim(drawerBoxHeightMm, unit),
        side: 'right',
      });
    }
    if (baseMm > 0) {
      sideDims.push({
        id: 'side-base',
        orientation: 'vertical',
        anchorMm: 0,
        startMm: carcassHeightMm,
        endMm: hMm,
        label: fmtDim(baseMm, unit),
        side: 'right',
      });
    }
  }

  // Build CutPart[] from components in the user's selected unit
  const cutParts: CutPart[] = components.map((comp) => ({
    id: comp.id,
    name: comp.name,
    length: cleanFloat(fromMm(comp.lengthMm, unit), unit === 'mm' ? 0 : 2),
    width: cleanFloat(fromMm(comp.widthMm, unit), unit === 'mm' ? 0 : 2),
    thickness: cleanFloat(fromMm(comp.thicknessMm, unit), unit === 'mm' ? 0 : 2),
    unit,
    quantity: comp.quantity,
    materialPresetId: comp.materialPresetId,
    grainLock: comp.grainLock,
    notes: comp.notes,
  }));

  const materialSummary = summarizeCutList(cutParts, options.presets, spec.wastagePercent);

  const edgeBanding = calculateEdgeBanding(edgeBandingPartsFromCutList(cutParts), {
    overhangPerEdgeMm: 30,
    wastagePercent: Math.max(0, Math.min(25, spec.wastagePercent)),
    rollLengthMeters: 50,
    tapeWidthMm: Math.max(19, Math.round(tMm + 4)),
    tapeThicknessMm: 0.8,
    pricePerRollLkr: options.edgeBandPricePerRollLkr ?? null,
  });

  const hardware = calculateHardwareEstimate({
    unit: 'mm',
    cabinetWidth: wMm,
    cabinetHeight: hMm,
    cabinetDepth: dMm,
    doorCount: doors,
    doorHeight: doorHeightForHwMm || Math.max(300, internalClearHeightMm),
    drawerCount: drawers,
    adjustableShelfCount: shelves,
    shelfSpanWidth: shelfSpanForHwMm,
    carcassModulesCount: Math.max(1, dividers + 1),
    prices: options.hardwarePrices,
  });

  // Total Cost Breakdown (LKR)
  let pricedSectionsCount = 0;
  let totalCostLkr = 0;

  if (materialSummary.totalEstimatedCostLkr !== null) {
    pricedSectionsCount += 1;
    totalCostLkr += materialSummary.totalEstimatedCostLkr;
  }
  if (edgeBanding.estimatedCostLkr !== null && edgeBanding.rollsNeeded > 0) {
    pricedSectionsCount += 1;
    totalCostLkr += edgeBanding.estimatedCostLkr;
  }
  if (hardware.totalHardwareCostLkr !== null) {
    pricedSectionsCount += 1;
    totalCostLkr += hardware.totalHardwareCostLkr;
  }

  return {
    valid: true,
    spec,
    dimensionsMm: {
      widthMm: wMm,
      heightMm: hMm,
      depthMm: dMm,
      boardThicknessMm: tMm,
      baseHeightMm: baseMm,
      carcassHeightMm,
      carcassDepthMm,
      internalWidthMm,
      internalClearHeightMm,
      drawerBoxHeightMm,
    },
    components,
    cutParts,
    materialSummary,
    edgeBanding,
    hardware,
    hangingRodCount,
    costBreakdown: {
      materialsCostLkr: materialSummary.totalEstimatedCostLkr,
      edgeBandingCostLkr: edgeBanding.estimatedCostLkr,
      hardwareCostLkr: hardware.totalHardwareCostLkr,
      totalEstimatedCostLkr: pricedSectionsCount > 0 ? cleanFloat(totalCostLkr, 2) : null,
      pricedSectionsCount,
    },
    orthographic: {
      widthMm: wMm,
      heightMm: hMm,
      depthMm: dMm,
      front: { rects: frontRects, circles: frontCircles, dimensions: frontDims },
      side: { rects: sideRects, circles: sideCircles, dimensions: sideDims },
      top: { rects: topRects, circles: topCircles, dimensions: topDims },
    },
    boxes3d,
  };
}

export function studioPlanToCostLineItems(
  plan: StudioPlanResult,
  presets: MaterialPreset[],
  edgeBandPricePerRollLkr: number | null
): CostLineItem[] {
  const items: CostLineItem[] = [];
  const presetMap = new Map(presets.map((p) => [p.id, p]));

  plan.materialSummary.groups.forEach((group, idx) => {
    const preset = presetMap.get(group.materialPresetId);
    const price = preset?.unitPriceLkr ?? 0;
    const qty = Math.max(1, group.estimatedRequiredUnits);
    items.push({
      id: `studio-mat-${idx + 1}-${Date.now()}`,
      label: group.materialName,
      materialPresetId: group.materialPresetId,
      quantity: qty,
      unitLabel: group.unitType === 'sheet' ? 'sheets' : 'lengths',
      unitPriceLkr: price,
      lineTotalLkr: cleanFloat(qty * price, 2),
    });
  });

  if (plan.edgeBanding.valid && plan.edgeBanding.rollsNeeded > 0) {
    items.push(
      ...edgeBandingToCostLineItem(plan.edgeBanding, {
        overhangPerEdgeMm: 30,
        wastagePercent: plan.spec.wastagePercent,
        rollLengthMeters: 50,
        tapeWidthMm: Math.max(19, Math.round(plan.dimensionsMm.boardThicknessMm + 4)),
        tapeThicknessMm: 0.8,
        pricePerRollLkr: edgeBandPricePerRollLkr,
      })
    );
  }

  if (plan.hardware.valid) {
    items.push(...hardwareToCostLineItems(plan.hardware.rows));
  }

  return items;
}
