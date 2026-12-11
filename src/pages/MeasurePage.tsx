import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  Check,
  ClipboardList,
  Copy,
  Layers,
  Mic,
  RotateCcw,
  Ruler,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CutList,
  LengthUnit,
  MaterialPreset,
  MeasurementRecord,
  Project,
  VoiceMeasurementEntry,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import { VoiceMeasurementPanel } from '../components/VoiceMeasurementPanel';
import { calculateGeometry } from '../calculations/geometry';
import {
  LENGTH_UNITS,
  convertAllUnits,
  convertLength,
  feetAndInchesToMm,
  formatFeetAndInchesBreakdown,
  formatMeasure,
  fromMm,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
  toMm,
} from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface MeasurePageProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  projects: Project[];
  presets: MaterialPreset[];
  measurements: MeasurementRecord[];
  initialMeasurement?: MeasurementRecord | null;
  onClearInitialMeasurement?: () => void;
  onSaveMeasurement: (record: MeasurementRecord) => Promise<void>;
  onDeleteMeasurement: (id: string) => Promise<void>;
  onSendVoiceEntriesToCutList?: (cutList: CutList) => Promise<void>;
  onSendToMaterials?: (draft: { length: string; width: string; unit: LengthUnit }) => void;
  onAddToCutList?: (draft: { name: string; length: number; width: number; unit: LengthUnit }) => void;
}

const CONVERTER_QUICK_PRESETS: { label: string; value: string; unit: LengthUnit }[] = [
  { label: '1 in', value: '1', unit: 'in' },
  { label: '4 ft', value: '4', unit: 'ft' },
  { label: '6 ft', value: '6', unit: 'ft' },
  { label: '8 ft', value: '8', unit: 'ft' },
  { label: '1000 mm', value: '1000', unit: 'mm' },
  { label: '2440 mm', value: '2440', unit: 'mm' },
];

