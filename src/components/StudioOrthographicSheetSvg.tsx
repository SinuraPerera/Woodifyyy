import React from 'react';
import type { OrthoDimensionCallout, OrthoRect, StudioPlanResult } from '../calculations/furnitureStudio';
import { formatMeasure, fromMm } from '../calculations/units';

export type OrthoViewMode = 'all' | 'front' | 'side' | 'top';

interface StudioOrthographicSheetSvgProps {
  plan: StudioPlanResult;
  viewMode: OrthoViewMode;
  showInternalDash?: boolean;
}

function renderRectShape(rect: OrthoRect, sx: number, sy: number, key: string) {
  const x = rect.xMm * sx;
  const y = rect.yMm * sy;
  const w = rect.wMm * sx;
  const h = rect.hMm * sy;

  if (rect.taperBottomRatio !== undefined && rect.taperBottomRatio < 0.99) {
    const botW = w * rect.taperBottomRatio;
    const dx = (w - botW) / 2;
    const pts = `${x},${y} ${x + w},${y} ${x + dx + botW},${y + h} ${x + dx},${y + h}`;
    return (
      <polygon
        key={key}
        points={pts}
        fill="#FFFFFF"
        stroke="#231F1D"
        strokeWidth={1.35}
        strokeLinejoin="round"
      />
    );
  }

  if (rect.kind === 'handle') {
    return (
      <rect
        key={key}
        x={x}
        y={y}
        width={Math.max(2, w)}
        height={Math.max(2, h)}
        rx={Math.min(w, h) * 0.45}
        fill="#FAF7F2"
        stroke="#231F1D"
        strokeWidth={1.15}
      />
    );
  }

  if (rect.kind === 'dashed') {
    return (
      <rect
        key={key}
        x={x}
        y={y}
        width={w}
        height={h}
        fill="none"
        stroke="#4A423B"
        strokeWidth={1}
        strokeDasharray="4 3"
      />
    );
  }

  if (rect.kind === 'slat') {
    return (
      <rect
        key={key}
        x={x}
        y={y}
        width={w}
        height={h}
        fill="#F4EFE7"
        stroke="#7D7165"
        strokeWidth={0.9}
      />
    );
  }

  return (
    <rect
      key={key}
      x={x}
      y={y}
      width={w}
      height={h}
      fill="#FFFFFF"
      stroke="#231F1D"
      strokeWidth={1.4}
    />
  );
}

