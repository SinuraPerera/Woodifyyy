import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import type { LengthUnit } from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import {
  calculateCompoundMiter,
  calculatePolygonAndArch,
  calculateRoofRafter,
  calculateSlopePitch,
  calculateStaircase,
  formatMmInUnit,
  type GeometryToolMode,
} from '../calculations/advancedGeometry';
import { LENGTH_UNITS, formatMeasure } from '../calculations/units';

interface AdvancedGeometryPageProps {
  defaultUnit: LengthUnit;
}

const GEOMETRY_MODES: { id: GeometryToolMode; labelKey: string }[] = [
  { id: 'compound_miter', labelKey: 'geometry.mode.miter' },
  { id: 'slope_pitch', labelKey: 'geometry.mode.slope' },
  { id: 'staircase', labelKey: 'geometry.mode.staircase' },
  { id: 'roof_rafter', labelKey: 'geometry.mode.rafter' },
  { id: 'polygon_arch', labelKey: 'geometry.mode.polygonArch' },
];

export const AdvancedGeometryPage: React.FC<AdvancedGeometryPageProps> = ({ defaultUnit }) => {
  const { t } = useI18n();
  const [mode, setMode] = useState<GeometryToolMode>('compound_miter');
  const [unit, setUnit] = useState<LengthUnit>(defaultUnit);

  // Compound Miter & Bevel
  const [cornerAngleRaw, setCornerAngleRaw] = useState('90');
  const [slopeSpringRaw, setSlopeSpringRaw] = useState('38');

  // Slope & Pitch
  const [slopeRiseRaw, setSlopeRiseRaw] = useState('600');
  const [slopeRunRaw, setSlopeRunRaw] = useState('1200');

  // Staircase
  const [stairTotalRiseRaw, setStairTotalRiseRaw] = useState('2800');
  const [stairTargetRiserRaw, setStairTargetRiserRaw] = useState('175');
  const [stairTreadRunRaw, setStairTreadRunRaw] = useState('260');

  // Roof Rafter
  const [rafterSpanRaw, setRafterSpanRaw] = useState('6000');
  const [rafterRiseRaw, setRafterRiseRaw] = useState('1500');
  const [rafterRidgeRaw, setRafterRidgeRaw] = useState('50');
  const [rafterOverhangRaw, setRafterOverhangRaw] = useState('450');
  const [rafterDepthRaw, setRafterDepthRaw] = useState('150');

  // Polygon & Arch
  const [polySidesRaw, setPolySidesRaw] = useState('6');
  const [polySideLenRaw, setPolySideLenRaw] = useState('350');
  const [archChordRaw, setArchChordRaw] = useState('1000');
  const [archRiseRaw, setArchRiseRaw] = useState('200');

  const miterRes = useMemo(
    () => calculateCompoundMiter(cornerAngleRaw, slopeSpringRaw),
    [cornerAngleRaw, slopeSpringRaw]
  );

  const slopeRes = useMemo(
    () => calculateSlopePitch(slopeRiseRaw, slopeRunRaw, unit),
    [slopeRiseRaw, slopeRunRaw, unit]
  );

  const stairRes = useMemo(
    () => calculateStaircase(stairTotalRiseRaw, stairTargetRiserRaw, stairTreadRunRaw, unit),
    [stairTotalRiseRaw, stairTargetRiserRaw, stairTreadRunRaw, unit]
  );

  const rafterRes = useMemo(
    () =>
      calculateRoofRafter(
        rafterSpanRaw,
        rafterRiseRaw,
        rafterRidgeRaw,
        rafterOverhangRaw,
        rafterDepthRaw,
        unit
      ),
    [rafterSpanRaw, rafterRiseRaw, rafterRidgeRaw, rafterOverhangRaw, rafterDepthRaw, unit]
  );

  const polyRes = useMemo(
    () =>
      calculatePolygonAndArch(
        Number(polySidesRaw) || 4,
        polySideLenRaw,
        archChordRaw,
        archRiseRaw,
        unit
      ),
    [polySidesRaw, polySideLenRaw, archChordRaw, archRiseRaw, unit]
  );

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('geometry.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('geometry.subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-4 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] whitespace-nowrap"
        >
          <Printer className="h-4 w-4" />
          <span>Print Layout</span>
        </button>
      </div>

      {/* Mode Switcher */}
      <div
        className="no-print flex flex-wrap gap-1.5 rounded-2xl border border-[#E5DDD2] bg-[#F3ECE2] p-1.5"
        role="tablist"
        aria-label="Geometry calculator mode"
      >
        {GEOMETRY_MODES.map((gm) => {
          const active = mode === gm.id;
          return (
            <button
              key={gm.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(gm.id)}
              className={`min-h-[40px] flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                active ? 'bg-[#231F1D] text-white shadow-sm' : 'text-[#4A2E17] hover:bg-white/70'
              }`}
            >
              {t(gm.labelKey)}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Input Form Column */}
        <section className="no-print space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5">
          {mode !== 'compound_miter' && (
            <div>
              <label htmlFor="adv-geom-unit" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('measure.unit')}
              </label>
              <select
                id="adv-geom-unit"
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
          )}

          {mode === 'compound_miter' && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Compound Miter &amp; Bevel Angles
              </h3>
              <p className="text-xs text-[#5C524A]">
                For crown molding spring angles, tapered boxes, and splayed frame corners.
              </p>
              <NumericUnitInput
                id="gm-corner"
                label="Wall / Corner Angle (90° Square)"
                value={cornerAngleRaw}
                onChange={setCornerAngleRaw}
                unitLabel="deg"
              />
              <NumericUnitInput
                id="gm-spring"
                label="Slope / Crown Spring Angle (0° = Flat)"
                value={slopeSpringRaw}
                onChange={setSlopeSpringRaw}
                unitLabel="deg"
              />
            </div>
          )}

          {mode === 'slope_pitch' && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Slope, Pitch &amp; Diagonal Triangle
              </h3>
              <NumericUnitInput
                id="gm-slope-rise"
                label="Vertical Rise"
                value={slopeRiseRaw}
                onChange={setSlopeRiseRaw}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="gm-slope-run"
                label="Horizontal Run"
                value={slopeRunRaw}
                onChange={setSlopeRunRaw}
                unitLabel={unit}
              />
            </div>
          )}

          {mode === 'staircase' && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Staircase Stringer Dimensions
              </h3>
              <NumericUnitInput
                id="gm-stair-rise"
                label="Total Floor-to-Floor Rise"
                value={stairTotalRiseRaw}
                onChange={setStairTotalRiseRaw}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="gm-stair-target"
                label="Target Riser Height (~175 mm)"
                value={stairTargetRiserRaw}
                onChange={setStairTargetRiserRaw}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="gm-stair-tread"
                label="Tread Run Depth (~260 mm)"
                value={stairTreadRunRaw}
                onChange={setStairTreadRunRaw}
                unitLabel={unit}
              />
            </div>
          )}

          {mode === 'roof_rafter' && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Common Roof Rafter &amp; Birdsmouth
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <NumericUnitInput
                  id="gm-raf-span"
                  label="Building Total Span"
                  value={rafterSpanRaw}
                  onChange={setRafterSpanRaw}
                  unitLabel={unit}
                />
                <NumericUnitInput
                  id="gm-raf-rise"
                  label="Roof Rise (Peak Height)"
                  value={rafterRiseRaw}
                  onChange={setRafterRiseRaw}
                  unitLabel={unit}
                />
                <NumericUnitInput
                  id="gm-raf-ridge"
                  label="Ridge Board Thickness"
                  value={rafterRidgeRaw}
                  onChange={setRafterRidgeRaw}
                  unitLabel={unit}
                />
                <NumericUnitInput
                  id="gm-raf-overhang"
                  label="Eave Overhang (Horiz.)"
                  value={rafterOverhangRaw}
                  onChange={setRafterOverhangRaw}
                  unitLabel={unit}
                />
              </div>
              <NumericUnitInput
                id="gm-raf-depth"
                label="Rafter Timber Depth"
                value={rafterDepthRaw}
                onChange={setRafterDepthRaw}
                unitLabel={unit}
              />
            </div>
          )}

          {mode === 'polygon_arch' && (
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Polygons &amp; Curved Arch Radius
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <NumericUnitInput
                  id="gm-poly-sides"
                  label="Polygon Sides"
                  value={polySidesRaw}
                  onChange={setPolySidesRaw}
                  unitLabel="sides"
                  step="1"
                />
                <NumericUnitInput
                  id="gm-poly-side-len"
                  label="Side Length"
                  value={polySideLenRaw}
                  onChange={setPolySideLenRaw}
                  unitLabel={unit}
                />
                <NumericUnitInput
                  id="gm-arch-chord"
                  label="Arch Chord Width"
                  value={archChordRaw}
                  onChange={setArchChordRaw}
                  unitLabel={unit}
                />
                <NumericUnitInput
                  id="gm-arch-rise"
                  label="Arch Spring Rise"
                  value={archRiseRaw}
                  onChange={setArchRiseRaw}
                  unitLabel={unit}
                />
              </div>
            </div>
          )}
        </section>

        {/* Results + Technical SVG Visualizer */}
        <section className="print-surface rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5 lg:col-span-7">
          {mode === 'compound_miter' && (
            <>
              <svg viewBox="0 0 520 200" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Compound miter and bevel diagram">
                <polygon points="120,155 245,45 400,45 275,155" fill="#EFE5D8" stroke="#6B4423" strokeWidth="2" />
                <line x1="120" y1="155" x2="400" y2="155" stroke="#A39280" strokeDasharray="6 4" strokeWidth="1.5" />
                <text x="260" y="28" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                  Compound Saw Setting (Corner {miterRes.cornerAngleDeg}° · Tilt {miterRes.slopeOrSpringDeg}°)
                </text>
                <text x="260" y="184" textAnchor="middle" fill="#4A2E17" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  Miter: {miterRes.compoundMiterSawDeg}° · Bevel: {miterRes.compoundBevelDeg}°
                </text>
              </svg>
              {!miterRes.valid ? (
                <p className="text-sm text-amber-800">{miterRes.error}</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#231F1D] p-4 text-white">
                    <p className="text-xs text-[#C4B7A6]">Saw Miter Setting</p>
                    <p className="font-mono-num mt-1 text-2xl font-bold text-[#F59E0B]">
                      {miterRes.compoundMiterSawDeg}°
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
                    <p className="text-xs text-[#5C524A]">Saw Blade Bevel Tilt</p>
                    <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                      {miterRes.compoundBevelDeg}°
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
                    <p className="text-xs text-[#5C524A]">Flat Miter (0° Slope)</p>
                    <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                      {miterRes.flatMiterDeg}°
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'slope_pitch' && (
            <>
              <svg viewBox="0 0 520 200" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Slope rise and run diagram">
                <polygon points="100,165 410,165 410,55" fill="#D97706" fillOpacity="0.18" stroke="#6B4423" strokeWidth="2.5" />
                <text x="255" y="184" textAnchor="middle" fill="#231F1D" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  Run: {formatMmInUnit(slopeRes.runMm, unit)}
                </text>
                <text x="422" y="112" fill="#231F1D" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  Rise: {formatMmInUnit(slopeRes.riseMm, unit)}
                </text>
                <text x="235" y="96" textAnchor="middle" fill="#B45309" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                  Slope: {formatMmInUnit(slopeRes.hypotenuseMm, unit)} ({slopeRes.angleDeg}°)
                </text>
              </svg>
              {slopeRes.valid && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#231F1D] p-3.5 text-white">
                    <p className="text-xs text-[#C4B7A6]">Slope Angle</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-[#F59E0B]">
                      {slopeRes.angleDeg}°
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Diagonal Length</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMmInUnit(slopeRes.hypotenuseMm, unit)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Roof Pitch (X:12)</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {slopeRes.pitchPer12} : 12
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Grade Percent</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {slopeRes.gradePercent}%
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'staircase' && (
            <>
              <svg viewBox="0 0 520 210" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Staircase stringer diagram">
                {stairRes.valid && (() => {
                  const steps = Math.min(12, Math.max(2, stairRes.stepCount));
                  const startX = 65;
                  const startY = 175;
                  const dx = 360 / steps;
                  const dy = 130 / steps;
                  let path = `M ${startX} ${startY}`;
                  for (let i = 0; i < steps; i++) {
                    const x = startX + i * dx;
                    const y = startY - i * dy;
                    path += ` V ${y - dy} H ${x + dx}`;
                  }
                  path += ` V ${startY} Z`;
                  return (
                    <>
                      <path d={path} fill="#EFE5D8" stroke="#4A2E17" strokeWidth="2" />
                      <line x1={startX} y1={startY} x2={startX + 360} y2={startY - 130} stroke="#D97706" strokeWidth="2.5" strokeDasharray="6 4" />
                      <text x="260" y="24" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                        Stair Stringer · {stairRes.stepCount} Risers · Pitch {stairRes.pitchAngleDeg}°
                      </text>
                      <text x="260" y="198" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
                        Total Run: {formatMmInUnit(stairRes.totalRunMm, unit)} · Stringer Board: {formatMmInUnit(stairRes.stringerLengthMm, unit)}
                      </text>
                    </>
                  );
                })()}
              </svg>
              {stairRes.valid && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#231F1D] p-3.5 text-white">
                    <p className="text-xs text-[#C4B7A6]">Steps &amp; Actual Riser</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-[#F59E0B]">
                      {stairRes.stepCount} steps
                    </p>
                    <p className="font-mono-num text-xs text-[#D6CBC0]">
                      {formatMeasure(stairRes.actualRiserMm, 2)} mm/riser
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Stringer Length</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMmInUnit(stairRes.stringerLengthMm, unit)}
                    </p>
                    <p className="font-mono-num text-xs text-[#5C524A]">
                      Total Run: {formatMmInUnit(stairRes.totalRunMm, unit)}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Ergonomic Check (2R + T)</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {stairRes.comfortValueMm} mm
                    </p>
                    <p className="text-xs font-semibold text-[#6B4423]">
                      {stairRes.comfortStatus === 'optimal'
                        ? 'Optimal stride comfort'
                        : stairRes.comfortStatus === 'steep'
                          ? 'Steep — increase tread or risers'
                          : 'Shallow — reduce tread run'}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'roof_rafter' && (
            <>
              <svg viewBox="0 0 520 205" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Roof rafter geometry diagram">
                <polygon points="85,155 260,52 435,155" fill="#EFE5D8" stroke="#6B4423" strokeWidth="2.5" />
                <line x1="260" y1="52" x2="260" y2="155" stroke="#A39280" strokeDasharray="5 4" strokeWidth="1.5" />
                <line x1="260" y1="52" x2="465" y2="173" stroke="#D97706" strokeWidth="4" />
                <text x="260" y="26" textAnchor="middle" fill="#231F1D" fontSize="13" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                  Common Roof Rafter · Pitch {rafterRes.pitchDeg}° (Plumb Cut {rafterRes.plumbCutDeg}°)
                </text>
                <text x="260" y="190" textAnchor="middle" fill="#5C524A" fontSize="11" fontFamily="JetBrains Mono, monospace">
                  Total Rafter Length (incl. overhang): {formatMmInUnit(rafterRes.totalRafterLengthMm, unit)}
                </text>
              </svg>
              {rafterRes.valid && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#231F1D] p-3.5 text-white">
                    <p className="text-xs text-[#C4B7A6]">Total Rafter Cut</p>
                    <p className="font-mono-num mt-1 text-lg font-bold text-[#F59E0B]">
                      {formatMmInUnit(rafterRes.totalRafterLengthMm, unit)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Seat / Plumb Angles</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {rafterRes.seatCutDeg}° / {rafterRes.plumbCutDeg}°
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Wall-to-Ridge Run</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMmInUnit(rafterRes.effectiveRunMm, unit)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Max Safe Birdsmouth</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMeasure(rafterRes.recommendedBirdsmouthDepthMm, 1)} mm
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'polygon_arch' && (
            <>
              <svg viewBox="0 0 520 205" className="w-full h-auto block rounded-xl border border-[#D0C3B4] bg-[#FAF7F2]" role="img" aria-label="Polygon and circular arch diagram">
                {polyRes.valid && (() => {
                  const n = Math.max(3, Math.min(20, polyRes.sides));
                  const cx = 140;
                  const cy = 110;
                  const r = 64;
                  const pts = Array.from({ length: n }, (_, i) => {
                    const ang = (2 * Math.PI * i) / n - Math.PI / 2;
                    return `${cx + r * Math.cos(ang)},${cy + r * Math.sin(ang)}`;
                  }).join(' ');
                  return (
                    <>
                      <polygon points={pts} fill="#EFE5D8" stroke="#4A2E17" strokeWidth="2.5" />
                      <path d="M 275 155 Q 375 38 475 155 Z" fill="#D97706" fillOpacity="0.22" stroke="#B45309" strokeWidth="2.5" />
                      <line x1="275" y1="155" x2="475" y2="155" stroke="#4A2E17" strokeWidth="2" />
                      <text x="140" y="26" textAnchor="middle" fill="#231F1D" fontSize="12" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                        {n}-Sided Polygon (Miter {polyRes.miterCutAngleDeg}°)
                      </text>
                      <text x="375" y="26" textAnchor="middle" fill="#231F1D" fontSize="12" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
                        Arch Radius {formatMmInUnit(polyRes.archRadiusMm, unit)}
                      </text>
                    </>
                  );
                })()}
              </svg>
              {polyRes.valid && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#231F1D] p-3.5 text-white">
                    <p className="text-xs text-[#C4B7A6]">Polygon Miter Cut</p>
                    <p className="font-mono-num mt-1 text-xl font-bold text-[#F59E0B]">
                      {polyRes.miterCutAngleDeg}°
                    </p>
                    <p className="text-[11px] text-[#D6CBC0]">Interior {polyRes.interiorCornerDeg}°</p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Polygon Outer Radius</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMmInUnit(polyRes.circumRadiusMm, unit)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Arch Swing Radius</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMmInUnit(polyRes.archRadiusMm, unit)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5">
                    <p className="text-xs text-[#5C524A]">Arch Arc Length</p>
                    <p className="font-mono-num mt-1 text-base font-bold text-[#231F1D]">
                      {formatMmInUnit(polyRes.arcLengthMm, unit)}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
