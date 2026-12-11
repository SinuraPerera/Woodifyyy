import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  LayoutGrid,
  Plus,
  Printer,
  Save,
  Scissors,
  Share2,
  Trash2,
} from 'lucide-react';
import type {
  CostLineItem,
  CutList,
  CutPart,
  GrainLock,
  LengthUnit,
  MaterialPreset,
  Project,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import { formatCutListShareText, summarizeCutList } from '../calculations/cutlist';
import {
  LENGTH_UNITS,
  formatCurrencyLkr,
  formatMeasure,
  fromMm,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
} from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface CutListPageProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  presets: MaterialPreset[];
  projects: Project[];
  cutLists: CutList[];
  activeCutListId: string | null;
  draftPart?: { name: string; length: number; width: number; unit: LengthUnit } | null;
  onClearDraftPart?: () => void;
  onSelectCutList: (id: string | null) => void;
  onSaveCutList: (list: CutList) => Promise<void>;
  onDeleteCutList: (id: string) => Promise<void>;
  onSendToCostCalculator: (
    title: string,
    projectId: string | null,
    items: CostLineItem[]
  ) => void;
  onOptimiseCutList?: (cutList: CutList) => void;
  onEdgeBandCutList?: (cutList: CutList) => void;
}

export const CutListPage: React.FC<CutListPageProps> = ({
  defaultUnit,
  defaultWastage,
  presets,
  projects,
  cutLists,
  activeCutListId,
  draftPart,
  onClearDraftPart,
  onSelectCutList,
  onSaveCutList,
  onDeleteCutList,
  onSendToCostCalculator,
  onOptimiseCutList,
  onEdgeBandCutList,
}) => {
  const { t } = useI18n();

  const existingList = useMemo(
    () => cutLists.find((c) => c.id === activeCutListId) ?? null,
    [cutLists, activeCutListId]
  );

  const [listId, setListId] = useState<string>(() => existingList?.id ?? createId('cut'));
  const [title, setTitle] = useState<string>(() => existingList?.title ?? 'Cabinet Cut List');
  const [projectId, setProjectId] = useState<string>(() => existingList?.projectId ?? '');
  const [wastageRaw, setWastageRaw] = useState<string>(() =>
    String(existingList?.wastagePercent ?? defaultWastage)
  );
  const [parts, setParts] = useState<CutPart[]>(() => existingList?.parts ?? []);

  // Part form state (supports both Add and Edit)
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [partName, setPartName] = useState('');
  const [partUnit, setPartUnit] = useState<LengthUnit>(defaultUnit);
  const [partLength, setPartLength] = useState('');
  const [partWidth, setPartWidth] = useState('');
  const [partThickness, setPartThickness] = useState('18');
  const [partQty, setPartQty] = useState('1');
  const [partMaterialId, setPartMaterialId] = useState<string>(presets[0]?.id ?? '');
  const [partGrain, setPartGrain] = useState<GrainLock>('none');
  const [partError, setPartError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!draftPart) return;
    setEditingPartId(null);
    setPartName(draftPart.name);
    setPartUnit(draftPart.unit);
    setPartLength(String(draftPart.length));
    setPartWidth(String(draftPart.width));
    onClearDraftPart?.();
  }, [draftPart, onClearDraftPart]);

  const resetPartForm = () => {
    setEditingPartId(null);
    setPartName('');
    setPartLength('');
    setPartWidth('');
    setPartQty('1');
    setPartGrain('none');
    setPartError('');
  };

  const loadListIntoEditor = (list: CutList) => {
    onSelectCutList(list.id);
    setListId(list.id);
    setTitle(list.title);
    setProjectId(list.projectId ?? '');
    setWastageRaw(String(list.wastagePercent));
    setParts(list.parts);
    resetPartForm();
  };

  const startFreshList = () => {
    onSelectCutList(null);
    setListId(createId('cut'));
    setTitle('New Furniture Cut List');
    setProjectId('');
    setWastageRaw(String(defaultWastage));
    setParts([]);
    resetPartForm();
  };

  const duplicateCurrentList = async () => {
    const now = new Date().toISOString();
    const copyId = createId('cut');
    const copyTitle = `${title.trim() || 'Cut List'} (Copy)`;
    const clonedParts = parts.map((p) => ({ ...p, id: createId('part') }));
    const record: CutList = {
      id: copyId,
      projectId: projectId || null,
      title: copyTitle,
      wastagePercent: safeWastage,
      parts: clonedParts,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveCutList(record);
    loadListIntoEditor(record);
    setFeedback(t('common.saved'));
    setTimeout(() => setFeedback(''), 2500);
  };

  const parsedWastage = parseNonNegativeNumber(wastageRaw);
  const safeWastage = parsedWastage !== null && parsedWastage <= 100 ? parsedWastage : defaultWastage;

  const summary = useMemo(
    () => summarizeCutList(parts, presets, safeWastage),
    [parts, presets, safeWastage]
  );

  const handleSubmitPart = (e: React.FormEvent) => {
    e.preventDefault();
    setPartError('');

    const len = parseStrictPositiveNumber(partLength);
    const wid = parseStrictPositiveNumber(partWidth);
    const thick = parseStrictPositiveNumber(partThickness);
    const qty = parseStrictPositiveNumber(partQty);

    if (!partName.trim()) {
      setPartError(t('validation.requiredField'));
      return;
    }
    if (len === null || wid === null || thick === null) {
      setPartError(t('validation.positiveLength'));
      return;
    }
    if (qty === null || !Number.isInteger(qty)) {
      setPartError(t('validation.positiveIntegerQty'));
      return;
    }

    const partPayload: CutPart = {
      id: editingPartId ?? createId('part'),
      name: partName.trim(),
      length: len,
      width: wid,
      thickness: thick,
      unit: partUnit,
      quantity: qty,
      materialPresetId: partMaterialId || presets[0]?.id || '',
      grainLock: partGrain,
    };

    if (editingPartId) {
      setParts((prev) => prev.map((p) => (p.id === editingPartId ? partPayload : p)));
    } else {
      setParts((prev) => [...prev, partPayload]);
    }
    resetPartForm();
  };

  const handleStartEditPart = (part: CutPart) => {
    setEditingPartId(part.id);
    setPartName(part.name);
    setPartUnit(part.unit);
    setPartLength(String(part.length));
    setPartWidth(String(part.width));
    setPartThickness(String(part.thickness));
    setPartQty(String(part.quantity));
    setPartMaterialId(part.materialPresetId || presets[0]?.id || '');
    setPartGrain(part.grainLock ?? 'none');
    setPartError('');
  };

  const handleDuplicatePart = (part: CutPart) => {
    const cloned: CutPart = {
      ...part,
      id: createId('part'),
      name: `${part.name} (Copy)`,
    };
    setParts((prev) => [...prev, cloned]);
  };

  const handleRemovePart = (id: string) => {
    if (editingPartId === id) resetPartForm();
    setParts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSaveList = async () => {
    const now = new Date().toISOString();
    const record: CutList = {
      id: listId,
      projectId: projectId || null,
      title: title.trim() || 'Untitled Cut List',
      wastagePercent: safeWastage,
      parts,
      createdAt: existingList?.createdAt ?? now,
      updatedAt: now,
    };
    await onSaveCutList(record);
    onSelectCutList(record.id);
    setFeedback(t('common.saved'));
    setTimeout(() => setFeedback(''), 2500);
  };

  const handleShare = async () => {
    const text = formatCutListShareText(title || 'Cut List', safeWastage, summary);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: title || 'Woodify Cut List', text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setFeedback(t('common.copied'));
      setTimeout(() => setFeedback(''), 2500);
    }
  };

  const handleExportCsv = () => {
    const presetMap = new Map(presets.map((p) => [p.id, p.name]));
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    const headers = ['Component', 'Material', 'Length', 'Width', 'Thickness', 'Unit', 'Quantity', 'Grain'];
    const rows = parts.map((p) =>
      [
        escapeCsv(p.name),
        escapeCsv(presetMap.get(p.materialPresetId) ?? ''),
        p.length,
        p.width,
        p.thickness,
        p.unit,
        p.quantity,
        p.grainLock ?? 'none',
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(title || 'cutlist').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSendToCost = () => {
    const presetMap = new Map(presets.map((p) => [p.id, p]));
    const lineItems: CostLineItem[] = summary.groups.map((g) => {
      const preset = presetMap.get(g.materialPresetId);
      const unitPrice = preset?.unitPriceLkr ?? 0;
      const qty = g.estimatedRequiredUnits;
      return {
        id: createId('costline'),
        label: g.materialName,
        materialPresetId: g.materialPresetId,
        quantity: qty,
        unitLabel: g.unitType === 'sheet' ? t('cutlist.sheetsWord') : t('cutlist.lengthsWord'),
        unitPriceLkr: unitPrice,
        lineTotalLkr: qty * unitPrice,
      };
    });
    onSendToCostCalculator(title || 'Project Quote', projectId || null, lineItems);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('cutlist.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('cutlist.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startFreshList}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>{t('cutlist.newList')}</span>
          </button>
          <button
            type="button"
            onClick={() => void duplicateCurrentList()}
            disabled={parts.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
          >
            <Copy className="h-4 w-4" />
            <span>{t('cutlist.duplicateList')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveList()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309]"
          >
            <Save className="h-4 w-4" />
            <span>{t('cutlist.saveList')}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <p className="no-print text-xs font-semibold text-emerald-700" role="status">
          {feedback}
        </p>
      )}

      {/* List Header Metadata */}
      <section className="no-print grid grid-cols-1 gap-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 sm:grid-cols-3">
        <div>
          <label htmlFor="cutlist-title" className="block text-sm font-medium text-[#231F1D] mb-1">
            {t('cutlist.listTitle')}
          </label>
          <input
            id="cutlist-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm text-[#231F1D]"
          />
        </div>
        <div>
          <label htmlFor="cutlist-project" className="block text-sm font-medium text-[#231F1D] mb-1">
            {t('measure.projectLink')}
          </label>
          <select
            id="cutlist-project"
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
          >
            <option value="">{t('measure.noProject')}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <NumericUnitInput
          id="cutlist-wastage"
          label={t('materials.wastage')}
          value={wastageRaw}
          onChange={setWastageRaw}
          unitLabel="%"
          error={
            parsedWastage === null || parsedWastage > 100
              ? t('validation.wastageRange')
              : undefined
          }
        />
      </section>

      {/* Add / Edit Component Form */}
      <form
        onSubmit={handleSubmitPart}
        className="no-print space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            {editingPartId ? t('cutlist.editPart') : t('cutlist.addPart')}
          </h3>
          {editingPartId && (
            <button
              type="button"
              onClick={resetPartForm}
              className="text-xs font-semibold text-[#B45309] hover:underline"
            >
              {t('cutlist.cancelEdit')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label htmlFor="part-name" className="block text-sm font-medium text-[#231F1D] mb-1.5">
              {t('cutlist.partName')}
            </label>
            <input
              id="part-name"
              type="text"
              value={partName}
              onChange={(e) => setPartName(e.target.value)}
              placeholder={t('cutlist.partNamePlaceholder')}
              className="min-h-[48px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm text-[#231F1D]"
            />
          </div>
          <div className="sm:col-span-1">
            <label htmlFor="part-material" className="block text-sm font-medium text-[#231F1D] mb-1.5">
              {t('cutlist.material')}
            </label>
            <select
              id="part-material"
              value={partMaterialId}
              onChange={(e) => setPartMaterialId(e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
            >
              {presets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-1">
            <label htmlFor="part-unit" className="block text-sm font-medium text-[#231F1D] mb-1.5">
              {t('measure.unit')}
            </label>
            <select
              id="part-unit"
              value={partUnit}
              onChange={(e) => setPartUnit(e.target.value as LengthUnit)}
              className="min-h-[48px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
            >
              {LENGTH_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <NumericUnitInput
            id="part-len"
            label={t('measure.length')}
            value={partLength}
            onChange={setPartLength}
            unitLabel={partUnit}
          />
          <NumericUnitInput
            id="part-wid"
            label={t('measure.width')}
            value={partWidth}
            onChange={setPartWidth}
            unitLabel={partUnit}
          />
          <NumericUnitInput
            id="part-thick"
            label={t('cutlist.thickness')}
            value={partThickness}
            onChange={setPartThickness}
            unitLabel={partUnit}
          />
          <NumericUnitInput
            id="part-qty"
            label={t('materials.quantity')}
            value={partQty}
            onChange={setPartQty}
            unitLabel="pcs"
            step="1"
          />
          <div className="col-span-2 lg:col-span-1 flex flex-col gap-1.5">
            <label htmlFor="part-grain" className="text-sm font-medium text-[#231F1D]">
              {t('grain.label')}
            </label>
            <select
              id="part-grain"
              value={partGrain}
              onChange={(e) => setPartGrain(e.target.value as GrainLock)}
              className="min-h-[48px] rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-medium text-[#231F1D]"
            >
              <option value="none">{t('grain.none')}</option>
              <option value="length">{t('grain.length')}</option>
              <option value="width">{t('grain.width')}</option>
            </select>
          </div>
        </div>

        {partError && (
          <p className="text-xs font-medium text-red-700" role="alert">
            {partError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#231F1D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#3A332E]"
          >
            <Plus className="h-4 w-4" />
            <span>{editingPartId ? t('cutlist.updatePart') : t('cutlist.addPart')}</span>
          </button>
          {editingPartId && (
            <button
              type="button"
              onClick={resetPartForm}
              className="inline-flex min-h-[46px] items-center rounded-xl border border-[#D0C3B4] px-4 py-2.5 text-sm font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
            >
              {t('cutlist.cancelEdit')}
            </button>
          )}
        </div>
      </form>

      {/* Printable & Organized Cut List Summary */}
      <section className="print-surface space-y-5 rounded-2xl border border-[#E5DDD2] bg-white p-5">
        <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-[#231F1D]">{title || 'Cut List'}</h3>
            <p className="font-mono-num text-xs text-[#5C524A]">
              {summary.totalPartsCount} pcs · {t('materials.netArea')}:{' '}
              {formatMeasure(summary.totalNetAreaSqM, 3)} m² · {t('materials.grossArea')}:{' '}
              {formatMeasure(summary.totalGrossAreaSqM, 3)} m² ({formatMeasure(safeWastage, 1)}%)
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={parts.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
            >
              <Printer className="h-4 w-4" />
              <span>{t('cutlist.print')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={parts.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>{t('cutlist.exportCsv')}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              disabled={parts.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" />
              <span>{t('cutlist.share')}</span>
            </button>
            {onOptimiseCutList && (
              <button
                type="button"
                onClick={() => {
                  const now = new Date().toISOString();
                  onOptimiseCutList({
                    id: listId,
                    projectId: projectId || null,
                    title: title.trim() || 'Cut List',
                    wastagePercent: safeWastage,
                    parts,
                    createdAt: existingList?.createdAt ?? now,
                    updatedAt: now,
                  });
                }}
                disabled={parts.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3A332E] disabled:opacity-50"
              >
                <LayoutGrid className="h-4 w-4" />
                <span>{t('cutlist.optimiseSheets')}</span>
              </button>
            )}
            {onEdgeBandCutList && (
              <button
                type="button"
                onClick={() => {
                  const now = new Date().toISOString();
                  onEdgeBandCutList({
                    id: listId,
                    projectId: projectId || null,
                    title: title.trim() || 'Cut List',
                    wastagePercent: safeWastage,
                    parts,
                    createdAt: existingList?.createdAt ?? now,
                    updatedAt: now,
                  });
                }}
                disabled={parts.length === 0}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
              >
                <Scissors className="h-4 w-4 text-[#6B4423]" />
                <span>{t('cutlist.edgeBanding')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSendToCost}
              disabled={parts.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
            >
              <Calculator className="h-4 w-4" />
              <span>{t('cutlist.sendToCost')}</span>
            </button>
          </div>
        </div>

        {parts.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5C524A]">{t('cutlist.emptyParts')}</p>
        ) : (
          <div className="space-y-6">
            {summary.groups.map((group) => (
              <div key={group.materialPresetId} className="space-y-3">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between bg-[#F3ECE2] rounded-xl px-4 py-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#231F1D]">
                      {group.materialName}
                    </p>
                    <p className="font-mono-num text-xs text-[#5C524A]">
                      {group.totalPartCount} pcs · {t('materials.netArea')}{' '}
                      {formatMeasure(group.netAreaSqM, 3)} m² · {t('materials.grossArea')}{' '}
                      {formatMeasure(group.grossAreaSqM, 3)} m²
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-mono-num text-sm font-bold text-[#4A2E17]">
                      {group.estimatedRequiredUnits}{' '}
                      {group.unitType === 'sheet'
                        ? t('cutlist.sheetsWord')
                        : t('cutlist.lengthsWord')}{' '}
                      ({t('cutlist.exactWord')} {formatMeasure(group.exactRequiredUnits, 2)})
                    </p>
                    {group.unitType === 'linear' && (
                      <p className="font-mono-num text-xs text-[#5C524A]">
                        {formatMeasure(fromMm(group.grossLinearMm, 'ft'), 2)} ft
                      </p>
                    )}
                    {group.estimatedCostLkr !== null && (
                      <p className="font-mono-num text-xs font-semibold text-[#B45309]">
                        {formatCurrencyLkr(group.estimatedCostLkr)}
                      </p>
                    )}
                  </div>
                </div>

                {group.oversizedPartNames.length > 0 && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
                    <span>
                      {t('materials.oversizedWarning')} ({group.oversizedPartNames.join(', ')})
                    </span>
                  </div>
                )}

                {/* Mobile Part Cards (< md) — Zero horizontal table overflow */}
                <div className="no-print space-y-2.5 md:hidden">
                  {group.parts.map((part) => (
                    <div
                      key={`mob-${part.id}`}
                      className={`rounded-xl border p-3.5 space-y-2 ${
                        editingPartId === part.id
                          ? 'border-[#D97706] bg-[#FEF3C7]/30'
                          : 'border-[#E5DDD2] bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#231F1D] truncate">{part.name}</p>
                          <p className="font-mono-num mt-0.5 text-xs text-[#231F1D]">
                            {formatMeasure(part.length, 3)} × {formatMeasure(part.width, 3)} ×{' '}
                            {formatMeasure(part.thickness, 3)} {part.unit}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#5C524A]">
                            {part.quantity} pcs · {t(`grain.${part.grainLock ?? 'none'}`)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleStartEditPart(part)}
                            aria-label={`${t('common.edit')} ${part.name}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D0C3B4] bg-white text-[#231F1D]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicatePart(part)}
                            aria-label={`${t('cutlist.duplicatePart')} ${part.name}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D0C3B4] bg-white text-[#231F1D]"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePart(part.id)}
                            aria-label={`${t('common.delete')} ${part.name}`}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5DDD2] bg-white text-[#5C524A] hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop & Print Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5DDD2] text-xs font-semibold text-[#5C524A]">
                        <th className="py-2 pr-3">{t('cutlist.partName')}</th>
                        <th className="py-2 px-3 text-right">{t('measure.length')}</th>
                        <th className="py-2 px-3 text-right">{t('measure.width')}</th>
                        <th className="py-2 px-3 text-right">{t('cutlist.thickness')}</th>
                        <th className="py-2 px-3 text-right">{t('materials.quantity')}</th>
                        <th className="py-2 px-3 text-left">{t('grain.label')}</th>
                        <th className="no-print py-2 pl-3 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DE]">
                      {group.parts.map((part) => (
                        <tr
                          key={part.id}
                          className={editingPartId === part.id ? 'bg-[#FEF3C7]/30' : undefined}
                        >
                          <td className="py-2.5 pr-3 font-medium text-[#231F1D]">{part.name}</td>
                          <td className="font-mono-num py-2.5 px-3 text-right text-[#231F1D]">
                            {formatMeasure(part.length, 3)} {part.unit}
                          </td>
                          <td className="font-mono-num py-2.5 px-3 text-right text-[#231F1D]">
                            {formatMeasure(part.width, 3)} {part.unit}
                          </td>
                          <td className="font-mono-num py-2.5 px-3 text-right text-[#5C524A]">
                            {formatMeasure(part.thickness, 3)} {part.unit}
                          </td>
                          <td className="font-mono-num py-2.5 px-3 text-right font-bold text-[#231F1D]">
                            {part.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#5C524A]">
                            {t(`grain.${part.grainLock ?? 'none'}`)}
                          </td>
                          <td className="no-print py-2.5 pl-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEditPart(part)}
                                aria-label={`${t('common.edit')} ${part.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-[#F3ECE2] hover:text-[#231F1D]"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicatePart(part)}
                                aria-label={`${t('cutlist.duplicatePart')} ${part.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-[#F3ECE2] hover:text-[#231F1D]"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemovePart(part.id)}
                                aria-label={`${t('common.delete')} ${part.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Cut Lists Switcher */}
      <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-5">
        <h3 className="font-display text-base font-bold text-[#231F1D] mb-3">
          {t('cutlist.savedLists')} ({cutLists.length})
        </h3>
        {cutLists.length === 0 ? (
          <p className="text-sm text-[#5C524A]">{t('cutlist.emptySavedLists')}</p>
        ) : (
          <div className="divide-y divide-[#EFE8DE]">
            {cutLists.map((list) => (
              <div
                key={list.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <button
                  type="button"
                  onClick={() => loadListIntoEditor(list)}
                  className="text-left min-w-0 flex-1 rounded-lg px-2 py-1 -mx-2 hover:bg-[#FAF7F2] transition-colors"
                >
                  <p
                    className={`text-sm font-semibold truncate ${
                      list.id === listId ? 'text-[#B45309]' : 'text-[#231F1D]'
                    }`}
                  >
                    {list.title}
                  </p>
                  <p className="font-mono-num text-xs text-[#5C524A]">
                    {list.parts.reduce((s, p) => s + p.quantity, 0)} pcs · {list.wastagePercent}%
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteCutList(list.id)}
                  aria-label={`${t('common.delete')} ${list.title}`}
                  className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-[#E5DDD2] text-[#5C524A] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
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
