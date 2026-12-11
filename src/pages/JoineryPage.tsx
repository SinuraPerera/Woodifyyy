import React, { useMemo, useState } from 'react';
import { AlertTriangle, Printer, RotateCcw } from 'lucide-react';
import type { LengthUnit } from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import {
  calculateJoinery,
  type DovetailSlope,
  type JoineryResult,
  type JoineryType,
} from '../calculations/joinery';
import { LENGTH_UNITS, cleanFloat, formatMeasure, fromMm } from '../calculations/units';

interface JoineryPageProps {
  defaultUnit: LengthUnit;
}

const JOINT_TYPES: { id: JoineryType; labelKey: string }[] = [
  { id: 'dovetail', labelKey: 'joinery.type.dovetail' },
  { id: 'mortise_tenon', labelKey: 'joinery.type.mortiseTenon' },
  { id: 'dado_groove', labelKey: 'joinery.type.dadoGroove' },
  { id: 'rebate', labelKey: 'joinery.type.rebate' },
  { id: 'butt', labelKey: 'joinery.type.butt' },
  { id: 'mitre', labelKey: 'joinery.type.mitre' },
];

const JoineryBlueprintSvg: React.FC<{ result: JoineryResult }> = ({ result }) => {
  if (!result.valid) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-[#D0C3B4] bg-[#FAF7F2] text-sm text-[#5C524A]">
        Enter valid board dimensions to generate the joint diagram.
      </div>
    );
  }

  const { jointType, diagramParams: d } = result;

  if (jointType === 'dovetail') {
    const tails = Math.max(1, Math.min(8, d.count));
    const boardW = 420;
    const depth = 95;
    const x0 = 50;
    const y0 = 60;
    const total = Math.max(1, d.jointWidthMm);
    const scale = boardW / total;
    const halfPin = d.tertiaryDimMm * scale;
    const tailWide = Math.max(18, d.primaryDimMm * scale);
    const pinNarrow = Math.max(8, d.secondaryDimMm * scale);
    const slopeDx = Math.min(tailWide * 0.24, Math.max(6, depth / 6));

    const tailPolygons: string[] = [];
    let cursor = x0 + halfPin;
    for (let i = 0; i < tails; i++) {
      const tw = Math.min(tailWide, x0 + boardW - halfPin - cursor);
      if (tw <= 6) break;
      const pts = [
        `${cursor},${y0}`,
        `${cursor + tw},${y0}`,
        `${cursor + tw - slopeDx},${y0 + depth}`,
        `${cursor + slopeDx},${y0 + depth}`,
      ].join(' ');
      tailPolygons.push(pts);
      cursor += tw + pinNarrow;
    }

    return (
      <svg viewBox="0 0 520 220" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Dovetail joint diagram">
        <rect x={x0} y={y0} width={boardW} height={depth + 35} fill="#EFE5D8" stroke="#6B4423" strokeWidth="2" />
        <line x1={x0} y1={y0 + depth} x2={x0 + boardW} y2={y0 + depth} stroke="#8B5E3C" strokeWidth="1.5" strokeDasharray="6 4" />
        {tailPolygons.map((pts, idx) => (
          <polygon key={idx} points={pts} fill="#D97706" fillOpacity="0.82" stroke="#4A2E17" strokeWidth="2" />
        ))}
        <text x={x0 + boardW / 2} y="34" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          Dovetail Layout · {tails} Tails · Slope {cleanFloat(d.angleDeg, 1)}°
        </text>
        <text x={x0 + boardW / 2} y="206" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
          Board Width {cleanFloat(d.jointWidthMm, 1)} mm · Socket Depth {cleanFloat(d.matingThicknessMm, 1)} mm
        </text>
      </svg>
    );
  }

  if (jointType === 'mortise_tenon') {
    const stockT = Math.max(24, Math.min(110, d.stockThicknessMm * 2.2));
    const tenonT = Math.max(8, (d.primaryDimMm / Math.max(1, d.stockThicknessMm)) * stockT);
    const cheek = (stockT - tenonT) / 2;
    const tenonLen = Math.max(40, Math.min(130, d.secondaryDimMm * 2.2));
    const xBase = 90;
    const yTop = 110 - stockT / 2;

    return (
      <svg viewBox="0 0 520 220" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Mortise and tenon cross section">
        {/* Rail with tenon */}
        <path
          d={`M ${xBase} ${yTop} H ${xBase + 130} V ${yTop + cheek} H ${xBase + 130 + tenonLen} V ${yTop + cheek + tenonT} H ${xBase + 130} V ${yTop + stockT} H ${xBase} Z`}
          fill="#D97706"
          fillOpacity="0.78"
          stroke="#4A2E17"
          strokeWidth="2"
        />
        {/* Stile with mortise pocket */}
        <rect x={xBase + 145 + tenonLen} y={35} width={110} height={150} fill="#EFE5D8" stroke="#6B4423" strokeWidth="2" />
        <rect
          x={xBase + 145 + tenonLen}
          y={yTop + cheek}
          width={Math.min(95, tenonLen + 6)}
          height={tenonT}
          fill="#231F1D"
          fillOpacity="0.16"
          stroke="#4A2E17"
          strokeDasharray="5 3"
          strokeWidth="1.5"
        />
        <text x="260" y="24" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          Mortise &amp; Tenon Cross-Section ({d.count}-Sided Shoulder)
        </text>
        <text x="260" y="206" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
          Tenon {cleanFloat(d.primaryDimMm, 1)} mm thick × {cleanFloat(d.secondaryDimMm, 1)} mm long · Cheek {cleanFloat((d.stockThicknessMm - d.primaryDimMm) / 2, 1)} mm
        </text>
      </svg>
    );
  }

  if (jointType === 'dado_groove') {
    const ratioDepth = Math.min(0.7, Math.max(0.15, d.secondaryDimMm / Math.max(1, d.stockThicknessMm)));
    const boardH = 95;
    const dadoDepthPx = boardH * ratioDepth;
    const dadoWidthPx = Math.max(36, Math.min(120, d.primaryDimMm * 3));
    const dadoX = 260 - dadoWidthPx / 2;

    return (
      <svg viewBox="0 0 520 220" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Dado and groove joint profile">
        {/* Host board with cut dado */}
        <path
          d={`M 70 100 H ${dadoX} V ${100 + dadoDepthPx} H ${dadoX + dadoWidthPx} V 100 H 450 V ${100 + boardH} H 70 Z`}
          fill="#EFE5D8"
          stroke="#4A2E17"
          strokeWidth="2"
        />
        {/* Mating shelf dropping in */}
        <rect
          x={dadoX + 2}
          y={38}
          width={dadoWidthPx - 4}
          height={62 + dadoDepthPx - 1}
          fill="#D97706"
          fillOpacity="0.82"
          stroke="#4A2E17"
          strokeWidth="2"
        />
        <text x="260" y="24" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          Dado / Housing Cross-Section
        </text>
        <text x="260" y="212" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
          Slot {cleanFloat(d.primaryDimMm, 2)} mm wide × {cleanFloat(d.secondaryDimMm, 2)} mm deep · {cleanFloat(d.tertiaryDimMm, 2)} mm wall left
        </text>
      </svg>
    );
  }

  if (jointType === 'rebate') {
    const ratioDepth = Math.min(0.75, Math.max(0.15, d.secondaryDimMm / Math.max(1, d.stockThicknessMm)));
    const boardH = 100;
    const cutDepthPx = boardH * ratioDepth;
    const cutWidthPx = Math.max(45, Math.min(120, d.primaryDimMm * 3.5));

    return (
      <svg viewBox="0 0 520 220" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Rebate joint cross section">
        {/* Host board with corner rebate step */}
        <path
          d={`M 90 90 H ${330 - cutWidthPx} V ${90 + cutDepthPx} H 330 V ${90 + boardH} H 90 Z`}
          fill="#EFE5D8"
          stroke="#4A2E17"
          strokeWidth="2"
        />
        {/* Seated mating panel */}
        <rect
          x={330 - cutWidthPx + 1}
          y={36}
          width={110}
          height={54 + cutDepthPx - 1}
          fill="#D97706"
          fillOpacity="0.8"
          stroke="#4A2E17"
          strokeWidth="2"
        />
        <text x="260" y="24" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          Corner Rebate (Rabbet) Profile
        </text>
        <text x="260" y="210" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
          Rebate {cleanFloat(d.primaryDimMm, 1)} × {cleanFloat(d.secondaryDimMm, 1)} mm · Remaining Lip {cleanFloat(d.tertiaryDimMm, 1)} mm
        </text>
      </svg>
    );
  }

  if (jointType === 'butt') {
    const count = Math.max(2, Math.min(10, d.count));
    const span = 340;
    const insetPx = 30;
    const positions = Array.from({ length: count }, (_, idx) =>
      count === 1 ? 260 : 90 + insetPx + ((span - 2 * insetPx) * idx) / (count - 1)
    );

    return (
      <svg viewBox="0 0 520 220" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Butt joint fastener layout">
        <rect x="90" y="65" width={span} height="40" fill="#D97706" fillOpacity="0.82" stroke="#4A2E17" strokeWidth="2" />
        <rect x="90" y="105" width={span} height="75" fill="#EFE5D8" stroke="#6B4423" strokeWidth="2" />
        {positions.map((cx, i) => (
          <g key={i}>
            <circle cx={cx} cy="85" r="5" fill="#231F1D" />
            <line x1={cx} y1="65" x2={cx} y2="145" stroke="#231F1D" strokeWidth="2" strokeDasharray="3 2" />
          </g>
        ))}
        <text x="260" y="34" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
          Butt Joint Fastener Schedule ({count} Fasteners)
        </text>
        <text x="260" y="205" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
          Screw {cleanFloat(d.primaryDimMm, 0)} mm · Centerline {cleanFloat(d.secondaryDimMm, 1)} mm from face edge
        </text>
      </svg>
    );
  }

  // Mitre diagram
  return (
    <svg viewBox="0 0 520 220" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Mitre joint corner diagram">
      <polygon points="100,175 100,55 155,110 155,175" fill="#EFE5D8" stroke="#4A2E17" strokeWidth="2" />
      <polygon points="105,50 380,50 380,105 160,105" fill="#D97706" fillOpacity="0.82" stroke="#4A2E17" strokeWidth="2" />
      <line x1="95" y1="45" x2="168" y2="118" stroke="#231F1D" strokeWidth="2" strokeDasharray="6 4" />
      <text x="260" y="28" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
        Mitre Joint ({d.count}-Sided Frame · Saw Cut {cleanFloat(d.angleDeg, 2)}°)
      </text>
      <text x="260" y="205" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
        Cut Line {cleanFloat(d.primaryDimMm, 1)} mm · Outer–Inner Delta +{cleanFloat(d.secondaryDimMm, 1)} mm
      </text>
    </svg>
  );
};