function renderDimLine(
  dim: OrthoDimensionCallout,
  ox: number,
  oy: number,
  viewW: number,
  viewH: number,
  scale: number,
  offsetPx: number,
  key: string
) {
  const stroke = '#231F1D';
  const tickStroke = '#5C524A';
  const arrowSize = 4.5;

  if (dim.orientation === 'horizontal') {
    const x1 = ox + dim.startMm * scale;
    const x2 = ox + dim.endMm * scale;
    const yBase = dim.side === 'top' ? oy : oy + viewH;
    const yLine = dim.side === 'top' ? yBase - offsetPx : yBase + offsetPx;
    const midX = (x1 + x2) / 2;

    return (
      <g key={key}>
        <line x1={x1} y1={yBase} x2={x1} y2={yLine} stroke={tickStroke} strokeWidth={0.8} strokeDasharray="2 2" />
        <line x1={x2} y1={yBase} x2={x2} y2={yLine} stroke={tickStroke} strokeWidth={0.8} strokeDasharray="2 2" />
        <line x1={x1 + 2} y1={yLine} x2={x2 - 2} y2={yLine} stroke={stroke} strokeWidth={1.05} />
        {/* Left & right arrowheads */}
        <polyline
          points={`${x1 + arrowSize + 1},${yLine - arrowSize * 0.65} ${x1 + 1},${yLine} ${x1 + arrowSize + 1},${yLine + arrowSize * 0.65}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.15}
        />
        <polyline
          points={`${x2 - arrowSize - 1},${yLine - arrowSize * 0.65} ${x2 - 1},${yLine} ${x2 - arrowSize - 1},${yLine + arrowSize * 0.65}`}
          fill="none"
          stroke={stroke}
          strokeWidth={1.15}
        />
        <rect x={midX - 28} y={yLine - 9} width={56} height={17} fill="#FFFFFF" rx={2} />
        <text
          x={midX}
          y={yLine + 3.5}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          fill="#231F1D"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          {dim.label}
        </text>
      </g>
    );
  }

  // Vertical dimension callout
  const y1 = oy + dim.startMm * scale;
  const y2 = oy + dim.endMm * scale;
  const xBase = dim.side === 'left' ? ox : ox + viewW;
  const xLine = dim.side === 'left' ? xBase - offsetPx : xBase + offsetPx;
  const midY = (y1 + y2) / 2;

  return (
    <g key={key}>
      <line x1={xBase} y1={y1} x2={xLine} y2={y1} stroke={tickStroke} strokeWidth={0.8} strokeDasharray="2 2" />
      <line x1={xBase} y1={y2} x2={xLine} y2={y2} stroke={tickStroke} strokeWidth={0.8} strokeDasharray="2 2" />
      <line x1={xLine} y1={y1 + 2} x2={xLine} y2={y2 - 2} stroke={stroke} strokeWidth={1.05} />
      <polyline
        points={`${xLine - arrowSize * 0.65},${y1 + arrowSize + 1} ${xLine},${y1 + 1} ${xLine + arrowSize * 0.65},${y1 + arrowSize + 1}`}
        fill="none"
        stroke={stroke}
        strokeWidth={1.15}
      />
      <polyline
        points={`${xLine - arrowSize * 0.65},${y2 - arrowSize - 1} ${xLine},${y2 - 1} ${xLine + arrowSize * 0.65},${y2 - arrowSize - 1}`}
        fill="none"
        stroke={stroke}
        strokeWidth={1.15}
      />
      <rect
        x={dim.side === 'left' ? xLine - 52 : xLine + 6}
        y={midY - 8.5}
        width={48}
        height={17}
        fill="#FFFFFF"
        rx={2}
      />
      <text
        x={dim.side === 'left' ? xLine - 8 : xLine + 10}
        y={midY + 3.5}
        textAnchor={dim.side === 'left' ? 'end' : 'start'}
        fontSize="10"
        fontWeight="700"
        fill="#231F1D"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        {dim.label}
      </text>
    </g>
  );
}

export const StudioOrthographicSheetSvg: React.FC<StudioOrthographicSheetSvgProps> = ({
  plan,
  viewMode,
  showInternalDash = true,
}) => {
  if (!plan.valid) return null;

  const { widthMm, heightMm, depthMm, front, side, top } = plan.orthographic;
  const unit = plan.spec.unit;
  const fmt = (mm: number) => `${formatMeasure(fromMm(mm, unit), unit === 'mm' ? 0 : 1)} ${unit}`;

  if (viewMode === 'all') {
    // Unified Third-Angle Orthographic CAD Sheet:
    // Top Plan directly above Front Elevation; Side Cross-Section beside Front Elevation
    const sheetW = 920;
    const sheetH = 620;
    const marginLeft = 108;
    const marginTop = 68;
    const marginRight = 108;
    const marginBottom = 44;
    const gapBetweenViews = 84;

    const availW = sheetW - marginLeft - marginRight - gapBetweenViews;
    const availH = sheetH - marginTop - marginBottom - gapBetweenViews;
    const scale = Math.min(availW / (widthMm + depthMm), availH / (depthMm + heightMm));

    const frontW = widthMm * scale;
    const frontH = heightMm * scale;
    const topD = depthMm * scale;
    const sideW = depthMm * scale;

    // Align Front & Top horizontally; align Front & Side vertically
    const totalDrawW = frontW + gapBetweenViews + sideW;
    const totalDrawH = topD + gapBetweenViews + frontH;
    const originX = marginLeft + (availW + gapBetweenViews - totalDrawW) / 2;
    const originTopY = marginTop + (availH + gapBetweenViews - totalDrawH) / 2;
    const originFrontY = originTopY + topD + gapBetweenViews * 0.62;
    const originSideX = originX + frontW + gapBetweenViews;

    const filterDash = (r: OrthoRect) => showInternalDash || r.kind !== 'dashed';

    return (
      <div className="w-full overflow-x-auto rounded-xl border border-[#E5DDD2] bg-white p-2 sm:p-4">
        <svg
          viewBox={`0 0 ${sheetW} ${sheetH}`}
          className="h-auto w-full min-w-[560px]"
          role="img"
          aria-label={`${plan.spec.name} orthographic Front, Side, and Top technical views`}
        >
          <rect x={0} y={0} width={sheetW} height={sheetH} fill="#FFFFFF" />

          {/* Faint architectural projection lines aligning Top->Front & Front->Side */}
          <line x1={originX} y1={originTopY + topD} x2={originX} y2={originFrontY} stroke="#EFE8DE" strokeWidth={0.9} strokeDasharray="3 4" />
          <line x1={originX + frontW} y1={originTopY + topD} x2={originX + frontW} y2={originFrontY} stroke="#EFE8DE" strokeWidth={0.9} strokeDasharray="3 4" />
          <line x1={originX + frontW} y1={originFrontY} x2={originSideX} y2={originFrontY} stroke="#EFE8DE" strokeWidth={0.9} strokeDasharray="3 4" />
          <line x1={originX + frontW} y1={originFrontY + frontH} x2={originSideX} y2={originFrontY + frontH} stroke="#EFE8DE" strokeWidth={0.9} strokeDasharray="3 4" />

          {/* View Headings */}
          <text x={originX + frontW / 2} y={originTopY - 38} textAnchor="middle" fontSize="10" fontWeight="700" fill="#8A7D70" letterSpacing="1.4">
            TOP VIEW ({fmt(widthMm)} × {fmt(depthMm)})
          </text>
          <text x={originX + frontW / 2} y={originFrontY - 12} textAnchor="middle" fontSize="10" fontWeight="700" fill="#8A7D70" letterSpacing="1.4">
            FRONT VIEW
          </text>
          <text x={originSideX + sideW / 2} y={originFrontY - 38} textAnchor="middle" fontSize="10" fontWeight="700" fill="#8A7D70" letterSpacing="1.4">
            SIDE SECTION
          </text>

          {/* TOP PLAN */}
          <g transform={`translate(${originX}, ${originTopY})`}>
            {top.rects.filter(filterDash).map((r, i) => renderRectShape(r, scale, scale, `top-r-${i}`))}
          </g>
          {top.dimensions.map((d, i) =>
            renderDimLine(d, originX, originTopY, frontW, topD, scale, i === 0 ? 20 : 28, `top-d-${i}`)
          )}

          {/* FRONT ELEVATION */}
          <g transform={`translate(${originX}, ${originFrontY})`}>
            {front.rects.filter(filterDash).map((r, i) => renderRectShape(r, scale, scale, `front-r-${i}`))}
            {front.circles.map((c, i) => (
              <circle
                key={`front-c-${i}`}
                cx={c.cxMm * scale}
                cy={c.cyMm * scale}
                r={Math.max(2, c.rMm * scale)}
                fill="none"
                stroke="#231F1D"
                strokeWidth={1.1}
                strokeDasharray={c.kind === 'dashed' ? '3 2' : undefined}
              />
            ))}
          </g>
          {front.dimensions.map((d, i) =>
            renderDimLine(d, originX, originFrontY, frontW, frontH, scale, i === 0 ? 46 : 20, `front-d-${i}`)
          )}

          {/* SIDE SECTION */}
          <g transform={`translate(${originSideX}, ${originFrontY})`}>
            {side.rects.filter(filterDash).map((r, i) => renderRectShape(r, scale, scale, `side-r-${i}`))}
            {side.circles.map((c, i) => (
              <circle
                key={`side-c-${i}`}
                cx={c.cxMm * scale}
                cy={c.cyMm * scale}
                r={Math.max(2.5, c.rMm * scale)}
                fill="#FFFFFF"
                stroke="#231F1D"
                strokeWidth={1.25}
              />
            ))}
          </g>
          {side.dimensions.map((d, i) =>
            renderDimLine(
              d,
              originSideX,
              originFrontY,
              sideW,
              frontH,
              scale,
              d.orientation === 'horizontal' ? 20 : 20 + (i - 1) * 38,
              `side-d-${i}`
            )
          )}
        </svg>
      </div>
    );
  }

  // Focused Single View (Front / Side / Top)
  const viewData = viewMode === 'front' ? front : viewMode === 'side' ? side : top;
  const vW = viewMode === 'side' ? depthMm : widthMm;
  const vH = viewMode === 'top' ? depthMm : heightMm;
  const canvasW = 540;
  const canvasH = 420;
  const padX = 110;
  const padY = 64;
  const scale = Math.min((canvasW - padX * 2) / vW, (canvasH - padY * 2) / vH);
  const drawW = vW * scale;
  const drawH = vH * scale;
  const ox = (canvasW - drawW) / 2;
  const oy = (canvasH - drawH) / 2;

  return (
    <div className="w-full overflow-x-auto rounded-xl border border-[#E5DDD2] bg-white p-2 sm:p-4">
      <svg
        viewBox={`0 0 ${canvasW} ${canvasH}`}
        className="mx-auto h-auto w-full max-w-[540px]"
        role="img"
        aria-label={`${plan.spec.name} ${viewMode} technical diagram`}
      >
        <rect x={0} y={0} width={canvasW} height={canvasH} fill="#FFFFFF" />
        <text
          x={canvasW / 2}
          y={22}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#6B4423"
          letterSpacing="1.4"
        >
          {viewMode === 'front' ? 'FRONT ELEVATION' : viewMode === 'side' ? 'SIDE CROSS-SECTION' : 'TOP PLAN VIEW'}
        </text>
        <g transform={`translate(${ox}, ${oy})`}>
          {viewData.rects
            .filter((r) => showInternalDash || r.kind !== 'dashed')
            .map((r, i) => renderRectShape(r, scale, scale, `single-r-${i}`))}
          {viewData.circles.map((c, i) => (
            <circle
              key={`single-c-${i}`}
              cx={c.cxMm * scale}
              cy={c.cyMm * scale}
              r={Math.max(2.5, c.rMm * scale)}
              fill="#FFFFFF"
              stroke="#231F1D"
              strokeWidth={1.25}
            />
          ))}
        </g>
        {viewData.dimensions.map((d, i) =>
          renderDimLine(d, ox, oy, drawW, drawH, scale, i === 0 ? 34 : 18 + i * 22, `single-d-${i}`)
        )}
      </svg>
    </div>
  );
};
