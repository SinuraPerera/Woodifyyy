import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, Plus, Trash2 } from 'lucide-react';
import type { CostLineItem, CutList, LengthUnit } from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import {
  calculateEdgeBanding,
  edgeBandingPartsFromCutList,
  edgeBandingToCostLineItem,
  edgeFlagsFromPreset,
  type EdgeBandingPartInput,
  type EdgeFlags,
} from '../calculations/edgeBanding';
import {
  LENGTH_UNITS,
  formatCurrencyLkr,
  formatMeasure,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
} from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface EdgeBandingPageProps {
  defaultUnit: LengthUnit;
  cutLists: CutList[];
  initialCutList: CutList | null;
  onClearInitialCutList: () => void;
  onSendToCostCalculator: (
    title: string,
    projectId: string | null,
    items: CostLineItem[]
  ) => void;
}

export const EdgeBandingPage: React.FC<EdgeBandingPageProps> = ({
  defaultUnit,
  cutLists,
  initialCutList,
  onClearInitialCutList,
  onSendToCostCalculator,
}) => {
  const { t } = useI18n();

  const [sourceCutListId, setSourceCutListId] = useState<string>(() => {
    if (initialCutList) return initialCutList.id;
    return cutLists[0]?.id ?? 'custom';
  });

  const [parts, setParts] = useState<EdgeBandingPartInput[]>(() => {
    const src = initialCutList ?? cutLists[0] ?? null;
    if (src && src.parts.length > 0) {
      return edgeBandingPartsFromCutList(src.parts);
    }
    return [
      {
        id: 'eb-sample-1',
        name: 'Wardrobe Door',
        length: 2000,
        width: 550,
        unit: 'mm',
        quantity: 2,
        edges: edgeFlagsFromPreset('all_four'),
      },
      {
        id: 'eb-sample-2',
        name: 'Internal Shelf',
        length: 572,
        width: 520,
        unit: 'mm',
        quantity: 4,
        edges: edgeFlagsFromPreset('front_only'),
      },
    ];
  });

  // Tape & roll settings
  const [overhangRaw, setOverhangRaw] = useState('30');
  const [wastageRaw, setWastageRaw] = useState('10');
  const [rollLengthRaw, setRollLengthRaw] = useState('50');
  const [tapeWidthRaw, setTapeWidthRaw] = useState('22');
  const [tapeThicknessRaw, setTapeThicknessRaw] = useState('0.8');
  const [rollPriceRaw, setRollPriceRaw] = useState('');

  // Add part inputs
  const [newName, setNewName] = useState('');
  const [newLen, setNewLen] = useState('');
  const [newWid, setNewWid] = useState('');
  const [newUnit, setNewUnit] = useState<LengthUnit>(defaultUnit);
  const [newQty, setNewQty] = useState('1');
  const [partError, setPartError] = useState('');

  useEffect(() => {
    if (!initialCutList) return;
    setSourceCutListId(initialCutList.id);
    setParts(edgeBandingPartsFromCutList(initialCutList.parts));
    onClearInitialCutList();
  }, [initialCutList, onClearInitialCutList]);

  const handleLoadCutList = (id: string) => {
    setSourceCutListId(id);
    if (id === 'custom') return;
    const found = cutLists.find((c) => c.id === id);
    if (!found) return;
    setParts(edgeBandingPartsFromCutList(found.parts));
  };

  const overhangParsed = parseNonNegativeNumber(overhangRaw) ?? 0;
  const wastageParsed = parseNonNegativeNumber(wastageRaw) ?? 0;
  const rollLenParsed = parseStrictPositiveNumber(rollLengthRaw) ?? 50;
  const tapeWidthParsed = parseStrictPositiveNumber(tapeWidthRaw) ?? 22;
  const tapeThickParsed = parseStrictPositiveNumber(tapeThicknessRaw) ?? 0.8;
  const rollPriceParsed = parseNonNegativeNumber(rollPriceRaw);

  const config = useMemo(
    () => ({
      overhangPerEdgeMm: overhangParsed,
      wastagePercent: Math.min(100, wastageParsed),
      rollLengthMeters: rollLenParsed,
      tapeWidthMm: tapeWidthParsed,
      tapeThicknessMm: tapeThickParsed,
      pricePerRollLkr: rollPriceParsed,
    }),
    [overhangParsed, wastageParsed, rollLenParsed, tapeWidthParsed, tapeThickParsed, rollPriceParsed]
  );

  const result = useMemo(() => calculateEdgeBanding(parts, config), [parts, config]);

  const handleToggleEdge = (partId: string, edgeKey: keyof EdgeFlags) => {
    setParts((prev) =>
      prev.map((p) =>
        p.id === partId ? { ...p, edges: { ...p.edges, [edgeKey]: !p.edges[edgeKey] } } : p
      )
    );
  };

  const handleApplyPreset = (
    partId: string,
    preset: 'front_only' | 'all_four' | 'two_long' | 'none'
  ) => {
    const flags = edgeFlagsFromPreset(preset);
    setParts((prev) => prev.map((p) => (p.id === partId ? { ...p, edges: flags } : p)));
  };

  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    setPartError('');
    const len = parseStrictPositiveNumber(newLen);
    const wid = parseStrictPositiveNumber(newWid);
    const qty = parseStrictPositiveNumber(newQty);
    if (!newName.trim()) {
      setPartError(t('validation.requiredField'));
      return;
    }
    if (len === null || wid === null) {
      setPartError(t('validation.positiveLength'));
      return;
    }
    if (qty === null || !Number.isInteger(qty)) {
      setPartError(t('validation.positiveIntegerQty'));
      return;
    }

    setSourceCutListId('custom');
    setParts((prev) => [
      ...prev,
      {
        id: createId('ebpart'),
        name: newName.trim(),
        length: len,
        width: wid,
        unit: newUnit,
        quantity: qty,
        edges: edgeFlagsFromPreset('front_only'),
      },
    ]);
    setNewName('');
    setNewLen('');
    setNewWid('');
    setNewQty('1');
  };

  const handleSendToCost = () => {
    const cutListObj = cutLists.find((c) => c.id === sourceCutListId);
    onSendToCostCalculator(
      cutListObj ? `${cutListObj.title} Edge Banding` : 'Edge Banding Material',
      cutListObj?.projectId ?? null,
      edgeBandingToCostLineItem(result, config)
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('edgebanding.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('edgebanding.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={handleSendToCost}
          disabled={result.rollsNeeded === 0}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 whitespace-nowrap"
        >
          <Calculator className="h-4 w-4" />
          <span>Send to Cost Calculator</span>
        </button>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-4 text-white">
          <p className="text-xs text-[#C4B7A6]">Total Length (w/ Trim &amp; Wastage)</p>
          <p className="font-mono-num mt-1 text-3xl font-extrabold text-[#F59E0B]">
            {formatMeasure(result.grossMeters, 2)} m
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#D6CBC0]">
            {formatMeasure(result.grossFeet, 1)} ft · Net {formatMeasure(result.netMeters, 2)} m
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs text-[#5C524A]">Banding Rolls Needed</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {result.rollsNeeded} roll(s)
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
            Exact {formatMeasure(result.exactRolls, 2)} × {rollLenParsed} m rolls
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs text-[#5C524A]">Total Banded Edges</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {result.totalBandedEdges}
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
            +{overhangParsed} mm trim overhang/edge
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs text-[#5C524A]">Estimated Banding Cost</p>
          <p className="font-mono-num mt-1 text-xl font-bold text-[#B45309]">
            {result.estimatedCostLkr !== null
              ? formatCurrencyLkr(result.estimatedCostLkr)
              : 'Enter roll price'}
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
            {tapeWidthParsed} × {tapeThickParsed} mm PVC/Veneer
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tape & Roll Config */}
        <section className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-4">
          <div>
            <label htmlFor="eb-source" className="block text-sm font-medium text-[#231F1D] mb-1">
              Load From Cut List
            </label>
            <select
              id="eb-source"
              value={sourceCutListId}
              onChange={(e) => handleLoadCutList(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
            >
              {cutLists.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.parts.reduce((s, p) => s + p.quantity, 0)} pcs)
                </option>
              ))}
              <option value="custom">Custom Pieces</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericUnitInput
              id="eb-roll-len"
              label="Roll Length"
              value={rollLengthRaw}
              onChange={setRollLengthRaw}
              unitLabel="m"
            />
            <NumericUnitInput
              id="eb-roll-price"
              label="Roll Price (Opt.)"
              value={rollPriceRaw}
              onChange={setRollPriceRaw}
              unitLabel="LKR"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericUnitInput
              id="eb-overhang"
              label="Trim Overhang / Edge"
              value={overhangRaw}
              onChange={setOverhangRaw}
              unitLabel="mm"
            />
            <NumericUnitInput
              id="eb-wastage"
              label="Wastage Buffer"
              value={wastageRaw}
              onChange={setWastageRaw}
              unitLabel="%"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericUnitInput
              id="eb-tape-w"
              label="Tape Width"
              value={tapeWidthRaw}
              onChange={setTapeWidthRaw}
              unitLabel="mm"
            />
            <NumericUnitInput
              id="eb-tape-t"
              label="Tape Thickness"
              value={tapeThicknessRaw}
              onChange={setTapeThicknessRaw}
              unitLabel="mm"
            />
          </div>
        </section>

        {/* Interactive Per-Piece Edge Selector */}
        <section className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-8">
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            Select Banded Edges per Piece
          </h3>

          <form onSubmit={handleAddPart} className="space-y-2.5 border-b border-[#EFE8DE] pb-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
              <input
                type="text"
                aria-label="Part name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Cabinet Side"
                className="col-span-2 min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Length"
                value={newLen}
                onChange={(e) => setNewLen(e.target.value)}
                placeholder="Length"
                className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Width"
                value={newWid}
                onChange={(e) => setNewWid(e.target.value)}
                placeholder="Width"
                className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
              <select
                aria-label="Unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as LengthUnit)}
                className="min-h-[42px] rounded-xl border border-[#D0C3B4] bg-white px-2 text-sm"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="numeric"
                aria-label="Quantity"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder="Qty"
                className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              {partError ? (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {partError}
                </p>
              ) : (
                <span className="text-xs text-[#5C524A]">
                  Toggle L1 / L2 (long edges) and W1 / W2 (short edges) below.
                </span>
              )}
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-4 text-xs font-semibold text-white hover:bg-[#3A332E]"
              >
                <Plus className="h-4 w-4" />
                <span>Add Piece</span>
              </button>
            </div>
          </form>

          {parts.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5C524A]">
              Add components above or load a saved Cut List to calculate edge banding.
            </p>
          ) : (
            <div className="divide-y divide-[#EFE8DE]">
              {parts.map((part) => {
                const pieceSummary = result.pieces.find((x) => x.id === part.id);
                return (
                  <div
                    key={part.id}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#231F1D] truncate">
                          {part.name} (Qty {part.quantity})
                        </p>
                        <button
                          type="button"
                          onClick={() => setParts((prev) => prev.filter((x) => x.id !== part.id))}
                          aria-label={`Delete ${part.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700 sm:hidden"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="font-mono-num text-xs text-[#5C524A]">
                        {formatMeasure(part.length, 2)} × {formatMeasure(part.width, 2)} {part.unit} · Gross{' '}
                        {formatMeasure(pieceSummary?.grossTotalMeters ?? 0, 2)} m
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(part.id, 'front_only')}
                          className="rounded-md border border-[#E5DDD2] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold text-[#4A2E17] hover:border-[#D97706]"
                        >
                          Front Edge (L1)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(part.id, 'two_long')}
                          className="rounded-md border border-[#E5DDD2] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold text-[#4A2E17] hover:border-[#D97706]"
                        >
                          2 Long
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyPreset(part.id, 'all_four')}
                          className="rounded-md border border-[#E5DDD2] bg-[#FAF7F2] px-2 py-1 text-[11px] font-semibold text-[#4A2E17] hover:border-[#D97706]"
                        >
                          All 4 Edges
                        </button>
                      </div>
                    </div>

                    {/* Interactive Mini Rectangle Edge Selector */}
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="grid grid-cols-3 gap-1 w-36">
                        <div />
                        <button
                          type="button"
                          aria-label={`Toggle top long edge for ${part.name}`}
                          onClick={() => handleToggleEdge(part.id, 'top')}
                          className={`min-h-[26px] rounded text-[10px] font-bold transition-colors ${
                            part.edges.top
                              ? 'bg-[#D97706] text-white'
                              : 'border border-[#D0C3B4] bg-[#FAF7F2] text-[#5C524A]'
                          }`}
                        >
                          L1
                        </button>
                        <div />
                        <button
                          type="button"
                          aria-label={`Toggle left short edge for ${part.name}`}
                          onClick={() => handleToggleEdge(part.id, 'left')}
                          className={`min-h-[34px] rounded text-[10px] font-bold transition-colors ${
                            part.edges.left
                              ? 'bg-[#D97706] text-white'
                              : 'border border-[#D0C3B4] bg-[#FAF7F2] text-[#5C524A]'
                          }`}
                        >
                          W1
                        </button>
                        <div className="flex items-center justify-center rounded border border-[#E5DDD2] bg-[#EFE5D8] text-[10px] font-mono-num text-[#6B4423]">
                          {part.edges.top || part.edges.bottom || part.edges.left || part.edges.right
                            ? 'Banded'
                            : 'Raw'}
                        </div>
                        <button
                          type="button"
                          aria-label={`Toggle right short edge for ${part.name}`}
                          onClick={() => handleToggleEdge(part.id, 'right')}
                          className={`min-h-[34px] rounded text-[10px] font-bold transition-colors ${
                            part.edges.right
                              ? 'bg-[#D97706] text-white'
                              : 'border border-[#D0C3B4] bg-[#FAF7F2] text-[#5C524A]'
                          }`}
                        >
                          W2
                        </button>
                        <div />
                        <button
                          type="button"
                          aria-label={`Toggle bottom long edge for ${part.name}`}
                          onClick={() => handleToggleEdge(part.id, 'bottom')}
                          className={`min-h-[26px] rounded text-[10px] font-bold transition-colors ${
                            part.edges.bottom
                              ? 'bg-[#D97706] text-white'
                              : 'border border-[#D0C3B4] bg-[#FAF7F2] text-[#5C524A]'
                          }`}
                        >
                          L2
                        </button>
                        <div />
                      </div>

                      <button
                        type="button"
                        onClick={() => setParts((prev) => prev.filter((x) => x.id !== part.id))}
                        aria-label={`Delete ${part.name}`}
                        className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
