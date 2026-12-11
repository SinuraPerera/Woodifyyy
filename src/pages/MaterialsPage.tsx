import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CostLineItem,
  LengthUnit,
  MaterialCategory,
  MaterialEstimateRecord,
  MaterialPreset,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import {
  calculateSheetEstimate,
  calculateSingleSheetYield,
  calculateTimberEstimate,
} from '../calculations/materials';
import {
  LENGTH_UNITS,
  formatCurrencyLkr,
  formatMeasure,
  fromMm,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
  toMm,
} from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface MaterialsPageProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  presets: MaterialPreset[];
  materialEstimates: MaterialEstimateRecord[];
  initialDraft?: { length: string; width: string; unit: LengthUnit } | null;
  initialEstimateRecord?: MaterialEstimateRecord | null;
  onClearInitialDraft?: () => void;
  onClearInitialEstimateRecord?: () => void;
  onSavePreset: (preset: MaterialPreset) => Promise<void>;
  onDeletePreset: (id: string) => Promise<void>;
  onSaveEstimate: (record: MaterialEstimateRecord) => Promise<void>;
  onDeleteEstimate: (id: string) => Promise<void>;
  onSendToCostCalculator: (
    title: string,
    projectId: string | null,
    items: CostLineItem[]
  ) => void;
}

