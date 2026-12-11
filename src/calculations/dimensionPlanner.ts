import type {
  CutPart,
  FurnitureType,
  GrainLock,
  LengthUnit,
  MaterialCategory,
  MaterialPreset,
} from '../types/karumate.ts';
import { cleanFloat, fromMm } from './units.ts';

export interface FurniturePlanSpec {
  furnitureType: FurnitureType;
  title: string;
  widthMm: number;
  heightMm: number;
  depthMm: number;
  boardThicknessMm: number;
  backThicknessMm: number;
  plinthHeightMm: number;
  doorsCount: number;
  shelvesCount: number;
  dividersCount: number;
  drawersCount: number;
  drawerSectionHeightMm: number;
  legSizeMm: number;
  apronHeightMm: number;
  overhangMm: number;
  doorGapMm: number;
  headboardHeightMm: number;
  footboardHeightMm: number;
}

export interface DiagramRect {
  xMm: number;
  yMm: number;
  wMm: number;
  hMm: number;
  fill: string;
  stroke: string;
  dashed?: boolean;
  label?: string;
}

export interface DiagramLine {
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
  stroke: string;
  dashed?: boolean;
}

export interface DiagramDimension {
  x1Mm: number;
  y1Mm: number;
  x2Mm: number;
  y2Mm: number;
  valueMm: number;
  side: 'top' | 'bottom' | 'left' | 'right';
  offsetMm: number;
  prefix?: string;
}

export interface DiagramView {
  id: string;
  title: string;
  widthMm: number;
  heightMm: number;
  rects: DiagramRect[];
  lines: DiagramLine[];
  dimensions: DiagramDimension[];
}

export interface PlannedComponentPart {
  id: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  quantity: number;
  materialCategory: MaterialCategory;
  grainLock: GrainLock;
  notes: string;
}

export interface FurniturePlanSummary {
  overallWidthMm: number;
  overallHeightMm: number;
  overallDepthMm: number;
  internalWidthMm: number;
  internalHeightMm: number;
  bayWidthMm: number | null;
  shelfClearGapMm: number | null;
  doorLeafWidthMm: number | null;
  doorLeafHeightMm: number | null;
  underClearanceMm: number | null;
}

export interface FurniturePlanResult {
  valid: boolean;
  errors: string[];
  summary: FurniturePlanSummary;
  views: DiagramView[];
  parts: PlannedComponentPart[];
}

export function getDefaultPlanSpec(type: FurnitureType): FurniturePlanSpec {
  switch (type) {
    case 'wardrobe':
      return {
        furnitureType: 'wardrobe',
        title: '2-Door Wardrobe',
        widthMm: 1200,
        heightMm: 2100,
        depthMm: 580,
        boardThicknessMm: 18,
        backThicknessMm: 6,
        plinthHeightMm: 100,
        doorsCount: 2,
        shelvesCount: 4,
        dividersCount: 1,
        drawersCount: 0,
        drawerSectionHeightMm: 360,
        legSizeMm: 65,
        apronHeightMm: 90,
        overhangMm: 25,
        doorGapMm: 3,
        headboardHeightMm: 1050,
        footboardHeightMm: 450,
      };
    case 'cupboard':
      return {
        furnitureType: 'cupboard',
        title: 'Base Cupboard',
        widthMm: 900,
        heightMm: 850,
        depthMm: 550,
        boardThicknessMm: 18,
        backThicknessMm: 6,
        plinthHeightMm: 100,
        doorsCount: 2,
        shelvesCount: 1,
        dividersCount: 0,
        drawersCount: 1,
        drawerSectionHeightMm: 160,
        legSizeMm: 65,
        apronHeightMm: 90,
        overhangMm: 25,
        doorGapMm: 3,
        headboardHeightMm: 1050,
        footboardHeightMm: 450,
      };
    case 'table':
      return {
        furnitureType: 'table',
        title: 'Dining / Work Table',
        widthMm: 1500,
        heightMm: 750,
        depthMm: 850,
        boardThicknessMm: 25,
        backThicknessMm: 0,
        plinthHeightMm: 0,
        doorsCount: 0,
        shelvesCount: 0,
        dividersCount: 0,
        drawersCount: 0,
        drawerSectionHeightMm: 0,
        legSizeMm: 65,
        apronHeightMm: 90,
        overhangMm: 30,
        doorGapMm: 3,
        headboardHeightMm: 1050,
        footboardHeightMm: 450,
      };
    case 'bed':
      return {
        furnitureType: 'bed',
        title: 'Queen Bed Frame',
        widthMm: 1600,
        heightMm: 400,
        depthMm: 2050,
        boardThicknessMm: 25,
        backThicknessMm: 0,
        plinthHeightMm: 0,
        doorsCount: 0,
        shelvesCount: 8,
        dividersCount: 1,
        drawersCount: 0,
        drawerSectionHeightMm: 0,
        legSizeMm: 75,
        apronHeightMm: 180,
        overhangMm: 0,
        doorGapMm: 3,
        headboardHeightMm: 1050,
        footboardHeightMm: 450,
      };
    case 'door':
      return {
        furnitureType: 'door',
        title: 'Timber Door & Frame',
        widthMm: 900,
        heightMm: 2100,
        depthMm: 110,
        boardThicknessMm: 45,
        backThicknessMm: 0,
        plinthHeightMm: 0,
        doorsCount: 1,
        shelvesCount: 3,
        dividersCount: 0,
        drawersCount: 0,
        drawerSectionHeightMm: 0,
        legSizeMm: 45,
        apronHeightMm: 35,
        overhangMm: 0,
        doorGapMm: 3,
        headboardHeightMm: 1050,
        footboardHeightMm: 450,
      };
    case 'custom':
    default:
      return {
        furnitureType: 'custom',
        title: 'Open Bookshelf Unit',
        widthMm: 1000,
        heightMm: 1800,
        depthMm: 340,
        boardThicknessMm: 18,
        backThicknessMm: 6,
        plinthHeightMm: 80,
        doorsCount: 0,
        shelvesCount: 4,
        dividersCount: 1,
        drawersCount: 0,
        drawerSectionHeightMm: 0,
        legSizeMm: 65,
        apronHeightMm: 90,
        overhangMm: 25,
        doorGapMm: 3,
        headboardHeightMm: 1050,
        footboardHeightMm: 450,
      };
  }
}

