import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  ClipboardList,
  LayoutGrid,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type {
  CutList,
  FurnitureType,
  LengthUnit,
  MaterialPreset,
  MeasurementRecord,
  Project,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { createId } from '../hooks/useWorkshopStore';
import { NumericUnitInput } from '../components/NumericUnitInput';
import { FurnitureBlueprintSvg } from '../components/FurnitureBlueprintSvg';
import { calculateGeometry } from '../calculations/geometry';
import {
  buildFurniturePlan,
  convertPlannedPartsToCutParts,
  getDefaultPlanSpec,
  type FurniturePlanSpec,
} from '../calculations/dimensionPlanner';
import {
  LENGTH_UNITS,
  formatMeasure,
  fromMm,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
  toMm,
} from '../calculations/units';

interface PlannerPageProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  presets: MaterialPreset[];
  projects: Project[];
  onSaveMeasurement: (record: MeasurementRecord) => Promise<void>;
  onSendToCutList: (cutList: CutList) => Promise<void>;
  onSendToOptimizer: (cutList: CutList) => void;
}

const FURNITURE_TYPES: FurnitureType[] = [
  'wardrobe',
  'cupboard',
  'table',
  'bed',
  'door',
  'custom',
];

export const PlannerPage: React.FC<PlannerPageProps> = ({
  defaultUnit,
  defaultWastage,
  presets,
  projects,
  onSaveMeasurement,
  onSendToCutList,
  onSendToOptimizer,
}) => {
  const { t } = useI18n();

  const [unit, setUnit] = useState<LengthUnit>(defaultUnit);
  const [spec, setSpec] = useState<FurniturePlanSpec>(() => getDefaultPlanSpec('wardrobe'));
  const [projectId, setProjectId] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleSelectFurnitureType = (type: FurnitureType) => {
    setSpec(getDefaultPlanSpec(type));
    setFeedback('');
  };

  const toInputDisplay = (mmVal: number): string => {
    const converted = fromMm(mmVal, unit);
    const decimals = unit === 'mm' ? 1 : unit === 'cm' ? 2 : 3;
    return String(Number(converted.toFixed(decimals)));
  };

  const updateMmField = (field: keyof FurniturePlanSpec, raw: string, allowZero = false) => {
    const parsed = allowZero ? parseNonNegativeNumber(raw) : parseStrictPositiveNumber(raw);
    if (parsed === null) return;
    setSpec((prev) => ({
      ...prev,
      [field]: toMm(parsed, unit),
    }));
  };

  const updateIntField = (field: keyof FurniturePlanSpec, raw: string, min = 0, max = 12) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    const clamped = Math.max(min, Math.min(max, Math.round(num)));
    setSpec((prev) => ({
      ...prev,
      [field]: clamped,
    }));
  };

  const plan = useMemo(() => buildFurniturePlan(spec), [spec]);

  const formatInUnit = (mmVal: number | null) => {
    if (mmVal === null) return '—';
    const dec = unit === 'mm' ? 1 : unit === 'cm' ? 1 : 2;
    return `${formatMeasure(fromMm(mmVal, unit), dec)} ${unit}`;
  };

  const buildCutListPayload = (sheetOnly = false): CutList => {
    const now = new Date().toISOString();
    const filteredParts = sheetOnly
      ? plan.parts.filter((p) => p.materialCategory !== 'timber')
      : plan.parts;
    const finalParts = filteredParts.length > 0 ? filteredParts : plan.parts;

    return {
      id: createId('cut'),
      projectId: projectId || null,
      title: spec.title.trim() || `${t(`projects.furniture.${spec.furnitureType}`)} Plan`,
      wastagePercent: defaultWastage,
      parts: convertPlannedPartsToCutParts(finalParts, unit, presets, createId),
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSaveOverallMeasurement = async () => {
    if (!plan.valid) return;
    const lengthVal = fromMm(plan.summary.overallWidthMm, unit);
    const widthVal = fromMm(plan.summary.overallDepthMm, unit);
    const heightVal = fromMm(plan.summary.overallHeightMm, unit);
    const geom = calculateGeometry({
      lengthRaw: lengthVal,
      widthRaw: widthVal,
      heightRaw: heightVal,
      unit,
    });
    if (!geom.valid) return;

    await onSaveMeasurement({
      id: createId('meas'),
      projectId: projectId || null,
      label: spec.title.trim() || t(`projects.furniture.${spec.furnitureType}`),
      mode: 'dimensions',
      inputUnit: unit,
      lengthInput: lengthVal,
      widthInput: widthVal,
      heightInput: heightVal,
      areaSqMm: geom.areaSqMm,
      perimeterMm: geom.perimeterMm,
      volumeCuMm: geom.volumeCuMm,
      diagonal2dMm: geom.diagonal2dMm,
      diagonal3dMm: geom.diagonal3dMm,
      createdAt: new Date().toISOString(),
    });
    setFeedback(t('common.saved'));
    setTimeout(() => setFeedback(''), 2500);
  };

  const isCarcass =
    spec.furnitureType === 'wardrobe' ||
    spec.furnitureType === 'cupboard' ||
    spec.furnitureType === 'custom';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('planner.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('planner.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <label htmlFor="planner-unit" className="text-xs font-semibold text-[#5C524A]">
              {t('measure.unit')}:
            </label>
            <select
              id="planner-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as LengthUnit)}
              className="min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm font-semibold text-[#231F1D]"
            >
              {LENGTH_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={!plan.valid}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t('planner.printDiagram')}</span>
          </button>
        </div>
      </div>

      {/* Furniture Type Selector */}
      <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-4">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {FURNITURE_TYPES.map((fType) => {
            const active = spec.furnitureType === fType;
            return (
              <button
                key={fType}
                type="button"
                onClick={() => handleSelectFurnitureType(fType)}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[#D97706] bg-[#D97706] text-white'
                    : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#231F1D] hover:border-[#6B4423]'
                }`}
              >
                {t(`projects.furniture.${fType}`)}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Dimension Inputs + Live Scaled Blueprint */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <section className="no-print space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              {t('planner.dimensionsHeading')}
            </h3>
            <button
              type="button"
              onClick={() => handleSelectFurnitureType(spec.furnitureType)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#4A2E17] hover:bg-[#F3ECE2]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('planner.reset')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <label htmlFor="planner-title" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('planner.planName')}
              </label>
              <input
                id="planner-title"
                type="text"
                value={spec.title}
                onChange={(e) => setSpec((prev) => ({ ...prev, title: e.target.value }))}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm text-[#231F1D]"
              />
            </div>

            <div>
              <label htmlFor="planner-project" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('measure.projectLink')}
              </label>
              <select
                id="planner-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
              >
                <option value="">{t('measure.noProject')}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericUnitInput
              id="plan-width"
              label={spec.furnitureType === 'table' ? t('measure.length') : t('measure.width')}
              value={toInputDisplay(spec.widthMm)}
              onChange={(v) => updateMmField('widthMm', v)}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="plan-height"
              label={
                spec.furnitureType === 'bed'
                  ? t('planner.railHeight')
                  : t('measure.height').replace(/\s*\([^)]*\)/, '')
              }
              value={toInputDisplay(spec.heightMm)}
              onChange={(v) => updateMmField('heightMm', v)}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="plan-depth"
              label={
                spec.furnitureType === 'bed'
                  ? t('planner.mattressLength')
                  : spec.furnitureType === 'table'
                  ? t('measure.width')
                  : t('planner.depth')
              }
              value={toInputDisplay(spec.depthMm)}
              onChange={(v) => updateMmField('depthMm', v)}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="plan-thickness"
              label={
                spec.furnitureType === 'door'
                  ? t('planner.frameThickness')
                  : t('cutlist.thickness')
              }
              value={toInputDisplay(spec.boardThicknessMm)}
              onChange={(v) => updateMmField('boardThicknessMm', v)}
              unitLabel={unit}
            />
          </div>

          {isCarcass && (
            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="plan-plinth"
                label={t('planner.plinth')}
                value={toInputDisplay(spec.plinthHeightMm)}
                onChange={(v) => updateMmField('plinthHeightMm', v, true)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-back"
                label={t('planner.backThickness')}
                value={toInputDisplay(spec.backThicknessMm)}
                onChange={(v) => updateMmField('backThicknessMm', v, true)}
                unitLabel={unit}
              />
              <div>
                <label htmlFor="plan-doors" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('planner.doors')}
                </label>
                <select
                  id="plan-doors"
                  value={spec.doorsCount}
                  onChange={(e) => updateIntField('doorsCount', e.target.value, 0, 4)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                >
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? 'Open (No Doors)' : `${n} Doors`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="plan-dividers" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('planner.dividers')}
                </label>
                <select
                  id="plan-dividers"
                  value={spec.dividersCount}
                  onChange={(e) => updateIntField('dividersCount', e.target.value, 0, 3)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                >
                  {[0, 1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {n} ({n + 1} {n + 1 === 1 ? 'Bay' : 'Bays'})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="plan-shelves" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('planner.shelvesPerBay')}
                </label>
                <input
                  id="plan-shelves"
                  type="number"
                  min={0}
                  max={8}
                  value={spec.shelvesCount}
                  onChange={(e) => updateIntField('shelvesCount', e.target.value, 0, 8)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
                />
              </div>
              <div>
                <label htmlFor="plan-drawers" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('planner.drawers')}
                </label>
                <select
                  id="plan-drawers"
                  value={spec.drawersCount}
                  onChange={(e) => updateIntField('drawersCount', e.target.value, 0, 4)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                >
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {spec.furnitureType === 'table' && (
            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="plan-leg"
                label={t('planner.legSize')}
                value={toInputDisplay(spec.legSizeMm)}
                onChange={(v) => updateMmField('legSizeMm', v)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-apron"
                label={t('planner.apronHeight')}
                value={toInputDisplay(spec.apronHeightMm)}
                onChange={(v) => updateMmField('apronHeightMm', v)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-overhang"
                label={t('planner.overhang')}
                value={toInputDisplay(spec.overhangMm)}
                onChange={(v) => updateMmField('overhangMm', v, true)}
                unitLabel={unit}
              />
            </div>
          )}

          {spec.furnitureType === 'bed' && (
            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="plan-headboard"
                label={t('planner.headboardHeight')}
                value={toInputDisplay(spec.headboardHeightMm)}
                onChange={(v) => updateMmField('headboardHeightMm', v)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-footboard"
                label={t('planner.footboardHeight')}
                value={toInputDisplay(spec.footboardHeightMm)}
                onChange={(v) => updateMmField('footboardHeightMm', v)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-post"
                label={t('planner.postSize')}
                value={toInputDisplay(spec.legSizeMm)}
                onChange={(v) => updateMmField('legSizeMm', v)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-bedrail"
                label={t('planner.railDepth')}
                value={toInputDisplay(spec.apronHeightMm)}
                onChange={(v) => updateMmField('apronHeightMm', v)}
                unitLabel={unit}
              />
            </div>
          )}

          {spec.furnitureType === 'door' && (
            <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
              <NumericUnitInput
                id="plan-leaf-t"
                label={t('planner.leafThickness')}
                value={toInputDisplay(spec.apronHeightMm)}
                onChange={(v) => updateMmField('apronHeightMm', v)}
                unitLabel={unit}
              />
              <NumericUnitInput
                id="plan-door-gap"
                label={t('planner.clearanceGap')}
                value={toInputDisplay(spec.doorGapMm)}
                onChange={(v) => updateMmField('doorGapMm', v)}
                unitLabel={unit}
              />
              <div>
                <label htmlFor="plan-door-panels" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('planner.doorPanels')}
                </label>
                <select
                  id="plan-door-panels"
                  value={spec.shelvesCount}
                  onChange={(e) => updateIntField('shelvesCount', e.target.value, 1, 4)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {/* Scaled Technical Diagrams & Key Specs Column */}
        <section className="print-surface space-y-5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-8">
          <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-[#231F1D]">
                {spec.title || t(`projects.furniture.${spec.furnitureType}`)}
              </h3>
              <p className="font-mono-num text-xs text-[#5C524A]">
                {formatInUnit(plan.summary.overallWidthMm)} ×{' '}
                {formatInUnit(plan.summary.overallDepthMm)} ×{' '}
                {formatInUnit(plan.summary.overallHeightMm)} ({Math.round(plan.summary.overallWidthMm)} ×{' '}
                {Math.round(plan.summary.overallDepthMm)} × {Math.round(plan.summary.overallHeightMm)} mm)
              </p>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveOverallMeasurement()}
                disabled={!plan.valid}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>{t('planner.saveMeasurement')}</span>
              </button>
              <button
                type="button"
                onClick={() => onSendToOptimizer(buildCutListPayload(true))}
                disabled={!plan.valid}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3A332E] disabled:opacity-50"
              >
                <LayoutGrid className="h-4 w-4" />
                <span>{t('cutlist.optimiseSheets')}</span>
              </button>
              <button
                type="button"
                onClick={() => void onSendToCutList(buildCutListPayload(false))}
                disabled={!plan.valid}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
              >
                <ClipboardList className="h-4 w-4" />
                <span>{t('planner.sendToCutList')}</span>
              </button>
            </div>
          </div>

          {feedback && (
            <p role="status" className="no-print text-xs font-semibold text-emerald-700">
              {feedback}
            </p>
          )}

          {!plan.valid ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
              <ul className="list-disc pl-4 space-y-1">
                {plan.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {/* Key Clearances Strip */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                  <p className="text-[11px] font-medium text-[#5C524A]">
                    {t('planner.internalWidth')}
                  </p>
                  <p className="font-mono-num mt-0.5 text-sm font-bold text-[#231F1D]">
                    {formatInUnit(plan.summary.internalWidthMm)}
                  </p>
                </div>
                {plan.summary.bayWidthMm !== null && (
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">
                      {t('planner.bayWidth')}
                    </p>
                    <p className="font-mono-num mt-0.5 text-sm font-bold text-[#231F1D]">
                      {formatInUnit(plan.summary.bayWidthMm)}
                    </p>
                  </div>
                )}
                {plan.summary.shelfClearGapMm !== null && (
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">
                      {t('planner.shelfGap')}
                    </p>
                    <p className="font-mono-num mt-0.5 text-sm font-bold text-[#B45309]">
                      {formatInUnit(plan.summary.shelfClearGapMm)}
                    </p>
                  </div>
                )}
                {plan.summary.doorLeafWidthMm !== null && (
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">
                      {t('planner.doorLeafSize')}
                    </p>
                    <p className="font-mono-num mt-0.5 text-sm font-bold text-[#231F1D]">
                      {formatInUnit(plan.summary.doorLeafWidthMm)} ×{' '}
                      {formatInUnit(plan.summary.doorLeafHeightMm)}
                    </p>
                  </div>
                )}
                {plan.summary.underClearanceMm !== null &&
                  plan.summary.doorLeafWidthMm === null && (
                    <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                      <p className="text-[11px] font-medium text-[#5C524A]">
                        {t('planner.underClearance')}
                      </p>
                      <p className="font-mono-num mt-0.5 text-sm font-bold text-[#B45309]">
                        {formatInUnit(plan.summary.underClearanceMm)}
                      </p>
                    </div>
                  )}
              </div>

              {/* Scaled Orthographic Diagrams */}
              <div
                className={`grid grid-cols-1 gap-4 ${
                  plan.views.length > 1 ? 'xl:grid-cols-2' : ''
                }`}
              >
                {plan.views.map((view) => (
                  <FurnitureBlueprintSvg
                    key={view.id}
                    view={view}
                    displayUnit={unit}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Derived Component Dimensions Table */}
      {plan.valid && plan.parts.length > 0 && (
        <section className="print-surface rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                {t('planner.derivedParts')} ({plan.parts.reduce((s, p) => s + p.quantity, 0)} pcs)
              </h3>
              <p className="text-xs text-[#5C524A]">{t('planner.derivedPartsSub')}</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E5DDD2] text-xs font-semibold text-[#5C524A]">
                  <th className="py-2 pr-3">{t('cutlist.partName')}</th>
                  <th className="py-2 px-3 text-right">{t('measure.length')} ({unit})</th>
                  <th className="py-2 px-3 text-right">{t('measure.width')} ({unit})</th>
                  <th className="py-2 px-3 text-right">{t('cutlist.thickness')} ({unit})</th>
                  <th className="py-2 px-3 text-right">{t('materials.quantity')}</th>
                  <th className="py-2 pl-3">{t('projects.description')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {plan.parts.map((part) => (
                  <tr key={part.id}>
                    <td className="py-2.5 pr-3 font-medium text-[#231F1D]">{part.name}</td>
                    <td className="font-mono-num py-2.5 px-3 text-right text-[#231F1D]">
                      {formatMeasure(fromMm(part.lengthMm, unit), unit === 'mm' ? 1 : 2)} {unit}
                    </td>
                    <td className="font-mono-num py-2.5 px-3 text-right text-[#231F1D]">
                      {formatMeasure(fromMm(part.widthMm, unit), unit === 'mm' ? 1 : 2)} {unit}
                    </td>
                    <td className="font-mono-num py-2.5 px-3 text-right text-[#5C524A]">
                      {formatMeasure(fromMm(part.thicknessMm, unit), unit === 'mm' ? 1 : 2)} {unit}
                    </td>
                    <td className="font-mono-num py-2.5 px-3 text-right font-bold text-[#231F1D]">
                      {part.quantity}
                    </td>
                    <td className="py-2.5 pl-3 text-xs text-[#5C524A]">{part.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