export const JoineryPage: React.FC<JoineryPageProps> = ({ defaultUnit }) => {
  const { t } = useI18n();
  const [jointType, setJointType] = useState<JoineryType>('dovetail');
  const [unit, setUnit] = useState<LengthUnit>(defaultUnit);
  const [stockThicknessRaw, setStockThicknessRaw] = useState('18');
  const [jointWidthRaw, setJointWidthRaw] = useState('180');
  const [matingThicknessRaw, setMatingThicknessRaw] = useState('18');

  // Specific joint controls
  const [dovetailSlope, setDovetailSlope] = useState<DovetailSlope>(8);
  const [requestedTailsRaw, setRequestedTailsRaw] = useState('');
  const [tenonLengthRaw, setTenonLengthRaw] = useState('28');
  const [tenonShoulderSides, setTenonShoulderSides] = useState<2 | 4>(4);
  const [haunchDepthRaw, setHaunchDepthRaw] = useState('0');
  const [dadoDepthFrac, setDadoDepthFrac] = useState<number>(1 / 3);
  const [fitClearanceMm, setFitClearanceMm] = useState('0.3');
  const [rebateWidthRaw, setRebateWidthRaw] = useState('10');
  const [rebateDepthRaw, setRebateDepthRaw] = useState('6.5');
  const [screwSpacingRaw, setScrewSpacingRaw] = useState('150');
  const [frameSides, setFrameSides] = useState('4');
  const [customCornerAngleDeg, setCustomCornerAngleDeg] = useState('');
  const [slopeAngleDeg, setSlopeAngleDeg] = useState('0');

  const handleSelectJointType = (nextType: JoineryType) => {
    setJointType(nextType);
    if (nextType === 'mortise_tenon') {
      setStockThicknessRaw('45');
      setJointWidthRaw('90');
      setMatingThicknessRaw('45');
      setUnit('mm');
    } else if (nextType === 'dovetail') {
      setStockThicknessRaw('18');
      setJointWidthRaw('180');
      setMatingThicknessRaw('18');
      setUnit('mm');
    } else if (nextType === 'dado_groove' || nextType === 'rebate' || nextType === 'butt') {
      setStockThicknessRaw('18');
      setJointWidthRaw('500');
      setMatingThicknessRaw('18');
      setUnit('mm');
    } else if (nextType === 'mitre') {
      setStockThicknessRaw('20');
      setJointWidthRaw('65');
      setUnit('mm');
    }
  };

  const result = useMemo(
    () =>
      calculateJoinery({
        jointType,
        unit,
        stockThicknessRaw,
        jointWidthRaw,
        matingThicknessRaw,
        dovetailSlope,
        requestedTails: requestedTailsRaw.trim() ? Number(requestedTailsRaw) : undefined,
        tenonLengthRaw,
        tenonShoulderSides,
        haunchDepthRaw,
        dadoDepthFraction: dadoDepthFrac,
        fitClearanceMm: Number(fitClearanceMm) || 0,
        rebateWidthRaw,
        rebateDepthRaw,
        screwSpacingRaw,
        frameSides: Number(frameSides) || 4,
        customCornerAngleDeg: customCornerAngleDeg.trim() ? Number(customCornerAngleDeg) : undefined,
        slopeAngleDeg: Number(slopeAngleDeg) || 0,
      }),
    [
      jointType,
      unit,
      stockThicknessRaw,
      jointWidthRaw,
      matingThicknessRaw,
      dovetailSlope,
      requestedTailsRaw,
      tenonLengthRaw,
      tenonShoulderSides,
      haunchDepthRaw,
      dadoDepthFrac,
      fitClearanceMm,
      rebateWidthRaw,
      rebateDepthRaw,
      screwSpacingRaw,
      frameSides,
      customCornerAngleDeg,
      slopeAngleDeg,
    ]
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('joinery.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('joinery.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={!result.valid}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-4 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50 whitespace-nowrap"
        >
          <Printer className="h-4 w-4" />
          <span>Print Joint Sheet</span>
        </button>
      </div>

      {/* Joint Type Segmented Switcher */}
      <div
        className="no-print flex flex-wrap gap-1.5 rounded-2xl border border-[#E5DDD2] bg-[#F3ECE2] p-1.5"
        role="tablist"
        aria-label="Joinery type"
      >
        {JOINT_TYPES.map((jt) => {
          const active = jointType === jt.id;
          return (
            <button
              key={jt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectJointType(jt.id)}
              className={`min-h-[40px] flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#231F1D] text-white shadow-sm'
                  : 'text-[#4A2E17] hover:bg-white/70'
              }`}
            >
              {t(jt.labelKey)}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Inputs Panel */}
        <section className="no-print space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#EFE8DE] pb-3">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Joint Stock Dimensions
            </h3>
            <button
              type="button"
              onClick={() => handleSelectJointType(jointType)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B4423] hover:text-[#D97706]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div>
            <label htmlFor="joinery-unit" className="block text-sm font-medium text-[#231F1D] mb-1">
              {t('measure.unit')}
            </label>
            <select
              id="joinery-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as LengthUnit)}
              className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm font-semibold text-[#231F1D]"
            >
              {LENGTH_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <NumericUnitInput
              id="join-stock-thick"
              label={jointType === 'dado_groove' ? 'Host Board Thickness' : 'Stock Thickness'}
              value={stockThicknessRaw}
              onChange={setStockThicknessRaw}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="join-width"
              label={
                jointType === 'mitre'
                  ? 'Molding / Rail Width'
                  : jointType === 'dovetail'
                    ? 'Board Width'
                    : jointType === 'mortise_tenon'
                      ? 'Rail Width (Height)'
                      : 'Joint Length / Span'
              }
              value={jointWidthRaw}
              onChange={setJointWidthRaw}
              unitLabel={unit}
            />
          </div>

          {jointType !== 'mitre' && (
            <NumericUnitInput
              id="join-mating-thick"
              label={
                jointType === 'dado_groove' || jointType === 'rebate'
                  ? 'Inserted Panel Thickness'
                  : 'Mating Stock Thickness'
              }
              value={matingThicknessRaw}
              onChange={setMatingThicknessRaw}
              unitLabel={unit}
            />
          )}

          {/* Joint-Specific Parameters */}
          {jointType === 'dovetail' && (
            <div className="space-y-3 border-t border-[#EFE8DE] pt-3">
              <div>
                <span className="block text-xs font-semibold text-[#5C524A] mb-1.5">
                  Dovetail Slope Ratio
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([6, 7, 8] as DovetailSlope[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDovetailSlope(s)}
                      className={`min-h-[38px] rounded-xl border text-xs font-semibold ${
                        dovetailSlope === s
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#231F1D]'
                      }`}
                    >
                      1:{s} ({s === 6 ? 'Soft' : s === 8 ? 'Hard' : 'Std'})
                    </button>
                  ))}
                </div>
              </div>
              <NumericUnitInput
                id="join-tail-count"
                label="Custom Tail Count (Leave blank for Auto)"
                value={requestedTailsRaw}
                onChange={setRequestedTailsRaw}
                unitLabel="tails"
                placeholder="Auto"
                step="1"
              />
            </div>
          )}

          {jointType === 'mortise_tenon' && (
            <div className="space-y-3 border-t border-[#EFE8DE] pt-3">
              <div className="grid grid-cols-2 gap-3">
                <NumericUnitInput
                  id="join-tenon-len"
                  label="Tenon Length"
                  value={tenonLengthRaw}
                  onChange={setTenonLengthRaw}
                  unitLabel={unit}
                />
                <NumericUnitInput
                  id="join-haunch"
                  label="Haunch Depth (Opt.)"
                  value={haunchDepthRaw}
                  onChange={setHaunchDepthRaw}
                  unitLabel={unit}
                />
              </div>
              <div>
                <span className="block text-xs font-semibold text-[#5C524A] mb-1.5">
                  Shoulders
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {([2, 4] as const).map((sides) => (
                    <button
                      key={sides}
                      type="button"
                      onClick={() => setTenonShoulderSides(sides)}
                      className={`min-h-[38px] rounded-xl border text-xs font-semibold ${
                        tenonShoulderSides === sides
                          ? 'border-[#231F1D] bg-[#231F1D] text-white'
                          : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#231F1D]'
                      }`}
                    >
                      {sides}-Sided Shoulder
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {jointType === 'dado_groove' && (
            <div className="space-y-3 border-t border-[#EFE8DE] pt-3">
              <div>
                <span className="block text-xs font-semibold text-[#5C524A] mb-1.5">
                  Housing Cut Depth Ratio
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { label: '1/4 Depth', val: 0.25 },
                    { label: '1/3 Standard', val: 1 / 3 },
                    { label: '1/2 Max', val: 0.5 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setDadoDepthFrac(opt.val)}
                      className={`min-h-[38px] rounded-xl border text-xs font-semibold ${
                        Math.abs(dadoDepthFrac - opt.val) < 0.01
                          ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                          : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#231F1D]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <NumericUnitInput
                id="join-dado-clearance"
                label="Fit / Glue Clearance"
                value={fitClearanceMm}
                onChange={setFitClearanceMm}
                unitLabel="mm"
              />
            </div>
          )}

          {jointType === 'rebate' && (
            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="join-rebate-wid"
                label="Rebate Width"
                value={rebateWidthRaw}
                onChange={setRebateWidthRaw}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="join-rebate-depth"
                label="Rebate Depth"
                value={rebateDepthRaw}
                onChange={setRebateDepthRaw}
                unitLabel={unit}
              />
            </div>
          )}

          {jointType === 'butt' && (
            <div className="border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="join-screw-spacing"
                label="Max Screw / Dowel Spacing"
                value={screwSpacingRaw}
                onChange={setScrewSpacingRaw}
                unitLabel={unit}
              />
            </div>
          )}

          {jointType === 'mitre' && (
            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="join-frame-sides"
                label="Frame Sides (4=Rect, 6=Hex)"
                value={frameSides}
                onChange={setFrameSides}
                unitLabel="sides"
                step="1"
              />
              <NumericUnitInput
                id="join-slope-tilt"
                label="Splay / Tilt Angle (Opt.)"
                value={slopeAngleDeg}
                onChange={setSlopeAngleDeg}
                unitLabel="deg"
              />
              <div className="col-span-2">
                <NumericUnitInput
                  id="join-custom-corner"
                  label="Custom Corner Angle Override (Opt.)"
                  value={customCornerAngleDeg}
                  onChange={setCustomCornerAngleDeg}
                  unitLabel="deg"
                  placeholder="Auto from sides"
                />
              </div>
            </div>
          )}
        </section>

        {/* Visual Blueprint + Calculated Dimensions */}
        <section className="space-y-5 lg:col-span-7">
          <div className="print-surface rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Joint Cross-Section &amp; Cut Blueprint
            </h3>
            <JoineryBlueprintSvg result={result} />

            {result.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
                {result.warnings.map((w, idx) => (
                  <p key={idx} className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                    <span>{w}</span>
                  </p>
                ))}
              </div>
            )}

            {result.valid && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {result.metrics.map((m) => (
                  <div
                    key={m.key}
                    className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5"
                  >
                    <p className="text-xs font-medium text-[#5C524A]">{m.label}</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-[#231F1D]">
                      {m.displayValue}
                    </p>
                    {m.valueMm !== null && unit !== 'mm' && (
                      <p className="font-mono-num text-xs text-[#6B4423]">
                        {formatMeasure(fromMm(m.valueMm, unit), 3)} {unit}
                      </p>
                    )}
                    {m.subtext && <p className="mt-1 text-[11px] text-[#5C524A]">{m.subtext}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
