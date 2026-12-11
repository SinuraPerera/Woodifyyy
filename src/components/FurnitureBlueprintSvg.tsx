import React from 'react';
import type { DiagramDimension, DiagramView } from '../calculations/dimensionPlanner';
import { formatMeasure, fromMm } from '../calculations/units';
import type { LengthUnit } from '../types/karumate';

interface FurnitureBlueprintSvgProps {
  view: DiagramView;
  displayUnit: LengthUnit;
  showSecondaryMm?: boolean;
}

export const FurnitureBlueprintSvg: React.FC<FurnitureBlueprintSvgProps> = ({
  view,
  displayUnit,
  showSecondaryMm = true,
}) => {
  const maxDim = Math.max(view.widthMm, view.heightMm, 1);
  const targetDrawingSpan = 340;
  const scale = targetDrawingSpan / maxDim;

  const drawW = view.widthMm * scale;
  const drawH = view.heightMm * scale;

  const formatCalloutLabel = (mmVal: number, prefix?: string) => {
    const decimals = displayUnit === 'mm' ? 1 : displayUnit === 'cm' ? 1 : 2;
    const primary = `${formatMeasure(fromMm(mmVal, displayUnit), decimals)} ${displayUnit}`;
    return prefix ? `${prefix}: ${primary}` : primary;
  };

  const formatHeaderSpan = (mmVal: number) => {
    const decimals = displayUnit === 'mm' ? 1 : displayUnit === 'cm' ? 1 : 2;
    const primary = `${formatMeasure(fromMm(mmVal, displayUnit), decimals)} ${displayUnit}`;
    if (showSecondaryMm && displayUnit !== 'mm') {
      return `${primary} (${Math.round(mmVal)} mm)`;
    }
    return primary;
  };

  // Group dimension tiers cleanly so nested dimensions don't collide
  const tierOffsetPx = (dim: DiagramDimension) => {
    if (dim.offsetMm >= 135) return 54;
    if (dim.offsetMm >= 95) return 36;
    return 24;
  };

  // Tall vertical dimensions rotate -90deg parallel to their line; shorter horizontal ones stay upright
  const shouldRotateVertical = (dim: DiagramDimension) => {
    const spanPx = Math.abs(dim.y2Mm - dim.y1Mm) * scale;
    return spanPx >= 115;
  };

  const hasHorizontalLeft = view.dimensions.some(
    (d) => d.side === 'left' && !shouldRotateVertical(d)
  );
  const hasHorizontalRight = view.dimensions.some(
    (d) => d.side === 'right' && !shouldRotateVertical(d)
  );

  const padLeft = hasHorizontalLeft ? 132 : 68;
  const padRight = hasHorizontalRight ? 148 : 68;
  const padTop = 84;
  const padBottom = 38;

  const svgW = Math.max(320, padLeft + drawW + padRight);
  const svgH = Math.max(260, padTop + drawH + padBottom);

  const sx = (mm: number) => padLeft + mm * scale;
  const sy = (mm: number) => padTop + mm * scale;

  return (
    <div className="rounded-xl border border-[#D8CCBD] bg-[#FAF7F2] p-3">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-1">
        <p className="font-display text-xs font-bold uppercase tracking-wider text-[#4A2E17]">
          {view.title}
        </p>
        <span className="font-mono-num text-[11px] font-medium text-[#6B4423]">
          {formatHeaderSpan(view.widthMm)} × {formatHeaderSpan(view.heightMm)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`${view.title} diagram`}
      >
        <defs>
          <pattern
            id={`draft-grid-${view.id}`}
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#EBE2D5"
              strokeWidth="0.75"
            />
          </pattern>
        </defs>

        <rect x={0} y={0} width={svgW} height={svgH} rx={8} fill="#FCF9F4" />
        <rect
          x={0}
          y={0}
          width={svgW}
          height={svgH}
          rx={8}
          fill={`url(#draft-grid-${view.id})`}
        />

        {/* Furniture Rectangles */}
        {view.rects.map((r, idx) => (
          <rect
            key={idx}
            x={sx(r.xMm)}
            y={sy(r.yMm)}
            width={Math.max(1, r.wMm * scale)}
            height={Math.max(1, r.hMm * scale)}
            fill={r.fill}
            stroke={r.stroke}
            strokeWidth={r.dashed ? 1.25 : 1.75}
            strokeDasharray={r.dashed ? '5 4' : undefined}
          />
        ))}

        {/* Detail Lines (drawer pulls, centre axes) */}
        {view.lines.map((l, idx) => (
          <line
            key={idx}
            x1={sx(l.x1Mm)}
            y1={sy(l.y1Mm)}
            x2={sx(l.x2Mm)}
            y2={sy(l.y2Mm)}
            stroke={l.stroke}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray={l.dashed ? '4 4' : undefined}
          />
        ))}

        {/* Dimension Callout Lines */}
        {view.dimensions.map((dim, idx) => {
          const offset = tierOffsetPx(dim);
          const color = '#B45309';
          const tick = 5;

          if (dim.side === 'top') {
            const x1 = sx(dim.x1Mm);
            const x2 = sx(dim.x2Mm);
            const yBase = sy(dim.y1Mm);
            const yLine = yBase - offset;
            const midX = (x1 + x2) / 2;

            return (
              <g key={idx}>
                <line x1={x1} y1={yBase - 3} x2={x1} y2={yLine - 4} stroke={color} strokeWidth={1} strokeOpacity={0.65} />
                <line x1={x2} y1={yBase - 3} x2={x2} y2={yLine - 4} stroke={color} strokeWidth={1} strokeOpacity={0.65} />
                <line x1={x1} y1={yLine} x2={x2} y2={yLine} stroke={color} strokeWidth={1.4} />
                <line x1={x1 - tick / 2} y1={yLine + tick / 2} x2={x1 + tick / 2} y2={yLine - tick / 2} stroke={color} strokeWidth={1.6} />
                <line x1={x2 - tick / 2} y1={yLine + tick / 2} x2={x2 + tick / 2} y2={yLine - tick / 2} stroke={color} strokeWidth={1.6} />
                <text
                  x={midX}
                  y={yLine - 6}
                  textAnchor="middle"
                  fill="#92400E"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  paintOrder="stroke"
                  stroke="#FCF9F4"
                  strokeWidth="4"
                >
                  {formatCalloutLabel(dim.valueMm, dim.prefix)}
                </text>
              </g>
            );
          }

          if (dim.side === 'left') {
            const y1 = sy(dim.y1Mm);
            const y2 = sy(dim.y2Mm);
            const xBase = sx(dim.x1Mm);
            const xLine = xBase - offset;
            const midY = (y1 + y2) / 2;
            const rotated = shouldRotateVertical(dim);
            const textX = rotated ? xLine - 10 : xLine - 8;

            return (
              <g key={idx}>
                <line x1={xBase - 3} y1={y1} x2={xLine - 4} y2={y1} stroke={color} strokeWidth={1} strokeOpacity={0.65} />
                <line x1={xBase - 3} y1={y2} x2={xLine - 4} y2={y2} stroke={color} strokeWidth={1} strokeOpacity={0.65} />
                <line x1={xLine} y1={y1} x2={xLine} y2={y2} stroke={color} strokeWidth={1.4} />
                <line x1={xLine - tick / 2} y1={y1 + tick / 2} x2={xLine + tick / 2} y2={y1 - tick / 2} stroke={color} strokeWidth={1.6} />
                <line x1={xLine - tick / 2} y1={y2 + tick / 2} x2={xLine + tick / 2} y2={y2 - tick / 2} stroke={color} strokeWidth={1.6} />
                <text
                  x={textX}
                  y={midY}
                  textAnchor={rotated ? 'middle' : 'end'}
                  dominantBaseline="middle"
                  transform={rotated ? `rotate(-90 ${textX} ${midY})` : undefined}
                  fill="#92400E"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                  paintOrder="stroke"
                  stroke="#FCF9F4"
                  strokeWidth="4"
                >
                  {formatCalloutLabel(dim.valueMm, dim.prefix)}
                </text>
              </g>
            );
          }

          // 'right'
          const y1 = sy(dim.y1Mm);
          const y2 = sy(dim.y2Mm);
          const xBase = sx(dim.x1Mm);
          const xLine = xBase + offset;
          const midY = (y1 + y2) / 2;
          const rotated = shouldRotateVertical(dim);
          const textX = rotated ? xLine + 12 : xLine + 8;

          return (
            <g key={idx}>
              <line x1={xBase + 3} y1={y1} x2={xLine + 4} y2={y1} stroke={color} strokeWidth={1} strokeOpacity={0.65} />
              <line x1={xBase + 3} y1={y2} x2={xLine + 4} y2={y2} stroke={color} strokeWidth={1} strokeOpacity={0.65} />
              <line x1={xLine} y1={y1} x2={xLine} y2={y2} stroke={color} strokeWidth={1.4} />
              <line x1={xLine - tick / 2} y1={y1 + tick / 2} x2={xLine + tick / 2} y2={y1 - tick / 2} stroke={color} strokeWidth={1.6} />
              <line x1={xLine - tick / 2} y1={y2 + tick / 2} x2={xLine + tick / 2} y2={y2 - tick / 2} stroke={color} strokeWidth={1.6} />
              <text
                x={textX}
                y={midY}
                textAnchor={rotated ? 'middle' : 'start'}
                dominantBaseline="middle"
                transform={rotated ? `rotate(-90 ${textX} ${midY})` : undefined}
                fill="#92400E"
                fontSize="11"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                paintOrder="stroke"
                stroke="#FCF9F4"
                strokeWidth="4"
              >
                {formatCalloutLabel(dim.valueMm, dim.prefix)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