const WOOD_PANEL_FILL = '#EFE5D8';
const WOOD_EDGE_FILL = '#D6C0A6';
const WOOD_TIMBER_FILL = '#DFC8AC';
const DOOR_OVERLAY_FILL = '#F7F1E8';
const DARK_STROKE = '#231F1D';
const MUTED_STROKE = '#7C6C5E';

export function buildFurniturePlan(spec: FurniturePlanSpec): FurniturePlanResult {
  const errors: string[] = [];
  const W = cleanFloat(spec.widthMm);
  const H = cleanFloat(spec.heightMm);
  const D = cleanFloat(spec.depthMm);
  const T = cleanFloat(spec.boardThicknessMm);

  if (!(W > 0) || !(H > 0) || !(D > 0) || !(T > 0)) {
    errors.push('Overall dimensions and material thickness must be greater than 0.');
  }

  if (spec.furnitureType === 'wardrobe' || spec.furnitureType === 'cupboard' || spec.furnitureType === 'custom') {
    if (2 * T >= W) {
      errors.push('Overall width must be greater than twice the board thickness.');
    }
    if (spec.plinthHeightMm < 0 || spec.plinthHeightMm + 2 * T >= H) {
      errors.push('Overall height must exceed plinth plus top and bottom panel thicknesses.');
    }
    if (spec.dividersCount > 0) {
      const bayCheck = (W - (2 + spec.dividersCount) * T) / (spec.dividersCount + 1);
      if (bayCheck <= 40) {
        errors.push('Too many vertical dividers for the selected width.');
      }
    }
  }

  if (spec.furnitureType === 'table') {
    if (2 * spec.overhangMm + 2 * spec.legSizeMm >= W || 2 * spec.overhangMm + 2 * spec.legSizeMm >= D) {
      errors.push('Tabletop dimensions must exceed leg sizes plus overhangs.');
    }
    if (T + spec.apronHeightMm >= H) {
      errors.push('Table height must exceed tabletop thickness plus apron height.');
    }
  }

  if (spec.furnitureType === 'bed') {
    if (2 * spec.legSizeMm >= W || 2 * spec.legSizeMm >= D) {
      errors.push('Bed width and length must exceed post thickness.');
    }
    if (spec.apronHeightMm >= H) {
      errors.push('Bed rail height must be smaller than overall mattress support height.');
    }
  }

  if (spec.furnitureType === 'door') {
    if (2 * T + 2 * spec.doorGapMm >= W || T + 2 * spec.doorGapMm >= H) {
      errors.push('Door frame opening must exceed frame jamb thickness and clearances.');
    }
  }

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      summary: {
        overallWidthMm: W,
        overallHeightMm: H,
        overallDepthMm: D,
        internalWidthMm: 0,
        internalHeightMm: 0,
        bayWidthMm: null,
        shelfClearGapMm: null,
        doorLeafWidthMm: null,
        doorLeafHeightMm: null,
        underClearanceMm: null,
      },
      views: [],
      parts: [],
    };
  }

  if (spec.furnitureType === 'table') {
    return buildTablePlan(spec);
  }
  if (spec.furnitureType === 'bed') {
    return buildBedPlan(spec);
  }
  if (spec.furnitureType === 'door') {
    return buildDoorPlan(spec);
  }
  return buildCarcassPlan(spec);
}

