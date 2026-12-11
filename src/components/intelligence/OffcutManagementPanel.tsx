import React, { useMemo, useState } from 'react';
import { Check, LayoutGrid, Plus, RotateCw, Search, Trash2 } from 'lucide-react';
import type {
  CutList,
  GrainLock,
  LengthUnit,
  MaterialCategory,
  MaterialPreset,
  OffcutStatus,
  SavedOffcut,
} from '../../types/karumate';
import {
  LENGTH_UNITS,
  cleanFloat,
  formatMeasure,
  parseStrictPositiveNumber,
  toMm,
} from '../../calculations/units';
import {
  findMatchingOffcuts,
  matchCutListPartsAgainstOffcuts,
} from '../../calculations/workshopIntelligence';
import { createId } from '../../hooks/useWorkshopStore';
import { useI18n } from '../../i18n/I18nContext';

interface OffcutManagementPanelProps {
  defaultUnit: LengthUnit;
  presets: MaterialPreset[];
  cutLists: CutList[];
  savedOffcuts: SavedOffcut[];
  onSaveOffcut: (offcut: SavedOffcut) => Promise<void>;
  onDeleteOffcut: (id: string) => Promise<void>;
  onOpenInOptimizer: (cutList: CutList) => void;
}

const CATEGORIES: MaterialCategory[] = ['plywood', 'mdf', 'melamine', 'timber', 'other'];