export const MaterialsPage: React.FC<MaterialsPageProps> = ({
  defaultUnit,
  defaultWastage,
  presets,
  materialEstimates,
  initialDraft,
  initialEstimateRecord,
  onClearInitialDraft,
  onClearInitialEstimateRecord,
  onSavePreset,
  onDeletePreset,
  onSaveEstimate,
  onDeleteEstimate,
  onSendToCostCalculator,
}) => {
  const { t } = useI18n();
  const [mode, setMode] = useState<'sheet' | 'timber'>('sheet');

  const sheetPresets = useMemo(() => presets.filter((p) => p.unitType === 'sheet'), [presets]);
  const timberPresets = useMemo(() => presets.filter((p) => p.unitType === 'linear'), [presets]);

  const [selectedSheetId, setSelectedSheetId] = useState<string>(
    () => sheetPresets[0]?.id ?? ''
  );
  const [selectedTimberId, setSelectedTimberId] = useState<string>(
    () => timberPresets[0]?.id ?? ''
  );

  const activeSheetPreset =
    sheetPresets.find((p) => p.id === selectedSheetId) ?? sheetPresets[0];
  const activeTimberPreset =
    timberPresets.find((p) => p.id === selectedTimberId) ?? timberPresets[0];

  // Sheet calculator state
  const [partUnit, setPartUnit] = useState<LengthUnit>(defaultUnit);
  const [partLength, setPartLength] = useState('1800');
  const [partWidth, setPartWidth] = useState('600');
  const [partQty, setPartQty] = useState('4');
  const [wastage, setWastage] = useState(String(defaultWastage));

  // Timber calculator state
  const [timberUnit, setTimberUnit] = useState<LengthUnit>('ft');
  const [timberReqLen, setTimberReqLen] = useState('7');
  const [timberQty, setTimberQty] = useState('6');
  const [timberWastage, setTimberWastage] = useState(String(defaultWastage));

  // Local history save note
  const [estimateNote, setEstimateNote] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');

  // Manage Material Sizes & Prices modal state
  const [showManageModal, setShowManageModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [presetCategory, setPresetCategory] = useState<MaterialCategory>('plywood');
  const [presetUnitType, setPresetUnitType] = useState<'sheet' | 'linear'>('sheet');
  const [presetInputUnit, setPresetInputUnit] = useState<LengthUnit>('ft');
  const [presetLen, setPresetLen] = useState('8');
  const [presetWid, setPresetWid] = useState('4');
  const [presetThick, setPresetThick] = useState('18');
  const [presetPrice, setPresetPrice] = useState('');
  const [presetError, setPresetError] = useState('');

  useEffect(() => {
    if (!initialDraft) return;
    setMode('sheet');
    setPartUnit(initialDraft.unit);
    setPartLength(initialDraft.length);
    setPartWidth(initialDraft.width);
    onClearInitialDraft?.();
  }, [initialDraft, onClearInitialDraft]);

  useEffect(() => {
    if (!initialEstimateRecord) return;
    loadSavedEstimate(initialEstimateRecord);
    onClearInitialEstimateRecord?.();
  }, [initialEstimateRecord, onClearInitialEstimateRecord]);

  const loadSavedEstimate = (rec: MaterialEstimateRecord) => {
    setMode(rec.mode);
    setEstimateNote(rec.label);
    if (rec.mode === 'sheet') {
      setSelectedSheetId(rec.presetId);
      setPartUnit(rec.inputUnit);
      setPartLength(String(rec.partLength));
      setPartWidth(rec.partWidth !== null ? String(rec.partWidth) : '');
      setPartQty(String(rec.quantity));
      setWastage(String(rec.wastagePercent));
    } else {
      setSelectedTimberId(rec.presetId);
      setTimberUnit(rec.inputUnit);
      setTimberReqLen(String(rec.partLength));
      setTimberQty(String(rec.quantity));
      setTimberWastage(String(rec.wastagePercent));
    }
  };

  const sheetResult = useMemo(
    () =>
      calculateSheetEstimate({
        targetLengthRaw: partLength,
        targetWidthRaw: partWidth,
        quantityRaw: partQty,
        targetUnit: partUnit,
        sheetLengthMm: activeSheetPreset?.lengthMm ?? 0,
        sheetWidthMm: activeSheetPreset?.widthMm ?? 0,
        wastagePercentRaw: wastage,
        unitPriceLkr: activeSheetPreset?.unitPriceLkr ?? null,
      }),
    [partLength, partWidth, partQty, partUnit, activeSheetPreset, wastage]
  );

  const singleSheetYield = useMemo(() => {
    const len = parseStrictPositiveNumber(partLength);
    const wid = parseStrictPositiveNumber(partWidth);
    if (!len || !wid || !activeSheetPreset) return null;
    return calculateSingleSheetYield(
      toMm(len, partUnit),
      toMm(wid, partUnit),
      activeSheetPreset.lengthMm,
      activeSheetPreset.widthMm
    );
  }, [partLength, partWidth, partUnit, activeSheetPreset]);

  const timberResult = useMemo(
    () =>
      calculateTimberEstimate({
        requiredLengthRaw: timberReqLen,
        lengthUnit: timberUnit,
        quantityRaw: timberQty,
        stockWidthMm: activeTimberPreset?.widthMm ?? 0,
        stockThicknessMm: activeTimberPreset?.thicknessMm ?? 0,
        stockLengthMm: activeTimberPreset?.lengthMm ?? 0,
        wastagePercentRaw: timberWastage,
        unitPriceLkr: activeTimberPreset?.unitPriceLkr ?? null,
      }),
    [timberReqLen, timberUnit, timberQty, activeTimberPreset, timberWastage]
  );

  const handleSaveCurrentEstimate = async () => {
    if (mode === 'sheet') {
      if (!sheetResult.valid || !activeSheetPreset) return;
      const len = Number(partLength);
      const wid = Number(partWidth);
      const qty = Number(partQty);
      const wast = Number(wastage);
      const record: MaterialEstimateRecord = {
        id: createId('matest'),
        label:
          estimateNote.trim() ||
          `${formatMeasure(len, 2)} × ${formatMeasure(wid, 2)} ${partUnit} (${qty} pcs)`,
        mode: 'sheet',
        presetId: activeSheetPreset.id,
        presetName: activeSheetPreset.name,
        inputUnit: partUnit,
        partLength: len,
        partWidth: wid,
        quantity: qty,
        wastagePercent: wast,
        estimatedUnits: sheetResult.estimatedSheets,
        exactUnits: sheetResult.exactSheets,
        grossMetricLabel: `${formatMeasure(sheetResult.grossAreaSqM, 3)} m² (${formatMeasure(
          sheetResult.grossAreaSqFt,
          2
        )} ft²)`,
        estimatedCostLkr: sheetResult.estimatedCostLkr,
        createdAt: new Date().toISOString(),
      };
      await onSaveEstimate(record);
    } else {
      if (!timberResult.valid || !activeTimberPreset) return;
      const len = Number(timberReqLen);
      const qty = Number(timberQty);
      const wast = Number(timberWastage);
      const record: MaterialEstimateRecord = {
        id: createId('matest'),
        label: estimateNote.trim() || `${formatMeasure(len, 2)} ${timberUnit} × ${qty} pcs`,
        mode: 'timber',
        presetId: activeTimberPreset.id,
        presetName: activeTimberPreset.name,
        inputUnit: timberUnit,
        partLength: len,
        partWidth: null,
        quantity: qty,
        wastagePercent: wast,
        estimatedUnits: timberResult.estimatedStockPieces,
        exactUnits: timberResult.exactStockPieces,
        grossMetricLabel: `${formatMeasure(timberResult.grossLinearFt, 2)} ft (${formatMeasure(
          timberResult.grossVolumeCuFt,
          3
        )} ft³)`,
        estimatedCostLkr: timberResult.estimatedCostLkr,
        createdAt: new Date().toISOString(),
      };
      await onSaveEstimate(record);
    }
    setEstimateNote('');
    setSaveFeedback(t('common.saved'));
    setTimeout(() => setSaveFeedback(''), 2500);
  };

  const handleSendCurrentToCost = () => {
    if (mode === 'sheet' && sheetResult.valid && activeSheetPreset) {
      const price = activeSheetPreset.unitPriceLkr ?? 0;
      const qty = sheetResult.estimatedSheets;
      onSendToCostCalculator(estimateNote.trim() || activeSheetPreset.name, null, [
        {
          id: createId('costline'),
          label: activeSheetPreset.name,
          materialPresetId: activeSheetPreset.id,
          quantity: qty,
          unitLabel: t('cutlist.sheetsWord'),
          unitPriceLkr: price,
          lineTotalLkr: qty * price,
        },
      ]);
    } else if (mode === 'timber' && timberResult.valid && activeTimberPreset) {
      const price = activeTimberPreset.unitPriceLkr ?? 0;
      const qty = timberResult.estimatedStockPieces;
      onSendToCostCalculator(estimateNote.trim() || activeTimberPreset.name, null, [
        {
          id: createId('costline'),
          label: activeTimberPreset.name,
          materialPresetId: activeTimberPreset.id,
          quantity: qty,
          unitLabel: t('cutlist.lengthsWord'),
          unitPriceLkr: price,
          lineTotalLkr: qty * price,
        },
      ]);
    }
  };

  const openNewPresetForm = () => {
    setEditingId(null);
    setPresetName('');
    setPresetCategory(mode === 'sheet' ? 'plywood' : 'timber');
    setPresetUnitType(mode === 'sheet' ? 'sheet' : 'linear');
    setPresetInputUnit('ft');
    setPresetLen(mode === 'sheet' ? '8' : '12');
    setPresetWid(mode === 'sheet' ? '4' : '0.3333');
    setPresetThick('18');
    setPresetPrice('');
    setPresetError('');
    setShowManageModal(true);
  };

  const openEditPresetForm = (p: MaterialPreset) => {
    setEditingId(p.id);
    setPresetName(p.name);
    setPresetCategory(p.category);
    setPresetUnitType(p.unitType);
    setPresetInputUnit(p.displayUnit);
    setPresetLen(String(formatMeasure(fromMm(p.lengthMm, p.displayUnit), 4)).replace(/,/g, ''));
    setPresetWid(String(formatMeasure(fromMm(p.widthMm, p.displayUnit), 4)).replace(/,/g, ''));
    setPresetThick(String(formatMeasure(p.thicknessMm, 3)).replace(/,/g, ''));
    setPresetPrice(p.unitPriceLkr !== null ? String(p.unitPriceLkr) : '');
    setPresetError('');
    setShowManageModal(true);
  };

  const handleSavePresetForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setPresetError('');
    const len = parseStrictPositiveNumber(presetLen);
    const wid = parseStrictPositiveNumber(presetWid);
    const thick = parseStrictPositiveNumber(presetThick);
    const price = presetPrice.trim() === '' ? null : parseNonNegativeNumber(presetPrice);

    if (!presetName.trim()) {
      setPresetError(t('validation.requiredField'));
      return;
    }
    if (len === null || wid === null || thick === null) {
      setPresetError(t('validation.invalidStockSize'));
      return;
    }
    if (presetPrice.trim() !== '' && price === null) {
      setPresetError(t('validation.nonNegativeAmount'));
      return;
    }

    const saved: MaterialPreset = {
      id: editingId ?? createId('preset'),
      name: presetName.trim(),
      category: presetCategory,
      unitType: presetUnitType,
      lengthMm: toMm(len, presetInputUnit),
      widthMm: toMm(wid, presetInputUnit),
      thicknessMm: thick,
      displayUnit: presetInputUnit,
      unitPriceLkr: price,
      isCustom: true,
      updatedAt: new Date().toISOString(),
    };

    await onSavePreset(saved);
    if (saved.unitType === 'sheet') setSelectedSheetId(saved.id);
    else setSelectedTimberId(saved.id);
    setShowManageModal(false);
  };

  const currentValid = mode === 'sheet' ? sheetResult.valid : timberResult.valid;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('materials.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('materials.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={openNewPresetForm}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D0C3B4] bg-white px-4 py-2 text-sm font-semibold text-[#231F1D] hover:bg-[#F3ECE2] self-start"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#6B4423]" />
          <span>{t('materials.manageSizes')}</span>
        </button>
      </div>

      {/* Mode Switcher */}
      <div role="tablist" className="inline-flex rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'sheet'}
          onClick={() => setMode('sheet')}
          className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            mode === 'sheet'
              ? 'bg-[#231F1D] text-white shadow-sm'
              : 'text-[#4A2E17] hover:text-[#231F1D]'
          }`}
        >
          {t('materials.mode.sheet')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'timber'}
          onClick={() => setMode('timber')}
          className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            mode === 'timber'
              ? 'bg-[#231F1D] text-white shadow-sm'
              : 'text-[#4A2E17] hover:text-[#231F1D]'
          }`}
        >
          {t('materials.mode.timber')}
        </button>
      </div>

      {mode === 'sheet' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-6">
            <div>
              <label htmlFor="sheet-preset-select" className="block text-sm font-medium text-[#231F1D] mb-1.5">
                {t('materials.preset')}
              </label>
              <select
                id="sheet-preset-select"
                value={activeSheetPreset?.id ?? ''}
                onChange={(e) => setSelectedSheetId(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-sm font-medium text-[#231F1D] focus:border-[#D97706] focus:outline-none"
              >
                {sheetPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.unitPriceLkr !== null ? ` — ${formatCurrencyLkr(p.unitPriceLkr)}` : ''}
                  </option>
                ))}
              </select>
              {activeSheetPreset && (
                <div className="mt-2 flex items-center justify-between text-xs text-[#5C524A]">
                  <span className="font-mono-num">
                    {formatMeasure(activeSheetPreset.lengthMm, 1)} ×{' '}
                    {formatMeasure(activeSheetPreset.widthMm, 1)} × {activeSheetPreset.thicknessMm} mm
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditPresetForm(activeSheetPreset)}
                    className="font-semibold text-[#B45309] hover:underline"
                  >
                    {t('common.edit')}
                  </button>
                </div>
              )}
            </div>

            <div>
              <span className="block text-sm font-medium text-[#231F1D] mb-2">
                {t('measure.unit')}
              </span>
              <div className="grid grid-cols-5 gap-2">
                {LENGTH_UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setPartUnit(u)}
                    className={`min-h-[42px] rounded-xl border text-sm font-bold ${
                      partUnit === u
                        ? 'border-[#D97706] bg-[#D97706] text-white'
                        : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#231F1D]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericUnitInput
                id="mat-part-len"
                label={t('materials.partLength')}
                value={partLength}
                onChange={setPartLength}
                unitLabel={partUnit}
                error={sheetResult.errors.targetLength ? t(sheetResult.errors.targetLength) : undefined}
              />
              <NumericUnitInput
                id="mat-part-wid"
                label={t('materials.partWidth')}
                value={partWidth}
                onChange={setPartWidth}
                unitLabel={partUnit}
                error={sheetResult.errors.targetWidth ? t(sheetResult.errors.targetWidth) : undefined}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericUnitInput
                id="mat-part-qty"
                label={t('materials.quantity')}
                value={partQty}
                onChange={setPartQty}
                unitLabel="pcs"
                step="1"
                error={sheetResult.errors.quantity ? t(sheetResult.errors.quantity) : undefined}
              />
              <NumericUnitInput
                id="mat-wastage"
                label={t('materials.wastage')}
                value={wastage}
                onChange={setWastage}
                unitLabel="%"
                error={sheetResult.errors.wastage ? t(sheetResult.errors.wastage) : undefined}
              />
            </div>
          </div>

          {/* Sheet Results */}
          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-5 text-[#FAF7F2]">
              <p className="text-xs font-semibold text-[#F59E0B]">
                {t('materials.estimatedBadge')}
              </p>

              <div className="mt-4 rounded-xl bg-[#2E2825] p-5">
                <p className="text-xs text-[#C4B7A6]">{t('materials.estimatedSheets')}</p>
                <p className="font-mono-num mt-1 text-4xl font-extrabold text-white">
                  {sheetResult.valid ? sheetResult.estimatedSheets : '—'}
                </p>
                {sheetResult.valid && (
                  <p className="font-mono-num mt-1 text-xs text-[#D6CBC0]">
                    {t('materials.exactSheets')}: {formatMeasure(sheetResult.exactSheets, 3)}
                  </p>
                )}
              </div>

              {sheetResult.oversizedPartWarning && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/50 p-3.5 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>{t('materials.oversizedWarning')}</span>
                </div>
              )}

              {sheetResult.valid && singleSheetYield && singleSheetYield.bestCount > 0 && (
                <div className="mt-4 rounded-xl border border-[#3E3631] bg-[#2A2421] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#C4B7A6]">{t('materials.pcsPerSheet')}</p>
                    <p className="text-[11px] text-[#D6CBC0] mt-0.5">
                      {singleSheetYield.bestIsRotated
                        ? `${t('materials.rotatedBest')} (${singleSheetYield.rotatedCols} × ${singleSheetYield.rotatedRows})`
                        : `${t('materials.standardBest')} (${singleSheetYield.normalCols} × ${singleSheetYield.normalRows})`}
                    </p>
                  </div>
                  <p className="font-mono-num text-xl font-bold text-[#F59E0B] shrink-0">
                    {singleSheetYield.bestCount} pcs
                  </p>
                </div>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#2E2825] p-3.5">
                  <p className="text-xs text-[#C4B7A6]">{t('materials.netArea')}</p>
                  <p className="font-mono-num mt-1 text-base font-bold text-white">
                    {sheetResult.valid ? `${formatMeasure(sheetResult.netAreaSqM, 3)} m²` : '—'}
                  </p>
                  {sheetResult.valid && (
                    <p className="font-mono-num text-xs text-[#C4B7A6]">
                      {formatMeasure(sheetResult.netAreaSqFt, 2)} ft²
                    </p>
                  )}
                </div>
                <div className="rounded-xl bg-[#2E2825] p-3.5">
                  <p className="text-xs text-[#C4B7A6]">{t('materials.grossArea')}</p>
                  <p className="font-mono-num mt-1 text-base font-bold text-white">
                    {sheetResult.valid ? `${formatMeasure(sheetResult.grossAreaSqM, 3)} m²` : '—'}
                  </p>
                  {sheetResult.valid && (
                    <p className="font-mono-num text-xs text-[#C4B7A6]">
                      {formatMeasure(sheetResult.grossAreaSqFt, 2)} ft²
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#3E3631] bg-[#2A2421] p-4">
                <p className="text-xs text-[#C4B7A6]">{t('materials.estimatedCost')}</p>
                {sheetResult.valid && sheetResult.estimatedCostLkr !== null ? (
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#F59E0B]">
                    {formatCurrencyLkr(sheetResult.estimatedCostLkr)}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-[#D6CBC0]">{t('materials.priceNotSet')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Timber Estimator */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-6">
            <div>
              <label htmlFor="timber-preset-select" className="block text-sm font-medium text-[#231F1D] mb-1.5">
                {t('materials.preset')}
              </label>
              <select
                id="timber-preset-select"
                value={activeTimberPreset?.id ?? ''}
                onChange={(e) => setSelectedTimberId(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-sm font-medium text-[#231F1D] focus:border-[#D97706] focus:outline-none"
              >
                {timberPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.unitPriceLkr !== null ? ` — ${formatCurrencyLkr(p.unitPriceLkr)}` : ''}
                  </option>
                ))}
              </select>
              {activeTimberPreset && (
                <div className="mt-2 flex items-center justify-between text-xs text-[#5C524A]">
                  <span className="font-mono-num">
                    {t('materials.stockLabel')}: {formatMeasure(fromMm(activeTimberPreset.lengthMm, 'ft'), 2)} ft ·{' '}
                    {formatMeasure(activeTimberPreset.widthMm, 1)} ×{' '}
                    {formatMeasure(activeTimberPreset.thicknessMm, 1)} mm
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditPresetForm(activeTimberPreset)}
                    className="font-semibold text-[#B45309] hover:underline"
                  >
                    {t('common.edit')}
                  </button>
                </div>
              )}
            </div>

            <div>
              <span className="block text-sm font-medium text-[#231F1D] mb-2">
                {t('measure.unit')}
              </span>
              <div className="grid grid-cols-5 gap-2">
                {LENGTH_UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setTimberUnit(u)}
                    className={`min-h-[42px] rounded-xl border text-sm font-bold ${
                      timberUnit === u
                        ? 'border-[#D97706] bg-[#D97706] text-white'
                        : 'border-[#D0C3B4] bg-[#FAF7F2] text-[#231F1D]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <NumericUnitInput
              id="timber-req-len"
              label={t('materials.partLength')}
              value={timberReqLen}
              onChange={setTimberReqLen}
              unitLabel={timberUnit}
              error={
                timberResult.errors.requiredLength
                  ? t(timberResult.errors.requiredLength)
                  : undefined
              }
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <NumericUnitInput
                id="timber-qty"
                label={t('materials.quantity')}
                value={timberQty}
                onChange={setTimberQty}
                unitLabel="pcs"
                step="1"
                error={timberResult.errors.quantity ? t(timberResult.errors.quantity) : undefined}
              />
              <NumericUnitInput
                id="timber-wastage"
                label={t('materials.wastage')}
                value={timberWastage}
                onChange={setTimberWastage}
                unitLabel="%"
                error={timberResult.errors.wastage ? t(timberResult.errors.wastage) : undefined}
              />
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-5 text-[#FAF7F2]">
              <p className="text-xs font-semibold text-[#F59E0B]">
                {t('materials.estimatedBadge')}
              </p>

              <div className="mt-4 rounded-xl bg-[#2E2825] p-5">
                <p className="text-xs text-[#C4B7A6]">{t('materials.estimatedTimber')}</p>
                <p className="font-mono-num mt-1 text-4xl font-extrabold text-white">
                  {timberResult.valid ? timberResult.estimatedStockPieces : '—'}
                </p>
                {timberResult.valid && (
                  <p className="font-mono-num mt-1 text-xs text-[#D6CBC0]">
                    {t('materials.exactSheets')}: {formatMeasure(timberResult.exactStockPieces, 3)}
                  </p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#2E2825] p-3.5">
                  <p className="text-xs text-[#C4B7A6]">{t('materials.linearReq')}</p>
                  <p className="font-mono-num mt-1 text-base font-bold text-white">
                    {timberResult.valid ? `${formatMeasure(timberResult.grossLinearFt, 2)} ft` : '—'}
                  </p>
                  {timberResult.valid && (
                    <p className="font-mono-num text-xs text-[#C4B7A6]">
                      {formatMeasure(timberResult.grossLinearM, 3)} m
                    </p>
                  )}
                </div>
                <div className="rounded-xl bg-[#2E2825] p-3.5">
                  <p className="text-xs text-[#C4B7A6]">{t('materials.timberVolume')}</p>
                  <p className="font-mono-num mt-1 text-base font-bold text-white">
                    {timberResult.valid
                      ? `${formatMeasure(timberResult.grossVolumeCuFt, 4)} ft³`
                      : '—'}
                  </p>
                  {timberResult.valid && (
                    <p className="font-mono-num text-xs text-[#C4B7A6]">
                      {formatMeasure(timberResult.grossVolumeCuM, 4)} m³
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-[#3E3631] bg-[#2A2421] p-4">
                <p className="text-xs text-[#C4B7A6]">{t('materials.estimatedCost')}</p>
                {timberResult.valid && timberResult.estimatedCostLkr !== null ? (
                  <p className="font-mono-num mt-1 text-xl font-bold text-[#F59E0B]">
                    {formatCurrencyLkr(timberResult.estimatedCostLkr)}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-[#D6CBC0]">{t('materials.priceNotSet')}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Save Calculation & Cost Handoff Bar */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={estimateNote}
            onChange={(e) => setEstimateNote(e.target.value)}
            placeholder={t('materials.estimateLabelPlaceholder')}
            aria-label={t('measure.label')}
            className="min-h-[44px] flex-1 rounded-xl border border-[#D0C3B4] bg-white px-3.5 text-sm text-[#231F1D] placeholder:text-[#A3988C] focus:border-[#D97706] focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!currentValid}
              onClick={() => void handleSaveCurrentEstimate()}
              className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 whitespace-nowrap"
            >
              <BookmarkCheck className="h-4 w-4" />
              <span>{t('materials.saveEstimate')}</span>
            </button>
            <button
              type="button"
              disabled={!currentValid}
              onClick={handleSendCurrentToCost}
              className="inline-flex min-h-[44px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-[#231F1D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A332E] disabled:opacity-50 whitespace-nowrap"
            >
              <Calculator className="h-4 w-4" />
              <span>{t('materials.sendToCost')}</span>
            </button>
          </div>
        </div>
        {saveFeedback && (
          <p className="mt-2 text-xs font-semibold text-emerald-700" role="status">
            {saveFeedback}
          </p>
        )}
      </section>

      {/* Saved Material Calculations History */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5">
        <h3 className="font-display text-base font-bold text-[#231F1D] mb-3">
          {t('materials.savedEstimates')} ({materialEstimates.length})
        </h3>
        {materialEstimates.length === 0 ? (
          <p className="text-sm text-[#5C524A]">{t('materials.emptyHistory')}</p>
        ) : (
          <div className="divide-y divide-[#EFE8DE]">
            {materialEstimates.map((rec) => (
              <div key={rec.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => loadSavedEstimate(rec)}
                  className="text-left min-w-0 flex-1 rounded-lg px-2 py-1 -mx-2 hover:bg-[#FAF7F2] transition-colors"
                >
                  <p className="text-sm font-semibold text-[#231F1D] truncate">{rec.label}</p>
                  <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
                    {rec.presetName} · {rec.estimatedUnits}{' '}
                    {rec.mode === 'sheet' ? t('cutlist.sheetsWord') : t('cutlist.lengthsWord')} ·{' '}
                    {rec.grossMetricLabel}
                    {rec.estimatedCostLkr !== null
                      ? ` · ${formatCurrencyLkr(rec.estimatedCostLkr)}`
                      : ''}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteEstimate(rec.id)}
                  aria-label={`${t('common.delete')} ${rec.label}`}
                  className="inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border border-[#E5DDD2] text-[#5C524A] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Configurable Material Presets Directory */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            {t('materials.manageSizes')}
          </h3>
          <button
            type="button"
            onClick={openNewPresetForm}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3A332E]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('materials.addSize')}</span>
          </button>
        </div>

        <div className="divide-y divide-[#EFE8DE]">
          {presets.map((p) => (
            <div
              key={p.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#231F1D]">{p.name}</p>
                <p className="font-mono-num text-xs text-[#5C524A]">
                  {formatMeasure(fromMm(p.lengthMm, p.displayUnit), 2)} ×{' '}
                  {formatMeasure(fromMm(p.widthMm, p.displayUnit), 2)} {p.displayUnit} ·{' '}
                  {t('cutlist.thickness')}: {formatMeasure(p.thicknessMm, 2)} mm
                  {p.unitPriceLkr !== null
                    ? ` · ${formatCurrencyLkr(p.unitPriceLkr)}`
                    : ` · ${t('materials.priceNotSetShort')}`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditPresetForm(p)}
                  className="min-h-[40px] rounded-lg border border-[#D0C3B4] px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                >
                  {t('common.edit')}
                </button>
                {p.isCustom && (
                  <button
                    type="button"
                    onClick={() => void onDeletePreset(p.id)}
                    aria-label={`${t('common.delete')} ${p.name}`}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E5DDD2] text-[#5C524A] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add/Edit Material Preset Modal */}
      {showManageModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('materials.manageSizes')}
        >
          <form
            onSubmit={handleSavePresetForm}
            className="w-full max-w-lg rounded-2xl border border-[#E5DDD2] bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#231F1D]">
                {editingId ? t('common.edit') : t('materials.manageSizes')}
              </h3>
              <button
                type="button"
                onClick={() => setShowManageModal(false)}
                aria-label={t('nav.close')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-[#F3ECE2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="preset-name" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('materials.materialName')}
              </label>
              <input
                id="preset-name"
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g. 18mm Mahogany Ply (8×4 ft)"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm text-[#231F1D]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="preset-type" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('materials.calcType')}
                </label>
                <select
                  id="preset-type"
                  value={presetUnitType}
                  onChange={(e) => setPresetUnitType(e.target.value as 'sheet' | 'linear')}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
                >
                  <option value="sheet">{t('materials.sheetBoard')}</option>
                  <option value="linear">{t('materials.timberLinear')}</option>
                </select>
              </div>
              <div>
                <label htmlFor="preset-cat" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('materials.category')}
                </label>
                <select
                  id="preset-cat"
                  value={presetCategory}
                  onChange={(e) => setPresetCategory(e.target.value as MaterialCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
                >
                  <option value="plywood">Plywood</option>
                  <option value="mdf">MDF</option>
                  <option value="melamine">Melamine</option>
                  <option value="timber">Timber</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="preset-unit" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('materials.unitLabel')}
              </label>
              <select
                id="preset-unit"
                value={presetInputUnit}
                onChange={(e) => setPresetInputUnit(e.target.value as LengthUnit)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <NumericUnitInput
                id="preset-len"
                label={t('materials.stockLength')}
                value={presetLen}
                onChange={setPresetLen}
                unitLabel={presetInputUnit}
              />
              <NumericUnitInput
                id="preset-wid"
                label={t('materials.stockWidth')}
                value={presetWid}
                onChange={setPresetWid}
                unitLabel={presetInputUnit}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <NumericUnitInput
                id="preset-thick"
                label={t('cutlist.thickness')}
                value={presetThick}
                onChange={setPresetThick}
                unitLabel="mm"
              />
              <NumericUnitInput
                id="preset-price"
                label={t('materials.unitPriceOpt')}
                value={presetPrice}
                onChange={setPresetPrice}
                unitLabel="LKR"
                placeholder="0"
              />
            </div>

            {presetError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {presetError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowManageModal(false)}
                className="min-h-[44px] rounded-xl border border-[#D0C3B4] px-4 text-sm font-semibold text-[#231F1D]"
              >
                {t('projects.cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#D97706] px-5 text-sm font-semibold text-white hover:bg-[#B45309]"
              >
                {t('materials.saveMaterial')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