function buildCarcassPlan(spec: FurniturePlanSpec): FurniturePlanResult {
  const W = cleanFloat(spec.widthMm);
  const H = cleanFloat(spec.heightMm);
  const D = cleanFloat(spec.depthMm);
  const T = cleanFloat(spec.boardThicknessMm);
  const plinth = Math.max(0, cleanFloat(spec.plinthHeightMm));
  const backT = Math.max(0, cleanFloat(spec.backThicknessMm));
  const dividers = Math.max(0, Math.round(spec.dividersCount));
  const shelves = Math.max(0, Math.round(spec.shelvesCount));
  const doors = Math.max(0, Math.round(spec.doorsCount));
  const drawers = Math.max(0, Math.round(spec.drawersCount));
  const drawerZone = drawers > 0 ? Math.min(cleanFloat(spec.drawerSectionHeightMm), H - plinth - 2 * T - 120) : 0;
  const gap = Math.max(0, cleanFloat(spec.doorGapMm));

  const internalWidthMm = cleanFloat(W - 2 * T);
  const internalHeightMm = cleanFloat(H - plinth - 2 * T);
  const carcassDepthMm = cleanFloat(Math.max(50, D - (doors > 0 ? T : 0)));
  const bayCount = dividers + 1;
  const bayWidthMm = cleanFloat((internalWidthMm - dividers * T) / bayCount);

  const shelfZoneHeightMm = Math.max(0, internalHeightMm - drawerZone);
  const shelfClearGapMm =
    shelves > 0 ? cleanFloat((shelfZoneHeightMm - shelves * T) / (shelves + 1)) : cleanFloat(shelfZoneHeightMm);

  const doorAreaHeightMm = cleanFloat(H - plinth - drawerZone);
  const doorLeafWidthMm =
    doors > 0 ? cleanFloat((W - (doors + 1) * gap) / doors) : null;
  const doorLeafHeightMm =
    doors > 0 ? cleanFloat(doorAreaHeightMm - 2 * gap) : null;

  // Build Front Elevation View
  const frontRects: DiagramRect[] = [
    // Plinth recessed base
    ...(plinth > 0
      ? [
          {
            xMm: T,
            yMm: H - plinth,
            wMm: internalWidthMm,
            hMm: plinth,
            fill: WOOD_EDGE_FILL,
            stroke: DARK_STROKE,
          },
        ]
      : []),
    // Left and right side panels
    { xMm: 0, yMm: 0, wMm: T, hMm: H, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
    { xMm: W - T, yMm: 0, wMm: T, hMm: H, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
    // Top panel
    { xMm: T, yMm: 0, wMm: internalWidthMm, hMm: T, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
    // Bottom panel above plinth
    {
      xMm: T,
      yMm: H - plinth - T,
      wMm: internalWidthMm,
      hMm: T,
      fill: WOOD_EDGE_FILL,
      stroke: DARK_STROKE,
    },
  ];

  // Vertical dividers
  for (let d = 1; d <= dividers; d += 1) {
    const divX = T + d * bayWidthMm + (d - 1) * T;
    frontRects.push({
      xMm: divX,
      yMm: T,
      wMm: T,
      hMm: internalHeightMm,
      fill: WOOD_EDGE_FILL,
      stroke: DARK_STROKE,
    });
  }

  // Shelves across bays (placed inside shelf zone above drawer zone for wardrobe, or below top drawer for cupboard)
  const drawerAtTop = spec.furnitureType === 'cupboard' && drawers > 0;
  const shelfZoneTopY = drawerAtTop ? T + drawerZone : T;
  for (let s = 1; s <= shelves; s += 1) {
    const shelfY = shelfZoneTopY + s * shelfClearGapMm + (s - 1) * T;
    for (let b = 0; b < bayCount; b += 1) {
      const bayX = T + b * (bayWidthMm + T);
      frontRects.push({
        xMm: bayX,
        yMm: shelfY,
        wMm: bayWidthMm,
        hMm: T,
        fill: WOOD_PANEL_FILL,
        stroke: DARK_STROKE,
      });
    }
  }

  // Drawer section
  const frontLines: DiagramLine[] = [];
  if (drawers > 0 && drawerZone > 0) {
    const drawerStartY = drawerAtTop ? T : H - plinth - T - drawerZone;
    const eachDrawerH = drawerZone / drawers;
    for (let dr = 0; dr < drawers; dr += 1) {
      const dy = drawerStartY + dr * eachDrawerH;
      frontRects.push({
        xMm: T + gap,
        yMm: dy + gap,
        wMm: internalWidthMm - 2 * gap,
        hMm: Math.max(20, eachDrawerH - 2 * gap),
        fill: DOOR_OVERLAY_FILL,
        stroke: DARK_STROKE,
      });
      // Pull handle indicator
      const midX = W / 2;
      const midY = dy + eachDrawerH / 2;
      frontLines.push({
        x1Mm: midX - Math.min(50, internalWidthMm * 0.12),
        y1Mm: midY,
        x2Mm: midX + Math.min(50, internalWidthMm * 0.12),
        y2Mm: midY,
        stroke: DARK_STROKE,
      });
    }
  }

  // Optional door outlines (dashed overlay so internal shelves remain clearly visible)
  if (doors > 0 && doorLeafWidthMm !== null && doorLeafHeightMm !== null) {
    const doorStartY = drawerAtTop ? T + drawerZone + gap : gap;
    const doorSpanH = drawerAtTop ? H - plinth - T - drawerZone - 2 * gap : doorLeafHeightMm;
    for (let i = 0; i < doors; i += 1) {
      const dx = gap + i * (doorLeafWidthMm + gap);
      frontRects.push({
        xMm: dx,
        yMm: doorStartY,
        wMm: doorLeafWidthMm,
        hMm: Math.max(40, doorSpanH),
        fill: 'none',
        stroke: MUTED_STROKE,
        dashed: true,
      });
    }
  }

  const frontDimensions: DiagramDimension[] = [
    { x1Mm: 0, y1Mm: 0, x2Mm: W, y2Mm: 0, valueMm: W, side: 'top', offsetMm: 140, prefix: 'W' },
    { x1Mm: 0, y1Mm: 0, x2Mm: 0, y2Mm: H, valueMm: H, side: 'left', offsetMm: 150, prefix: 'H' },
    {
      x1Mm: T,
      y1Mm: 0,
      x2Mm: T + bayWidthMm,
      y2Mm: 0,
      valueMm: bayWidthMm,
      side: 'top',
      offsetMm: 70,
      prefix: dividers > 0 ? 'Bay' : 'Int',
    },
  ];

  if (plinth > 0) {
    frontDimensions.push({
      x1Mm: W,
      y1Mm: H - plinth,
      x2Mm: W,
      y2Mm: H,
      valueMm: plinth,
      side: 'right',
      offsetMm: 95,
      prefix: 'Base',
    });
  }
  if (shelves > 0) {
    frontDimensions.push({
      x1Mm: W,
      y1Mm: shelfZoneTopY,
      x2Mm: W,
      y2Mm: shelfZoneTopY + shelfClearGapMm,
      valueMm: shelfClearGapMm,
      side: 'right',
      offsetMm: 165,
      prefix: 'Gap',
    });
  }

  // Side Elevation View (showing depth D, back panel, door overlay, plinth setback)
  const sideRects: DiagramRect[] = [
    {
      xMm: 0,
      yMm: 0,
      wMm: carcassDepthMm,
      hMm: H,
      fill: WOOD_PANEL_FILL,
      stroke: DARK_STROKE,
    },
    ...(backT > 0
      ? [
          {
            xMm: 0,
            yMm: T,
            wMm: backT,
            hMm: internalHeightMm,
            fill: WOOD_EDGE_FILL,
            stroke: DARK_STROKE,
          },
        ]
      : []),
    ...(doors > 0
      ? [
          {
            xMm: carcassDepthMm,
            yMm: drawerAtTop ? T + drawerZone : 0,
            wMm: T,
            hMm: drawerAtTop ? H - plinth - T - drawerZone : H - plinth,
            fill: DOOR_OVERLAY_FILL,
            stroke: DARK_STROKE,
          },
        ]
      : []),
  ];

  const sideView: DiagramView = {
    id: 'side',
    title: 'Side Elevation (Depth)',
    widthMm: D,
    heightMm: H,
    rects: sideRects,
    lines: [],
    dimensions: [
      { x1Mm: 0, y1Mm: 0, x2Mm: D, y2Mm: 0, valueMm: D, side: 'top', offsetMm: 120, prefix: 'D' },
      { x1Mm: D, y1Mm: 0, x2Mm: D, y2Mm: H, valueMm: H, side: 'right', offsetMm: 130, prefix: 'H' },
    ],
  };

  // Component cut parts
  const parts: PlannedComponentPart[] = [
    {
      id: 'plan-sides',
      name: 'Side Panel',
      lengthMm: H,
      widthMm: carcassDepthMm,
      thicknessMm: T,
      quantity: 2,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: 'Full-height side gable',
    },
    {
      id: 'plan-top-btm',
      name: 'Top & Bottom Panel',
      lengthMm: internalWidthMm,
      widthMm: carcassDepthMm,
      thicknessMm: T,
      quantity: 2,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: 'Fits between side panels',
    },
  ];

  if (plinth > 0) {
    parts.push({
      id: 'plan-plinth',
      name: 'Plinth Base Rail',
      lengthMm: internalWidthMm,
      widthMm: plinth,
      thicknessMm: T,
      quantity: 2,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: 'Front & rear plinth support',
    });
  }

  if (dividers > 0) {
    parts.push({
      id: 'plan-dividers',
      name: 'Vertical Divider',
      lengthMm: internalHeightMm,
      widthMm: cleanFloat(Math.max(40, carcassDepthMm - backT)),
      thicknessMm: T,
      quantity: dividers,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: 'Internal bay partition',
    });
  }

  if (shelves > 0) {
    parts.push({
      id: 'plan-shelves',
      name: 'Internal Shelf',
      lengthMm: bayWidthMm,
      widthMm: cleanFloat(Math.max(40, carcassDepthMm - 35)),
      thicknessMm: T,
      quantity: shelves * bayCount,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: `Clear vertical spacing ~${Math.round(shelfClearGapMm)} mm`,
    });
  }

  if (drawers > 0 && drawerZone > 0) {
    const eachDrawerH = cleanFloat(drawerZone / drawers - 2 * gap);
    parts.push({
      id: 'plan-drawers',
      name: 'Drawer Front',
      lengthMm: cleanFloat(internalWidthMm - 2 * gap),
      widthMm: Math.max(40, eachDrawerH),
      thicknessMm: T,
      quantity: drawers,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: 'Verify slide clearance before cutting drawer box',
    });
  }

  if (doors > 0 && doorLeafWidthMm !== null && doorLeafHeightMm !== null) {
    parts.push({
      id: 'plan-doors',
      name: 'Door Leaf',
      lengthMm: drawerAtTop
        ? cleanFloat(H - plinth - T - drawerZone - 2 * gap)
        : doorLeafHeightMm,
      widthMm: doorLeafWidthMm,
      thicknessMm: T,
      quantity: doors,
      materialCategory: 'plywood',
      grainLock: 'length',
      notes: `${gap} mm edge/centre hinge gap applied`,
    });
  }

  if (backT > 0) {
    parts.push({
      id: 'plan-back',
      name: 'Back Panel',
      lengthMm: cleanFloat(H - plinth),
      widthMm: W,
      thicknessMm: backT,
      quantity: 1,
      materialCategory: 'plywood',
      grainLock: 'none',
      notes: `${backT} mm backing sheet`,
    });
  }

  return {
    valid: true,
    errors: [],
    summary: {
      overallWidthMm: W,
      overallHeightMm: H,
      overallDepthMm: D,
      internalWidthMm,
      internalHeightMm,
      bayWidthMm,
      shelfClearGapMm: shelves > 0 ? shelfClearGapMm : null,
      doorLeafWidthMm,
      doorLeafHeightMm,
      underClearanceMm: plinth > 0 ? plinth : null,
    },
    views: [
      {
        id: 'front',
        title: 'Front Elevation',
        widthMm: W,
        heightMm: H,
        rects: frontRects,
        lines: frontLines,
        dimensions: frontDimensions,
      },
      sideView,
    ],
    parts,
  };
}

function buildTablePlan(spec: FurniturePlanSpec): FurniturePlanResult {
  const L = cleanFloat(spec.widthMm);
  const H = cleanFloat(spec.heightMm);
  const W = cleanFloat(spec.depthMm);
  const topT = cleanFloat(spec.boardThicknessMm);
  const leg = cleanFloat(spec.legSizeMm);
  const apron = cleanFloat(spec.apronHeightMm);
  const overhang = Math.max(0, cleanFloat(spec.overhangMm));

  const legHeightMm = cleanFloat(H - topT);
  const underClearanceMm = cleanFloat(H - topT - apron);
  const frameSpanX = cleanFloat(L - 2 * overhang);
  const frameSpanY = cleanFloat(W - 2 * overhang);
  const longApronLen = cleanFloat(frameSpanX - 2 * leg);
  const shortApronLen = cleanFloat(frameSpanY - 2 * leg);

  const frontView: DiagramView = {
    id: 'front',
    title: 'Front Elevation',
    widthMm: L,
    heightMm: H,
    rects: [
      { xMm: 0, yMm: 0, wMm: L, hMm: topT, fill: WOOD_TIMBER_FILL, stroke: DARK_STROKE },
      { xMm: overhang, yMm: topT, wMm: leg, hMm: legHeightMm, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
      { xMm: L - overhang - leg, yMm: topT, wMm: leg, hMm: legHeightMm, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
      {
        xMm: overhang + leg,
        yMm: topT,
        wMm: longApronLen,
        hMm: apron,
        fill: WOOD_PANEL_FILL,
        stroke: DARK_STROKE,
      },
    ],
    lines: [],
    dimensions: [
      { x1Mm: 0, y1Mm: 0, x2Mm: L, y2Mm: 0, valueMm: L, side: 'top', offsetMm: 110, prefix: 'L' },
      { x1Mm: 0, y1Mm: 0, x2Mm: 0, y2Mm: H, valueMm: H, side: 'left', offsetMm: 120, prefix: 'H' },
      {
        x1Mm: L,
        y1Mm: topT + apron,
        x2Mm: L,
        y2Mm: H,
        valueMm: underClearanceMm,
        side: 'right',
        offsetMm: 120,
        prefix: 'Knee',
      },
    ],
  };

  const planView: DiagramView = {
    id: 'plan',
    title: 'Top Plan (Frame Dashed)',
    widthMm: L,
    heightMm: W,
    rects: [
      { xMm: 0, yMm: 0, wMm: L, hMm: W, fill: WOOD_PANEL_FILL, stroke: DARK_STROKE },
      {
        xMm: overhang,
        yMm: overhang,
        wMm: frameSpanX,
        hMm: frameSpanY,
        fill: 'none',
        stroke: MUTED_STROKE,
        dashed: true,
      },
      { xMm: overhang, yMm: overhang, wMm: leg, hMm: leg, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE, dashed: true },
      { xMm: L - overhang - leg, yMm: overhang, wMm: leg, hMm: leg, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE, dashed: true },
      { xMm: overhang, yMm: W - overhang - leg, wMm: leg, hMm: leg, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE, dashed: true },
      {
        xMm: L - overhang - leg,
        yMm: W - overhang - leg,
        wMm: leg,
        hMm: leg,
        fill: WOOD_EDGE_FILL,
        stroke: DARK_STROKE,
        dashed: true,
      },
    ],
    lines: [],
    dimensions: [
      { x1Mm: 0, y1Mm: 0, x2Mm: L, y2Mm: 0, valueMm: L, side: 'top', offsetMm: 100, prefix: 'L' },
      { x1Mm: W === 0 ? 0 : L, y1Mm: 0, x2Mm: L, y2Mm: W, valueMm: W, side: 'right', offsetMm: 110, prefix: 'W' },
    ],
  };

  const parts: PlannedComponentPart[] = [
    {
      id: 'table-top',
      name: 'Tabletop Panel',
      lengthMm: L,
      widthMm: W,
      thicknessMm: topT,
      quantity: 1,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: `${overhang} mm edge overhang`,
    },
    {
      id: 'table-legs',
      name: 'Table Leg Post',
      lengthMm: legHeightMm,
      widthMm: leg,
      thicknessMm: leg,
      quantity: 4,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: `${leg} × ${leg} mm solid leg`,
    },
    {
      id: 'table-apron-long',
      name: 'Long Apron Rail',
      lengthMm: longApronLen,
      widthMm: apron,
      thicknessMm: 22,
      quantity: 2,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Between legs along length',
    },
    {
      id: 'table-apron-short',
      name: 'Short Apron Rail',
      lengthMm: shortApronLen,
      widthMm: apron,
      thicknessMm: 22,
      quantity: 2,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Between legs along width',
    },
  ];

  return {
    valid: true,
    errors: [],
    summary: {
      overallWidthMm: L,
      overallHeightMm: H,
      overallDepthMm: W,
      internalWidthMm: longApronLen,
      internalHeightMm: underClearanceMm,
      bayWidthMm: null,
      shelfClearGapMm: null,
      doorLeafWidthMm: null,
      doorLeafHeightMm: null,
      underClearanceMm,
    },
    views: [frontView, planView],
    parts,
  };
}

function buildBedPlan(spec: FurniturePlanSpec): FurniturePlanResult {
  const W = cleanFloat(spec.widthMm);
  const railTopH = cleanFloat(spec.heightMm);
  const L = cleanFloat(spec.depthMm);
  const t = cleanFloat(spec.boardThicknessMm);
  const post = cleanFloat(spec.legSizeMm);
  const railH = cleanFloat(spec.apronHeightMm);
  const headH = Math.max(railTopH, cleanFloat(spec.headboardHeightMm));
  const footH = Math.max(railTopH, cleanFloat(spec.footboardHeightMm));
  const slats = Math.max(1, Math.round(spec.shelvesCount));

  const innerW = cleanFloat(W - 2 * post);
  const sideRailLen = cleanFloat(L - 2 * post);
  const underClearanceMm = cleanFloat(railTopH - railH);

  const headView: DiagramView = {
    id: 'front',
    title: 'Headboard & Width Elevation',
    widthMm: W,
    heightMm: headH,
    rects: [
      { xMm: 0, yMm: 0, wMm: post, hMm: headH, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
      { xMm: W - post, yMm: 0, wMm: post, hMm: headH, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
      {
        xMm: post,
        yMm: 40,
        wMm: innerW,
        hMm: Math.max(120, headH - underClearanceMm - 40),
        fill: WOOD_PANEL_FILL,
        stroke: DARK_STROKE,
      },
      {
        xMm: post,
        yMm: headH - railTopH,
        wMm: innerW,
        hMm: railH,
        fill: DOOR_OVERLAY_FILL,
        stroke: DARK_STROKE,
        dashed: true,
      },
    ],
    lines: [],
    dimensions: [
      { x1Mm: 0, y1Mm: 0, x2Mm: W, y2Mm: 0, valueMm: W, side: 'top', offsetMm: 110, prefix: 'W' },
      { x1Mm: 0, y1Mm: 0, x2Mm: 0, y2Mm: headH, valueMm: headH, side: 'left', offsetMm: 130, prefix: 'Head' },
      {
        x1Mm: W,
        y1Mm: headH - underClearanceMm,
        x2Mm: W,
        y2Mm: headH,
        valueMm: underClearanceMm,
        side: 'right',
        offsetMm: 120,
        prefix: 'Clear',
      },
    ],
  };

  const sideView: DiagramView = {
    id: 'side',
    title: 'Side Elevation (Length)',
    widthMm: L,
    heightMm: headH,
    rects: [
      { xMm: 0, yMm: 0, wMm: post, hMm: headH, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
      { xMm: L - post, yMm: headH - footH, wMm: post, hMm: footH, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
      {
        xMm: post,
        yMm: headH - railTopH,
        wMm: sideRailLen,
        hMm: railH,
        fill: WOOD_TIMBER_FILL,
        stroke: DARK_STROKE,
      },
    ],
    lines: [],
    dimensions: [
      { x1Mm: 0, y1Mm: 0, x2Mm: L, y2Mm: 0, valueMm: L, side: 'top', offsetMm: 110, prefix: 'L' },
      {
        x1Mm: L,
        y1Mm: headH - footH,
        x2Mm: L,
        y2Mm: headH,
        valueMm: footH,
        side: 'right',
        offsetMm: 120,
        prefix: 'Foot',
      },
    ],
  };

  const parts: PlannedComponentPart[] = [
    {
      id: 'bed-head-posts',
      name: 'Headboard Post',
      lengthMm: headH,
      widthMm: post,
      thicknessMm: post,
      quantity: 2,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Solid corner post',
    },
    {
      id: 'bed-foot-posts',
      name: 'Footboard Post',
      lengthMm: footH,
      widthMm: post,
      thicknessMm: post,
      quantity: 2,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Solid corner post',
    },
    {
      id: 'bed-head-panel',
      name: 'Headboard Panel / Rail',
      lengthMm: innerW,
      widthMm: cleanFloat(Math.max(150, headH - underClearanceMm - 40)),
      thicknessMm: t,
      quantity: 1,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Fits between headboard posts',
    },
    {
      id: 'bed-side-rails',
      name: 'Side Bed Rail',
      lengthMm: sideRailLen,
      widthMm: railH,
      thicknessMm: t,
      quantity: 2,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Left & right mattress side rails',
    },
    {
      id: 'bed-slats',
      name: 'Mattress Support Slat',
      lengthMm: cleanFloat(W - 2 * t),
      widthMm: 95,
      thicknessMm: 22,
      quantity: slats,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Spaced evenly along side rails',
    },
  ];

  return {
    valid: true,
    errors: [],
    summary: {
      overallWidthMm: W,
      overallHeightMm: headH,
      overallDepthMm: L,
      internalWidthMm: innerW,
      internalHeightMm: railTopH,
      bayWidthMm: null,
      shelfClearGapMm: null,
      doorLeafWidthMm: null,
      doorLeafHeightMm: null,
      underClearanceMm,
    },
    views: [headView, sideView],
    parts,
  };
}

function buildDoorPlan(spec: FurniturePlanSpec): FurniturePlanResult {
  const W = cleanFloat(spec.widthMm);
  const H = cleanFloat(spec.heightMm);
  const D = cleanFloat(spec.depthMm);
  const frameT = cleanFloat(spec.boardThicknessMm);
  const leafT = cleanFloat(spec.apronHeightMm > 10 ? spec.apronHeightMm : 35);
  const gap = Math.max(1, cleanFloat(spec.doorGapMm));
  const panels = Math.max(1, Math.round(spec.shelvesCount));

  const openingW = cleanFloat(W - 2 * frameT);
  const openingH = cleanFloat(H - frameT);
  const leafW = cleanFloat(openingW - 2 * gap);
  const leafH = cleanFloat(openingH - 2 * gap);

  const rects: DiagramRect[] = [
    // Left jamb, right jamb, top head
    { xMm: 0, yMm: 0, wMm: frameT, hMm: H, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
    { xMm: W - frameT, yMm: 0, wMm: frameT, hMm: H, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
    { xMm: frameT, yMm: 0, wMm: openingW, hMm: frameT, fill: WOOD_EDGE_FILL, stroke: DARK_STROKE },
    // Door leaf inside frame
    {
      xMm: frameT + gap,
      yMm: frameT + gap,
      wMm: leafW,
      hMm: leafH,
      fill: DOOR_OVERLAY_FILL,
      stroke: DARK_STROKE,
    },
  ];

  // Recessed decorative panels
  const inset = Math.min(110, leafW * 0.16);
  const panelTopMargin = 140;
  const panelAreaH = Math.max(100, leafH - 2 * panelTopMargin);
  const gapBetweenPanels = 90;
  const eachPanelH = Math.max(
    60,
    (panelAreaH - (panels - 1) * gapBetweenPanels) / panels
  );

  for (let p = 0; p < panels; p += 1) {
    rects.push({
      xMm: frameT + gap + inset,
      yMm: frameT + gap + panelTopMargin + p * (eachPanelH + gapBetweenPanels),
      wMm: Math.max(60, leafW - 2 * inset),
      hMm: eachPanelH,
      fill: WOOD_PANEL_FILL,
      stroke: MUTED_STROKE,
    });
  }

  const frontView: DiagramView = {
    id: 'front',
    title: 'Door & Frame Elevation',
    widthMm: W,
    heightMm: H,
    rects,
    lines: [],
    dimensions: [
      { x1Mm: 0, y1Mm: 0, x2Mm: W, y2Mm: 0, valueMm: W, side: 'top', offsetMm: 140, prefix: 'Frame W' },
      { x1Mm: frameT + gap, y1Mm: 0, x2Mm: frameT + gap + leafW, y2Mm: 0, valueMm: leafW, side: 'top', offsetMm: 70, prefix: 'Leaf' },
      { x1Mm: 0, y1Mm: 0, x2Mm: 0, y2Mm: H, valueMm: H, side: 'left', offsetMm: 140, prefix: 'Frame H' },
      { x1Mm: W, y1Mm: frameT + gap, x2Mm: W, y2Mm: frameT + gap + leafH, valueMm: leafH, side: 'right', offsetMm: 130, prefix: 'Leaf H' },
    ],
  };

  const parts: PlannedComponentPart[] = [
    {
      id: 'door-jambs',
      name: 'Frame Side Jamb',
      lengthMm: H,
      widthMm: D,
      thicknessMm: frameT,
      quantity: 2,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Vertical outer frame stile',
    },
    {
      id: 'door-head',
      name: 'Frame Top Head',
      lengthMm: W,
      widthMm: D,
      thicknessMm: frameT,
      quantity: 1,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: 'Includes horn/tenon allowance if needed',
    },
    {
      id: 'door-leaf',
      name: 'Door Leaf',
      lengthMm: leafH,
      widthMm: leafW,
      thicknessMm: leafT,
      quantity: 1,
      materialCategory: 'timber',
      grainLock: 'length',
      notes: `${gap} mm clearance gap around opening`,
    },
  ];

  return {
    valid: true,
    errors: [],
    summary: {
      overallWidthMm: W,
      overallHeightMm: H,
      overallDepthMm: D,
      internalWidthMm: openingW,
      internalHeightMm: openingH,
      bayWidthMm: null,
      shelfClearGapMm: null,
      doorLeafWidthMm: leafW,
      doorLeafHeightMm: leafH,
      underClearanceMm: gap,
    },
    views: [frontView],
    parts,
  };
}

export function convertPlannedPartsToCutParts(
  parts: PlannedComponentPart[],
  targetUnit: LengthUnit,
  presets: MaterialPreset[],
  generateId: (prefix: string) => string
): CutPart[] {
  const roundForUnit = (mmVal: number): number => {
    const val = fromMm(mmVal, targetUnit);
    if (targetUnit === 'mm') return Math.round(val * 10) / 10;
    if (targetUnit === 'cm') return Math.round(val * 100) / 100;
    return Math.round(val * 1000) / 1000;
  };

  return parts.map((p) => {
    const matchingPool = presets.filter((pr) => pr.category === p.materialCategory);
    const pool = matchingPool.length > 0 ? matchingPool : presets;
    let bestPreset = pool[0];
    if (pool.length > 1) {
      let bestDiff = Math.abs(bestPreset.thicknessMm - p.thicknessMm);
      for (let i = 1; i < pool.length; i += 1) {
        const diff = Math.abs(pool[i].thicknessMm - p.thicknessMm);
        if (diff < bestDiff) {
          bestPreset = pool[i];
          bestDiff = diff;
        }
      }
    }

    return {
      id: generateId('part'),
      name: p.name,
      length: roundForUnit(p.lengthMm),
      width: roundForUnit(p.widthMm),
      thickness: roundForUnit(p.thicknessMm),
      unit: targetUnit,
      quantity: p.quantity,
      materialPresetId: bestPreset?.id ?? '',
      grainLock: p.grainLock,
      notes: p.notes,
    };
  });
}