export const MeasurePage: React.FC<MeasurePageProps> = ({
  defaultUnit,
  defaultWastage,
  projects,
  presets,
  measurements,
  initialMeasurement,
  onClearInitialMeasurement,
  onSaveMeasurement,
  onDeleteMeasurement,
  onSendVoiceEntriesToCutList,
  onSendToMaterials,
  onAddToCutList,
}) => {
  const { t } = useI18n();
  const [activeMode, setActiveMode] = useState<'dimensions' | 'converter' | 'voice'>('dimensions');

  // Dimensions & Geometry state
  const [unit, setUnit] = useState<LengthUnit>(defaultUnit);
  const [convertOnUnitChange, setConvertOnUnitChange] = useState(false);
  const [lengthInput, setLengthInput] = useState('2400');
  const [widthInput, setWidthInput] = useState('1200');
  const [heightInput, setHeightInput] = useState('750');
  const [label, setLabel] = useState('');
  const [projectId, setProjectId] = useState<string>('');
  const [saveFeedback, setSaveFeedback] = useState<string>('');
  const [saveError, setSaveError] = useState<string>('');

  // Inline ft + in helper in Dimensions mode
  const [showDimFtIn, setShowDimFtIn] = useState(false);
  const [dimFeet, setDimFeet] = useState('');
  const [dimInches, setDimInches] = useState('');
  const [dimFtInError, setDimFtInError] = useState('');

  // Unit Converter state
  const [convValue, setConvValue] = useState('8');
  const [convUnit, setConvUnit] = useState<LengthUnit>('ft');
  const [convLabel, setConvLabel] = useState('');
  const [helperFeet, setHelperFeet] = useState('');
  const [helperInches, setHelperInches] = useState('');
  const [ftInError, setFtInError] = useState('');
  const [copiedUnit, setCopiedUnit] = useState<string | null>(null);
  const [convSaveFeedback, setConvSaveFeedback] = useState('');

  // History filter state
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'dimensions' | 'converter'>('all');

  useEffect(() => {
    if (!initialMeasurement) return;
    if (initialMeasurement.mode === 'converter') {
      setActiveMode('converter');
      setConvUnit(initialMeasurement.inputUnit);
      setConvValue(
        initialMeasurement.lengthInput !== null ? String(initialMeasurement.lengthInput) : ''
      );
      setConvLabel(initialMeasurement.label);
    } else {
      setActiveMode('dimensions');
      setUnit(initialMeasurement.inputUnit);
      setLengthInput(
        initialMeasurement.lengthInput !== null ? String(initialMeasurement.lengthInput) : ''
      );
      setWidthInput(
        initialMeasurement.widthInput !== null ? String(initialMeasurement.widthInput) : ''
      );
      setHeightInput(
        initialMeasurement.heightInput !== null ? String(initialMeasurement.heightInput) : ''
      );
      setLabel(initialMeasurement.label);
      setProjectId(initialMeasurement.projectId ?? '');
    }
    onClearInitialMeasurement?.();
  }, [initialMeasurement, onClearInitialMeasurement]);

  const handleUnitSwitch = (nextUnit: LengthUnit) => {
    if (nextUnit === unit) return;
    if (convertOnUnitChange) {
      const l = parseStrictPositiveNumber(lengthInput);
      const w = parseStrictPositiveNumber(widthInput);
      const h = parseStrictPositiveNumber(heightInput);
      if (l !== null) setLengthInput(String(Number(convertLength(l, unit, nextUnit).toFixed(4))));
      if (w !== null) setWidthInput(String(Number(convertLength(w, unit, nextUnit).toFixed(4))));
      if (h !== null) setHeightInput(String(Number(convertLength(h, unit, nextUnit).toFixed(4))));
    }
    setUnit(nextUnit);
  };

  const applyDimFtInTo = (target: 'length' | 'width' | 'height') => {
    setDimFtInError('');
    const ft = dimFeet.trim() === '' ? 0 : parseNonNegativeNumber(dimFeet);
    const inc = dimInches.trim() === '' ? 0 : parseNonNegativeNumber(dimInches);
    if (ft === null || inc === null || (ft === 0 && inc === 0)) {
      setDimFtInError(t('validation.positiveLength'));
      return;
    }
    const mm = feetAndInchesToMm(ft, inc);
    const converted = String(Number(fromMm(mm, unit).toFixed(4)));
    if (target === 'length') setLengthInput(converted);
    else if (target === 'width') setWidthInput(converted);
    else setHeightInput(converted);
  };

  const geometry = useMemo(
    () =>
      calculateGeometry({
        lengthRaw: lengthInput,
        widthRaw: widthInput,
        heightRaw: heightInput,
        unit,
      }),
    [lengthInput, widthInput, heightInput, unit]
  );

  const parsedConvValue = useMemo(() => parseStrictPositiveNumber(convValue), [convValue]);
  const convertedMap = useMemo(() => {
    if (parsedConvValue === null) return null;
    return convertAllUnits(parsedConvValue, convUnit);
  }, [parsedConvValue, convUnit]);

  const convMm = useMemo(() => {
    if (parsedConvValue === null) return null;
    return toMm(parsedConvValue, convUnit);
  }, [parsedConvValue, convUnit]);

  const feetInchesBreakdown = useMemo(() => {
    if (convMm === null) return null;
    return formatFeetAndInchesBreakdown(convMm);
  }, [convMm]);

  const handleSaveDimensions = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    setSaveFeedback('');

    if (!geometry.valid) {
      setSaveError(t('validation.positiveLength'));
      return;
    }

    const record: MeasurementRecord = {
      id: createId('meas'),
      projectId: projectId || null,
      label:
        label.trim() ||
        `${formatMeasure(Number(lengthInput), 3)} × ${formatMeasure(Number(widthInput), 3)} ${unit}`,
      mode: 'dimensions',
      inputUnit: unit,
      lengthInput: Number(lengthInput),
      widthInput: Number(widthInput),
      heightInput: heightInput.trim() ? Number(heightInput) : null,
      areaSqMm: geometry.areaSqMm,
      perimeterMm: geometry.perimeterMm,
      volumeCuMm: geometry.volumeCuMm,
      diagonal2dMm: geometry.diagonal2dMm,
      diagonal3dMm: geometry.diagonal3dMm,
      createdAt: new Date().toISOString(),
    };

    await onSaveMeasurement(record);
    setLabel('');
    setSaveFeedback(t('common.saved'));
    setTimeout(() => setSaveFeedback(''), 2500);
  };

  const handleSaveConversion = async () => {
    if (parsedConvValue === null || !convertedMap) return;
    const ftLabel = feetInchesBreakdown ? ` (${feetInchesBreakdown.decimalLabel})` : '';
    const record: MeasurementRecord = {
      id: createId('meas'),
      projectId: projectId || null,
      label:
        convLabel.trim() ||
        `${formatMeasure(parsedConvValue, 3)} ${convUnit} = ${formatMeasure(convertedMap.mm, 1)} mm${ftLabel}`,
      mode: 'converter',
      inputUnit: convUnit,
      lengthInput: parsedConvValue,
      widthInput: null,
      heightInput: null,
      areaSqMm: null,
      perimeterMm: null,
      volumeCuMm: null,
      diagonal2dMm: null,
      diagonal3dMm: null,
      createdAt: new Date().toISOString(),
    };
    await onSaveMeasurement(record);
    setConvLabel('');
    setConvSaveFeedback(t('common.saved'));
    setTimeout(() => setConvSaveFeedback(''), 2500);
  };

  const handleApplyFtIn = () => {
    setFtInError('');
    const ft = helperFeet.trim() === '' ? 0 : parseNonNegativeNumber(helperFeet);
    const inc = helperInches.trim() === '' ? 0 : parseNonNegativeNumber(helperInches);
    if (ft === null || inc === null || (ft === 0 && inc === 0)) {
      setFtInError(t('validation.positiveLength'));
      return;
    }
    const mm = feetAndInchesToMm(ft, inc);
    setConvUnit('mm');
    setConvValue(String(Number(mm.toFixed(6))));
  };

  const handleCopyValue = async (key: string, valueText: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(valueText);
      setCopiedUnit(key);
      setTimeout(() => setCopiedUnit(null), 1800);
    }
  };

  const handleLoadHistory = (m: MeasurementRecord) => {
    if (m.mode === 'converter') {
      setActiveMode('converter');
      setConvUnit(m.inputUnit);
      setConvValue(m.lengthInput !== null ? String(m.lengthInput) : '');
      setConvLabel(m.label);
      return;
    }
    setActiveMode('dimensions');
    setUnit(m.inputUnit);
    setLengthInput(m.lengthInput !== null ? String(m.lengthInput) : '');
    setWidthInput(m.widthInput !== null ? String(m.widthInput) : '');
    setHeightInput(m.heightInput !== null ? String(m.heightInput) : '');
    setLabel(m.label);
    setProjectId(m.projectId ?? '');
  };

  const handleApplyVoiceEntry = (entry: VoiceMeasurementEntry) => {
    if (entry.width !== null && entry.width > 0) {
      setUnit(entry.unit);
      setLengthInput(String(entry.length));
      setWidthInput(String(entry.width));
      setHeightInput(entry.height !== null ? String(entry.height) : '');
      setLabel(entry.label);
      setActiveMode('dimensions');
    } else {
      setConvUnit(entry.unit);
      setConvValue(String(entry.length));
      setActiveMode('converter');
    }
  };

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);

  const filteredMeasurements = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return measurements.filter((m) => {
      if (historyFilter !== 'all' && m.mode !== historyFilter) return false;
      if (!q) return true;
      const projName = m.projectId ? (projectMap.get(m.projectId) ?? '').toLowerCase() : '';
      return m.label.toLowerCase().includes(q) || projName.includes(q);
    });
  }, [measurements, historyFilter, historySearch, projectMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('measure.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('measure.subtitle')}</p>
        </div>

        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Measurement mode"
          className="inline-flex flex-wrap rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'dimensions'}
            onClick={() => setActiveMode('dimensions')}
            className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeMode === 'dimensions'
                ? 'bg-[#231F1D] text-white shadow-sm'
                : 'text-[#4A2E17] hover:text-[#231F1D]'
            }`}
          >
            {t('measure.tab.dimensions')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'converter'}
            onClick={() => setActiveMode('converter')}
            className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeMode === 'converter'
                ? 'bg-[#231F1D] text-white shadow-sm'
                : 'text-[#4A2E17] hover:text-[#231F1D]'
            }`}
          >
            {t('measure.tab.converter')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === 'voice'}
            onClick={() => setActiveMode('voice')}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeMode === 'voice'
                ? 'bg-[#D97706] text-white shadow-sm'
                : 'text-[#4A2E17] hover:text-[#231F1D]'
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            <span>{t('measure.tab.voice')}</span>
          </button>
        </div>
      </div>

      {activeMode === 'dimensions' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Input Panel */}
          <form
            onSubmit={handleSaveDimensions}
            className="space-y-5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-6"
          >
            {/* Unit Selector */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="block text-sm font-medium text-[#231F1D]">
                  {t('measure.unit')}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDimFtIn((v) => !v)}
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      showDimFtIn
                        ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                        : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#4A2E17] hover:bg-[#F3ECE2]'
                    }`}
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>{t('measure.ftInToggle')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMode('voice')}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-2.5 py-1 text-xs font-semibold text-[#6B4423] hover:bg-[#FEF3C7]"
                  >
                    <Mic className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>{t('voice.quickBtn')}</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {LENGTH_UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => handleUnitSwitch(u)}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                      unit === u
                        ? 'border-[#D97706] bg-[#D97706] text-white'
                        : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#231F1D] hover:bg-[#F3ECE2]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
              <label className="mt-2.5 flex items-center gap-2 text-xs text-[#5C524A] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={convertOnUnitChange}
                  onChange={(e) => setConvertOnUnitChange(e.target.checked)}
                  className="h-4 w-4 accent-[#D97706] rounded"
                />
                <span>{t('measure.convertCurrent')}</span>
              </label>
            </div>

            {/* Inline Feet + Inches Helper */}
            {showDimFtIn && (
              <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <NumericUnitInput
                    id="dim-helper-feet"
                    label={t('measure.feet')}
                    value={dimFeet}
                    onChange={setDimFeet}
                    unitLabel="ft"
                  />
                  <NumericUnitInput
                    id="dim-helper-inches"
                    label={t('measure.inches')}
                    value={dimInches}
                    onChange={setDimInches}
                    unitLabel="in"
                  />
                </div>
                {dimFtInError && (
                  <p className="text-xs font-medium text-red-700" role="alert">
                    {dimFtInError}
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => applyDimFtInTo('length')}
                    className="min-h-[38px] rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                  >
                    {t('measure.applyToLength')}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDimFtInTo('width')}
                    className="min-h-[38px] rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                  >
                    {t('measure.applyToWidth')}
                  </button>
                  <button
                    type="button"
                    onClick={() => applyDimFtInTo('height')}
                    className="min-h-[38px] rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                  >
                    {t('measure.applyToHeight')}
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericUnitInput
                id="measure-length"
                label={t('measure.length')}
                value={lengthInput}
                onChange={setLengthInput}
                unitLabel={unit}
                error={geometry.errors.length ? t(geometry.errors.length) : undefined}
              />
              <NumericUnitInput
                id="measure-width"
                label={t('measure.width')}
                value={widthInput}
                onChange={setWidthInput}
                unitLabel={unit}
                error={geometry.errors.width ? t(geometry.errors.width) : undefined}
              />
            </div>

            <NumericUnitInput
              id="measure-height"
              label={t('measure.height')}
              value={heightInput}
              onChange={setHeightInput}
              unitLabel={unit}
              placeholder="Optional"
              error={geometry.errors.height ? t(geometry.errors.height) : undefined}
            />

            <div className="grid grid-cols-1 gap-4 border-t border-[#EFE8DE] pt-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="measure-label" className="text-sm font-medium text-[#231F1D]">
                  {t('measure.label')}
                </label>
                <input
                  id="measure-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={t('measure.labelPlaceholder')}
                  className="min-h-[44px] rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-sm text-[#231F1D] placeholder:text-[#A3988C] focus:border-[#D97706] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="measure-project" className="text-sm font-medium text-[#231F1D]">
                  {t('measure.projectLink')}
                </label>
                <select
                  id="measure-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-[#D0C3B4] bg-white px-3 py-2 text-sm text-[#231F1D] focus:border-[#D97706] focus:outline-none"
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

            {saveError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {saveError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={!geometry.valid}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B45309] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>{t('measure.save')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLengthInput('');
                  setWidthInput('');
                  setHeightInput('');
                  setLabel('');
                }}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-4 py-2.5 text-sm font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t('measure.clear')}</span>
              </button>
            </div>
            {saveFeedback && (
              <p className="text-xs font-semibold text-emerald-700" role="status">
                {saveFeedback}
              </p>
            )}
          </form>

          {/* Instant Results Panel */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-5 text-[#FAF7F2]">
              <p className="text-xs font-semibold text-[#F59E0B]">
                {geometry.valid ? `${t('measure.unit')}: ${unit}` : t('validation.positiveLength')}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-[#2E2825] p-4">
                  <p className="text-xs text-[#C4B7A6]">{t('measure.area')}</p>
                  <p className="font-mono-num mt-1 text-2xl font-bold text-white">
                    {geometry.valid ? `${formatMeasure(geometry.areaSqUnit, 4)} ${unit}²` : '—'}
                  </p>
                  {geometry.valid && (
                    <p className="font-mono-num mt-1 text-xs text-[#D6CBC0]">
                      {formatMeasure(geometry.areaSqM, 4)} m² · {formatMeasure(geometry.areaSqFt, 4)} ft²
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#2E2825] p-4">
                  <p className="text-xs text-[#C4B7A6]">{t('measure.perimeter')}</p>
                  <p className="font-mono-num mt-1 text-2xl font-bold text-white">
                    {geometry.valid ? `${formatMeasure(geometry.perimeterUnit, 4)} ${unit}` : '—'}
                  </p>
                  {geometry.valid && (
                    <p className="font-mono-num mt-1 text-xs text-[#D6CBC0]">
                      {formatMeasure(geometry.perimeterMm, 2)} mm ·{' '}
                      {formatMeasure(fromMm(geometry.perimeterMm, 'ft'), 3)} ft
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#2E2825] p-4">
                  <p className="text-xs text-[#C4B7A6]">{t('measure.diagonal2d')}</p>
                  <p className="font-mono-num mt-1 text-2xl font-bold text-[#F59E0B]">
                    {geometry.valid ? `${formatMeasure(geometry.diagonal2dUnit, 4)} ${unit}` : '—'}
                  </p>
                  {geometry.valid && (
                    <p className="font-mono-num mt-1 text-xs text-[#D6CBC0]">
                      {formatMeasure(geometry.diagonal2dMm, 2)} mm
                    </p>
                  )}
                </div>

                <div className="rounded-xl bg-[#2E2825] p-4">
                  <p className="text-xs text-[#C4B7A6]">{t('measure.volume')}</p>
                  <p className="font-mono-num mt-1 text-2xl font-bold text-white">
                    {geometry.valid && geometry.volumeCuM !== null
                      ? `${formatMeasure(geometry.volumeCuM, 4)} m³`
                      : '—'}
                  </p>
                  {geometry.valid && geometry.volumeCuFt !== null && (
                    <p className="font-mono-num mt-1 text-xs text-[#D6CBC0]">
                      {formatMeasure(geometry.volumeCuFt, 4)} ft³
                    </p>
                  )}
                </div>
              </div>

              {geometry.valid && geometry.diagonal3dUnit !== null && (
                <div className="mt-4 flex items-center justify-between rounded-xl border border-[#3E3631] bg-[#2A2421] px-4 py-3">
                  <span className="text-xs font-medium text-[#D6CBC0]">
                    {t('measure.diagonal3d')}
                  </span>
                  <span className="font-mono-num text-base font-bold text-white">
                    {formatMeasure(geometry.diagonal3dUnit, 4)} {unit} (
                    {formatMeasure(geometry.diagonal3dMm ?? 0, 2)} mm)
                  </span>
                </div>
              )}

              {geometry.valid && (
                <p className="mt-3 text-[11px] leading-relaxed text-[#C4B7A6]">
                  {t('measure.diagonalTip')}
                </p>
              )}
            </div>

            {/* Workflow Handoffs to Materials & Cut List */}
            {(onSendToMaterials || onAddToCutList) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {onSendToMaterials && (
                  <button
                    type="button"
                    disabled={!geometry.valid}
                    onClick={() =>
                      onSendToMaterials({
                        length: lengthInput,
                        width: widthInput,
                        unit,
                      })
                    }
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D0C3B4] bg-white px-4 py-2.5 text-xs font-semibold text-[#231F1D] transition-colors hover:border-[#D97706] hover:bg-[#FEF3C7]/40 disabled:opacity-50"
                  >
                    <Layers className="h-4 w-4 text-[#6B4423]" />
                    <span>{t('measure.sendToMaterials')}</span>
                  </button>
                )}
                {onAddToCutList && (
                  <button
                    type="button"
                    disabled={!geometry.valid}
                    onClick={() =>
                      onAddToCutList({
                        name: label.trim() || 'Measured Panel',
                        length: Number(lengthInput),
                        width: Number(widthInput),
                        unit,
                      })
                    }
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#D0C3B4] bg-white px-4 py-2.5 text-xs font-semibold text-[#231F1D] transition-colors hover:border-[#D97706] hover:bg-[#FEF3C7]/40 disabled:opacity-50"
                  >
                    <ClipboardList className="h-4 w-4 text-[#D97706]" />
                    <span>{t('measure.sendToCutList')}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : activeMode === 'converter' ? (
        /* Unit Converter View */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5">
            <h3 className="font-display text-lg font-bold text-[#231F1D]">
              {t('measure.converterTitle')}
            </h3>

            <div>
              <span className="block text-sm font-medium text-[#231F1D] mb-2">
                {t('measure.unit')}
              </span>
              <div className="grid grid-cols-5 gap-2">
                {LENGTH_UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setConvUnit(u)}
                    className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors ${
                      convUnit === u
                        ? 'border-[#D97706] bg-[#D97706] text-white'
                        : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#231F1D] hover:bg-[#F3ECE2]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <NumericUnitInput
              id="converter-input"
              label={t('measure.converterInput')}
              value={convValue}
              onChange={setConvValue}
              unitLabel={convUnit}
              error={
                convValue.trim() !== '' && parsedConvValue === null
                  ? t('validation.positiveLength')
                  : undefined
              }
            />

            {/* Quick Workshop Lengths */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#5C524A]">{t('measure.quickPresets')}</p>
              <div className="flex flex-wrap gap-2">
                {CONVERTER_QUICK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setConvUnit(p.unit);
                      setConvValue(p.value);
                    }}
                    className="font-mono-num min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#231F1D] hover:border-[#D97706] hover:bg-[#FEF3C7]/40"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Compound Feet + Inches Helper */}
            <div className="border-t border-[#EFE8DE] pt-4 space-y-3">
              <p className="text-sm font-semibold text-[#4A2E17]">
                {t('measure.feetInchesHelper')}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <NumericUnitInput
                  id="helper-feet"
                  label={t('measure.feet')}
                  value={helperFeet}
                  onChange={setHelperFeet}
                  unitLabel="ft"
                />
                <NumericUnitInput
                  id="helper-inches"
                  label={t('measure.inches')}
                  value={helperInches}
                  onChange={setHelperInches}
                  unitLabel="in"
                />
              </div>
              {ftInError && (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {ftInError}
                </p>
              )}
              <button
                type="button"
                onClick={handleApplyFtIn}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-[#F3ECE2] px-4 py-2 text-sm font-semibold text-[#231F1D] hover:bg-[#E7DDD0]"
              >
                {t('measure.applyFtIn')}
              </button>
            </div>
          </div>

          {/* All 5 Converted Outputs + Feet & Inches Tape Readout + Save */}
          <div className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5C524A]">{t('measure.tapToCopy')}</p>
              {copiedUnit && (
                <span className="text-xs font-semibold text-emerald-700" role="status">
                  {t('common.copied')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {LENGTH_UNITS.map((u) => {
                const formattedVal = convertedMap ? formatMeasure(convertedMap[u], 5) : '—';
                const copyStr = `${formattedVal} ${u}`;
                const isCopied = copiedUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    disabled={!convertedMap}
                    onClick={() => void handleCopyValue(u, copyStr)}
                    className={`flex min-h-[76px] items-center justify-between rounded-xl border p-4 text-left transition-colors ${
                      u === convUnit
                        ? 'border-[#D97706] bg-[#FEF3C7]/40'
                        : 'border-[#E5DDD2] bg-[#FAF7F2] hover:border-[#D97706]'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#5C524A]">{u.toUpperCase()}</p>
                      <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                        {formattedVal}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[#6B4423]">
                      <span className="text-sm font-bold">{u}</span>
                      {isCopied ? (
                        <Check className="h-4 w-4 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 opacity-60" />
                      )}
                    </div>
                  </button>
                );
              })}

              {/* Compound Feet + Inches & Tape Fraction Readout */}
              <button
                type="button"
                disabled={!feetInchesBreakdown}
                onClick={() =>
                  feetInchesBreakdown &&
                  void handleCopyValue('ftin', feetInchesBreakdown.decimalLabel)
                }
                className="flex min-h-[76px] items-center justify-between rounded-xl border border-[#3A332E] bg-[#231F1D] p-4 text-left text-white transition-colors hover:bg-[#2E2825]"
              >
                <div>
                  <p className="text-xs font-medium text-[#F59E0B]">
                    {t('measure.feetInchesBreakdown')}
                  </p>
                  <p className="font-mono-num mt-1 text-lg font-bold text-white">
                    {feetInchesBreakdown ? feetInchesBreakdown.decimalLabel : '—'}
                  </p>
                  {feetInchesBreakdown && (
                    <p className="font-mono-num mt-0.5 text-[11px] text-[#D6CBC0]">
                      {t('measure.tapeFraction')}: {feetInchesBreakdown.tapeFractionLabel}
                    </p>
                  )}
                </div>
                {copiedUnit === 'ftin' ? (
                  <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#D6CBC0] shrink-0" />
                )}
              </button>
            </div>

            {/* Save Conversion to Local History */}
            <div className="border-t border-[#EFE8DE] pt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={convLabel}
                onChange={(e) => setConvLabel(e.target.value)}
                placeholder={t('measure.labelPlaceholder')}
                aria-label={t('measure.label')}
                className="min-h-[44px] flex-1 rounded-xl border border-[#D0C3B4] bg-white px-3.5 text-sm text-[#231F1D] placeholder:text-[#A3988C] focus:border-[#D97706] focus:outline-none"
              />
              <button
                type="button"
                disabled={!convertedMap}
                onClick={() => void handleSaveConversion()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 whitespace-nowrap"
              >
                <BookmarkCheck className="h-4 w-4" />
                <span>{t('measure.saveConversion')}</span>
              </button>
            </div>
            {convSaveFeedback && (
              <p className="text-xs font-semibold text-emerald-700" role="status">
                {convSaveFeedback}
              </p>
            )}
          </div>
        </div>
      ) : (
        <VoiceMeasurementPanel
          defaultUnit={defaultUnit}
          defaultWastage={defaultWastage}
          projects={projects}
          presets={presets}
          onApplyToCalculator={handleApplyVoiceEntry}
          onSaveMeasurement={onSaveMeasurement}
          onSendToCutList={onSendVoiceEntriesToCutList}
        />
      )}

      {/* Searchable Local Measurement & Conversion History */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            {t('measure.history')} ({measurements.length})
          </h3>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A7D70]" />
              <input
                type="search"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder={t('measure.historySearch')}
                className="min-h-[40px] w-full sm:w-56 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] pl-9 pr-3 text-xs text-[#231F1D] placeholder:text-[#8A7D70] focus:border-[#D97706] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-0.5 self-start">
              {(['all', 'dimensions', 'converter'] as const).map((filterKey) => (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setHistoryFilter(filterKey)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    historyFilter === filterKey
                      ? 'bg-white text-[#231F1D] shadow-xs'
                      : 'text-[#5C524A] hover:text-[#231F1D]'
                  }`}
                >
                  {filterKey === 'all'
                    ? t('measure.historyAll')
                    : filterKey === 'dimensions'
                    ? t('measure.historyDimensions')
                    : t('measure.historyConverter')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {measurements.length === 0 ? (
          <p className="text-sm text-[#5C524A]">{t('dashboard.emptyMeasurements')}</p>
        ) : filteredMeasurements.length === 0 ? (
          <p className="text-sm text-[#5C524A]">{t('measure.noHistoryMatches')}</p>
        ) : (
          <div className="divide-y divide-[#EFE8DE]">
            {filteredMeasurements.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <button
                  type="button"
                  onClick={() => handleLoadHistory(m)}
                  className="text-left min-w-0 flex-1 rounded-lg px-2 py-1 -mx-2 hover:bg-[#FAF7F2] transition-colors"
                >
                  <p className="text-sm font-semibold text-[#231F1D] truncate">
                    {m.label}
                    {m.projectId && projectMap.get(m.projectId)
                      ? ` · ${projectMap.get(m.projectId)}`
                      : ''}
                  </p>
                  <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
                    {m.mode === 'converter' ? (
                      <>
                        {formatMeasure(m.lengthInput ?? 0, 4)} {m.inputUnit} ·{' '}
                        {t('measure.historyConverter')}
                      </>
                    ) : (
                      <>
                        {m.lengthInput !== null ? formatMeasure(m.lengthInput, 3) : '—'} ×{' '}
                        {m.widthInput !== null ? formatMeasure(m.widthInput, 3) : '—'}
                        {m.heightInput !== null ? ` × ${formatMeasure(m.heightInput, 3)}` : ''}{' '}
                        {m.inputUnit}
                        {m.areaSqMm !== null
                          ? ` · ${formatMeasure(m.areaSqMm / 1_000_000, 3)} m²`
                          : ''}
                        {m.diagonal2dMm !== null
                          ? ` · Diag ${formatMeasure(fromMm(m.diagonal2dMm, m.inputUnit), 3)} ${m.inputUnit}`
                          : ''}
                      </>
                    )}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteMeasurement(m.id)}
                  aria-label={`${t('common.delete')} ${m.label}`}
                  className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border border-[#E5DDD2] text-[#5C524A] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