export const OffcutManagementPanel: React.FC<OffcutManagementPanelProps> = ({
  defaultUnit,
  presets,
  cutLists,
  savedOffcuts,
  onSaveOffcut,
  onDeleteOffcut,
  onOpenInOptimizer,
}) => {
  const { t } = useI18n();

  // Save new offcut form state
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('plywood');
  const [presetId, setPresetId] = useState<string>('');
  const [lenRaw, setLenRaw] = useState('');
  const [widRaw, setWidRaw] = useState('');
  const [thickRaw, setThickRaw] = useState('18');
  const [unit, setUnit] = useState<LengthUnit>(defaultUnit);
  const [qtyRaw, setQtyRaw] = useState('1');
  const [grain, setGrain] = useState<GrainLock>('none');
  const [location, setLocation] = useState('');
  const [sourceJob, setSourceJob] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  // Reusable piece finder state
  const [findLenRaw, setFindLenRaw] = useState('');
  const [findWidRaw, setFindWidRaw] = useState('');
  const [findThickRaw, setFindThickRaw] = useState('');
  const [findUnit, setFindUnit] = useState<LengthUnit>('mm');
  const [findCategory, setFindCategory] = useState<MaterialCategory | 'all'>('all');
  const [findKerfRaw, setFindKerfRaw] = useState('3.2');
  const [findAllowRotation, setFindAllowRotation] = useState(true);
  const [includeReserved, setIncludeReserved] = useState(false);

  // Inventory list filter & CutList scanner
  const [statusFilter, setStatusFilter] = useState<'all' | OffcutStatus>('all');
  const [scanCutListId, setScanCutListId] = useState<string>(cutLists[0]?.id ?? '');

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const len = parseStrictPositiveNumber(lenRaw);
    const wid = parseStrictPositiveNumber(widRaw);
    const thick = parseStrictPositiveNumber(thickRaw);
    const qty = parseStrictPositiveNumber(qtyRaw);

    if (!label.trim()) {
      setFormError(t('validation.requiredField'));
      return;
    }
    if (len === null || wid === null || thick === null) {
      setFormError(t('validation.positiveLength'));
      return;
    }
    if (qty === null || !Number.isInteger(qty)) {
      setFormError(t('validation.positiveIntegerQty'));
      return;
    }

    const record: SavedOffcut = {
      id: createId('offcut'),
      label: label.trim(),
      materialPresetId: presetId || null,
      materialCategory: category,
      lengthMm: cleanFloat(toMm(len, unit), 2),
      widthMm: cleanFloat(toMm(wid, unit), 2),
      thicknessMm: cleanFloat(thick, 2),
      quantity: qty,
      grainDirection: grain,
      location: location.trim(),
      sourceJob: sourceJob.trim(),
      status: 'available',
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    await onSaveOffcut(record);
    setLabel('');
    setLenRaw('');
    setWidRaw('');
    setQtyRaw('1');
    setLocation('');
    setSourceJob('');
    setNotes('');
  };

  const handleChangeStatus = async (offcut: SavedOffcut, nextStatus: OffcutStatus) => {
    await onSaveOffcut({ ...offcut, status: nextStatus });
  };

  const findLenNum = parseStrictPositiveNumber(findLenRaw);
  const findWidNum = parseStrictPositiveNumber(findWidRaw);
  const findThickNum = parseStrictPositiveNumber(findThickRaw);
  const finderActive = findLenNum !== null && findWidNum !== null;

  const matches = useMemo(() => {
    if (!finderActive || findLenNum === null || findWidNum === null) return [];
    const kerfVal = Number(findKerfRaw);
    return findMatchingOffcuts(savedOffcuts, {
      requiredLengthMm: toMm(findLenNum, findUnit),
      requiredWidthMm: toMm(findWidNum, findUnit),
      requiredThicknessMm: findThickNum ?? null,
      materialCategory: findCategory,
      allowRotation: findAllowRotation,
      kerfMm: Number.isFinite(kerfVal) && kerfVal >= 0 ? kerfVal : 3.2,
      includeReserved,
    });
  }, [
    finderActive,
    findLenNum,
    findWidNum,
    findUnit,
    findThickNum,
    findCategory,
    findAllowRotation,
    findKerfRaw,
    includeReserved,
    savedOffcuts,
  ]);

  const scannedCutList = cutLists.find((c) => c.id === scanCutListId) ?? null;
  const cutListScanResults = useMemo(() => {
    if (!scannedCutList) return [];
    return matchCutListPartsAgainstOffcuts(scannedCutList, savedOffcuts, 3.2);
  }, [scannedCutList, savedOffcuts]);

  const filteredOffcuts = useMemo(() => {
    return savedOffcuts.filter((o) => {
      const st = o.status ?? 'available';
      return statusFilter === 'all' ? true : st === statusFilter;
    });
  }, [savedOffcuts, statusFilter]);

  const availableAreaSqM = useMemo(
    () =>
      savedOffcuts
        .filter((o) => (o.status ?? 'available') === 'available')
        .reduce(
          (sum, o) => sum + ((o.lengthMm * o.widthMm) / 1_000_000) * (o.quantity ?? 1),
          0
        ),
    [savedOffcuts]
  );

  return (
    <div className="space-y-6">
      {/* Top 2-Column Workspace: Save Leftover Piece + Reusable Piece Finder */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Log Leftover Timber / Board */}
        <form
          onSubmit={handleSaveNew}
          className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5 self-start"
        >
          <div>
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              {t('intel.offcuts.addTitle')}
            </h3>
            <p className="mt-0.5 text-xs text-[#5C524A]">{t('intel.offcuts.addSub')}</p>
          </div>

          <div>
            <label htmlFor="off-mgmt-label" className="block text-sm font-medium text-[#231F1D] mb-1">
              {t('intel.offcuts.labelField')}
            </label>
            <input
              id="off-mgmt-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Teak Plinth Remnant"
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="off-mgmt-cat" className="block text-xs font-medium text-[#231F1D] mb-1">
                Material Type
              </label>
              <select
                id="off-mgmt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="off-mgmt-preset" className="block text-xs font-medium text-[#231F1D] mb-1">
                Link Stock Preset (Opt.)
              </label>
              <select
                id="off-mgmt-preset"
                value={presetId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPresetId(id);
                  const found = presets.find((p) => p.id === id);
                  if (found) {
                    setCategory(found.category);
                    setThickRaw(String(found.thicknessMm));
                  }
                }}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
              >
                <option value="">Unspecified stock</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label htmlFor="off-mgmt-len" className="block text-xs font-medium text-[#231F1D] mb-1">
                Length
              </label>
              <input
                id="off-mgmt-len"
                type="number"
                inputMode="decimal"
                value={lenRaw}
                onChange={(e) => setLenRaw(e.target.value)}
                placeholder="950"
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="off-mgmt-wid" className="block text-xs font-medium text-[#231F1D] mb-1">
                Width
              </label>
              <input
                id="off-mgmt-wid"
                type="number"
                inputMode="decimal"
                value={widRaw}
                onChange={(e) => setWidRaw(e.target.value)}
                placeholder="420"
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="off-mgmt-unit" className="block text-xs font-medium text-[#231F1D] mb-1">
                Unit
              </label>
              <select
                id="off-mgmt-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as LengthUnit)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2 text-sm"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="off-mgmt-thick" className="block text-xs font-medium text-[#231F1D] mb-1">
                Thick (mm)
              </label>
              <input
                id="off-mgmt-thick"
                type="number"
                inputMode="decimal"
                value={thickRaw}
                onChange={(e) => setThickRaw(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="off-mgmt-qty" className="block text-xs font-medium text-[#231F1D] mb-1">
                Qty (pcs)
              </label>
              <input
                id="off-mgmt-qty"
                type="number"
                inputMode="numeric"
                value={qtyRaw}
                onChange={(e) => setQtyRaw(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="off-mgmt-grain" className="block text-xs font-medium text-[#231F1D] mb-1">
                Grain Direction
              </label>
              <select
                id="off-mgmt-grain"
                value={grain}
                onChange={(e) => setGrain(e.target.value as GrainLock)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
              >
                <option value="none">{t('grain.none')}</option>
                <option value="length">{t('grain.length')}</option>
                <option value="width">{t('grain.width')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="off-mgmt-loc" className="block text-xs font-medium text-[#231F1D] mb-1">
                Rack / Shelf Location
              </label>
              <input
                id="off-mgmt-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Rack A-3"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="off-mgmt-source" className="block text-xs font-medium text-[#231F1D] mb-1">
                Source Job (Opt.)
              </label>
              <input
                id="off-mgmt-source"
                type="text"
                value={sourceJob}
                onChange={(e) => setSourceJob(e.target.value)}
                placeholder="e.g. Master Wardrobe"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="off-mgmt-notes" className="block text-xs font-medium text-[#231F1D] mb-1">
              Notes
            </label>
            <input
              id="off-mgmt-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Edge condition, defects, etc."
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
          >
            <Plus className="h-4 w-4" />
            <span>{t('intel.offcuts.saveBtn')}</span>
          </button>
        </form>

        {/* Right: Reusable Piece Finder + Cut List Scanner */}
        <section className="space-y-5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                {t('intel.offcuts.finderTitle')}
              </h3>
              <span className="font-mono-num text-xs text-[#5C524A]">
                {formatMeasure(availableAreaSqM, 2)} m² ready stock
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#5C524A]">{t('intel.offcuts.finderSub')}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label htmlFor="find-off-len" className="block text-xs font-medium text-[#231F1D] mb-1">
                Need Length
              </label>
              <input
                id="find-off-len"
                type="number"
                inputMode="decimal"
                value={findLenRaw}
                onChange={(e) => setFindLenRaw(e.target.value)}
                placeholder="400"
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="find-off-wid" className="block text-xs font-medium text-[#231F1D] mb-1">
                Need Width
              </label>
              <input
                id="find-off-wid"
                type="number"
                inputMode="decimal"
                value={findWidRaw}
                onChange={(e) => setFindWidRaw(e.target.value)}
                placeholder="900"
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="find-off-unit" className="block text-xs font-medium text-[#231F1D] mb-1">
                Unit
              </label>
              <select
                id="find-off-unit"
                value={findUnit}
                onChange={(e) => setFindUnit(e.target.value as LengthUnit)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-sm"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="find-off-thick" className="block text-xs font-medium text-[#231F1D] mb-1">
                Thick (mm, opt.)
              </label>
              <input
                id="find-off-thick"
                type="number"
                inputMode="decimal"
                value={findThickRaw}
                onChange={(e) => setFindThickRaw(e.target.value)}
                placeholder="Any"
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="find-off-cat" className="block text-xs font-medium text-[#231F1D] mb-1">
                Material
              </label>
              <select
                id="find-off-cat"
                value={findCategory}
                onChange={(e) => setFindCategory(e.target.value as MaterialCategory | 'all')}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-sm"
              >
                <option value="all">All Materials</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#231F1D]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={findAllowRotation}
                onChange={(e) => setFindAllowRotation(e.target.checked)}
                className="h-4 w-4 accent-[#D97706]"
              />
              <span>Allow 90° Rotation (Free-Grain)</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeReserved}
                onChange={(e) => setIncludeReserved(e.target.checked)}
                className="h-4 w-4 accent-[#D97706]"
              />
              <span>Include Reserved Offcuts</span>
            </label>
            <div className="flex items-center gap-1.5">
              <label htmlFor="find-off-kerf" className="text-[#5C524A]">
                Kerf (mm):
              </label>
              <input
                id="find-off-kerf"
                type="number"
                inputMode="decimal"
                value={findKerfRaw}
                onChange={(e) => setFindKerfRaw(e.target.value)}
                className="font-mono-num h-8 w-16 rounded-lg border border-[#D0C3B4] px-2 text-xs"
              />
            </div>
          </div>

          {finderActive ? (
            <div className="space-y-2 border-t border-[#EFE8DE] pt-4">
              <p className="text-xs font-bold text-[#231F1D]">
                Matching Reusable Pieces ({matches.length})
              </p>
              {matches.length === 0 ? (
                <p className="text-sm text-[#5C524A]">
                  No available offcut fits {findLenRaw} × {findWidRaw} {findUnit} with current kerf/grain filters.
                </p>
              ) : (
                <div className="divide-y divide-[#EFE8DE]">
                  {matches.map((m) => (
                    <div
                      key={m.offcut.id}
                      className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#231F1D]">
                          {m.offcut.label}
                          {m.rotated ? ' · Rotate 90° to fit' : ''}
                        </p>
                        <div className="font-mono-num mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C524A]">
                          <span className="whitespace-nowrap">
                            {Math.round(m.offcut.lengthMm)} × {Math.round(m.offcut.widthMm)} ×{' '}
                            {m.offcut.thicknessMm} mm
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">Yield {m.utilizationPercent}%</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">Remnant {m.leftoverAreaSqM} m²</span>
                          {m.offcut.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="whitespace-nowrap">{m.offcut.location}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {m.rotated && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309]">
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>90°</span>
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void handleChangeStatus(
                              m.offcut,
                              (m.offcut.status ?? 'available') === 'reserved'
                                ? 'available'
                                : 'reserved'
                            )
                          }
                          className="min-h-[36px] rounded-lg border border-[#D0C3B4] px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#FAF7F2]"
                        >
                          {(m.offcut.status ?? 'available') === 'reserved'
                            ? 'Unreserve'
                            : 'Reserve for Job'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 border-t border-[#EFE8DE] pt-4 text-xs text-[#5C524A]">
              <Search className="h-4 w-4 shrink-0 text-[#8A7D70]" />
              <span>
                Enter required piece dimensions above to rank the tightest-fitting workshop offcuts automatically.
              </span>
            </div>
          )}

          {/* Scan Saved Cut List against Offcuts */}
          {cutLists.length > 0 && (
            <div className="space-y-3 border-t border-[#EFE8DE] pt-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-display text-sm font-bold text-[#231F1D]">
                    Check Existing Cut List Against Offcuts
                  </h4>
                  <p className="text-xs text-[#5C524A]">
                    Identify parts you can cut from existing remnants before opening new sheets.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Select cut list to scan for offcuts"
                    value={scanCutListId}
                    onChange={(e) => setScanCutListId(e.target.value)}
                    className="min-h-[38px] rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs font-medium text-[#231F1D]"
                  >
                    {cutLists.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  {scannedCutList && (
                    <button
                      type="button"
                      onClick={() => onOpenInOptimizer(scannedCutList)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#231F1D] px-3 text-xs font-semibold text-white hover:bg-[#3A332E] whitespace-nowrap"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span>Optimise</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#EFE8DE] text-[#5C524A]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Part</th>
                      <th className="py-2 pr-3 font-semibold">Required Size</th>
                      <th className="py-2 pr-3 font-semibold text-right">Qty</th>
                      <th className="py-2 font-semibold">Best Reusable Offcut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {cutListScanResults.map((row) => (
                      <tr key={row.partId}>
                        <td className="py-2 pr-3 font-medium text-[#231F1D]">{row.partName}</td>
                        <td className="font-mono-num py-2 pr-3 text-[#5C524A]">
                          {row.requiredLengthMm} × {row.requiredWidthMm} × {row.requiredThicknessMm} mm
                        </td>
                        <td className="font-mono-num py-2 pr-3 text-right">{row.quantity}</td>
                        <td className="py-2">
                          {row.bestMatch ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <Check className="h-3.5 w-3.5 shrink-0" />
                              <span>
                                {row.bestMatch.offcut.label} ({row.bestMatch.utilizationPercent}% fit)
                              </span>
                            </span>
                          ) : (
                            <span className="text-[#8A7D70]">Needs new full sheet</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Saved Offcuts Ledger */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#EFE8DE] pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Saved Offcut Inventory ({filteredOffcuts.length})
            </h3>
            <p className="text-xs text-[#5C524A]">
              Synced directly with AI Cut Optimizer — mark pieces Reserved or Used as they enter production.
            </p>
          </div>
          <div className="inline-flex flex-wrap max-w-full gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1 self-start">
            {(['all', 'available', 'reserved', 'used'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === st ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredOffcuts.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5C524A]">
            No offcuts in this filter view. Log a leftover board using the form above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#EFE8DE] text-xs text-[#5C524A]">
                <tr>
                  <th className="py-2.5 pr-4 font-semibold">Board / Remnant</th>
                  <th className="py-2.5 pr-4 font-semibold">Dimensions (L × W × T)</th>
                  <th className="py-2.5 pr-4 font-semibold">Qty & Location</th>
                  <th className="py-2.5 pr-4 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filteredOffcuts.map((off) => {
                  const status = off.status ?? 'available';
                  return (
                    <tr key={off.id} className="hover:bg-[#FAF7F2]">
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-[#231F1D]">{off.label}</p>
                        <p className="text-xs text-[#5C524A]">
                          {(off.materialCategory ?? 'board').toUpperCase()} ·{' '}
                          {t(`grain.${off.grainDirection}`)}
                          {off.sourceJob ? ` · From: ${off.sourceJob}` : ''}
                        </p>
                      </td>
                      <td className="font-mono-num py-3 pr-4 text-xs text-[#231F1D]">
                        {Math.round(off.lengthMm)} × {Math.round(off.widthMm)} × {off.thicknessMm} mm
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#5C524A]">
                        <span className="font-mono-num font-semibold text-[#231F1D] whitespace-nowrap">
                          {off.quantity ?? 1} pcs
                        </span>
                        {off.location ? (
                          <span className="whitespace-nowrap"> · {off.location}</span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          aria-label={`Status for ${off.label}`}
                          value={status}
                          onChange={(e) =>
                            void handleChangeStatus(off, e.target.value as OffcutStatus)
                          }
                          className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-semibold ${
                            status === 'available'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : status === 'reserved'
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-[#D0C3B4] bg-[#F3ECE2] text-[#5C524A]'
                          }`}
                        >
                          <option value="available">Available</option>
                          <option value="reserved">Reserved</option>
                          <option value="used">Used</option>
                        </select>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void onDeleteOffcut(off.id)}
                          aria-label={`${t('common.delete')} ${off.label}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
