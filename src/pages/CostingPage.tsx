import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Printer, Save, Share2, Trash2 } from 'lucide-react';
import type {
  CostEstimate,
  CostLineItem,
  MaterialPreset,
  PricingMode,
  Project,
  WorkshopSettings,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import { calculateCostEstimate, formatQuotationShareText } from '../calculations/costing';
import { formatCurrencyLkr } from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface CostingPageProps {
  settings: WorkshopSettings;
  presets: MaterialPreset[];
  projects: Project[];
  costEstimates: CostEstimate[];
  draftFromCutList: {
    title: string;
    projectId: string | null;
    items: CostLineItem[];
  } | null;
  onClearDraftFromCutList: () => void;
  onSaveEstimate: (estimate: CostEstimate) => Promise<void>;
  onDeleteEstimate: (id: string) => Promise<void>;
}

export const CostingPage: React.FC<CostingPageProps> = ({
  settings,
  presets,
  projects,
  costEstimates,
  draftFromCutList,
  onClearDraftFromCutList,
  onSaveEstimate,
  onDeleteEstimate,
}) => {
  const { t } = useI18n();

  const [estimateId, setEstimateId] = useState<string>(() => createId('quote'));
  const [title, setTitle] = useState('Custom Furniture Quotation');
  const [projectId, setProjectId] = useState<string>('');
  const [materialItems, setMaterialItems] = useState<CostLineItem[]>([]);
  const [labourCost, setLabourCost] = useState('0');
  const [transportCost, setTransportCost] = useState('0');
  const [additionalExpenses, setAdditionalExpenses] = useState('0');
  const [profitPercent, setProfitPercent] = useState('20');
  const [pricingMode, setPricingMode] = useState<PricingMode>(settings.pricingMode);
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState('');

  // Quick Add Material Line state
  const [newLineLabel, setNewLineLabel] = useState('');
  const [newLineQty, setNewLineQty] = useState('1');
  const [newLineUnit, setNewLineUnit] = useState('sheets');
  const [newLinePrice, setNewLinePrice] = useState('');
  const [lineError, setLineError] = useState('');

  useEffect(() => {
    if (draftFromCutList) {
      setEstimateId(createId('quote'));
      setTitle(draftFromCutList.title);
      setProjectId(draftFromCutList.projectId ?? '');
      setMaterialItems(draftFromCutList.items);
      onClearDraftFromCutList();
    }
  }, [draftFromCutList, onClearDraftFromCutList]);

  const calc = useMemo(
    () =>
      calculateCostEstimate({
        materialItems,
        labourCostRaw: labourCost,
        transportCostRaw: transportCost,
        additionalExpensesRaw: additionalExpenses,
        profitPercentRaw: profitPercent,
        pricingMode,
      }),
    [materialItems, labourCost, transportCost, additionalExpenses, profitPercent, pricingMode]
  );

  const handleAddLineItem = (e: React.FormEvent) => {
    e.preventDefault();
    setLineError('');
    const qty = Number(newLineQty);
    const price = newLinePrice.trim() === '' ? 0 : Number(newLinePrice);
    if (!newLineLabel.trim()) {
      setLineError(t('validation.requiredField'));
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setLineError(t('validation.positiveLength'));
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setLineError(t('validation.nonNegativeAmount'));
      return;
    }

    const item: CostLineItem = {
      id: createId('line'),
      label: newLineLabel.trim(),
      materialPresetId: null,
      quantity: qty,
      unitLabel: newLineUnit.trim() || 'pcs',
      unitPriceLkr: price,
      lineTotalLkr: qty * price,
    };
    setMaterialItems((prev) => [...prev, item]);
    setNewLineLabel('');
    setNewLineQty('1');
    setNewLinePrice('');
  };

  const handleUpdateLineItem = (
    id: string,
    patch: Partial<Pick<CostLineItem, 'quantity' | 'unitPriceLkr' | 'label'>>
  ) => {
    setMaterialItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextQty = patch.quantity !== undefined ? Math.max(0, patch.quantity) : item.quantity;
        const nextPrice =
          patch.unitPriceLkr !== undefined ? Math.max(0, patch.unitPriceLkr) : item.unitPriceLkr;
        return {
          ...item,
          ...patch,
          quantity: nextQty,
          unitPriceLkr: nextPrice,
          lineTotalLkr: nextQty * nextPrice,
        };
      })
    );
  };

  const handleAddFromPreset = (presetId: string) => {
    const preset = presets.find((p) => p.id === presetId);
    if (!preset) return;
    const price = preset.unitPriceLkr ?? 0;
    const item: CostLineItem = {
      id: createId('line'),
      label: preset.name,
      materialPresetId: preset.id,
      quantity: 1,
      unitLabel: preset.unitType === 'sheet' ? 'sheets' : 'lengths',
      unitPriceLkr: price,
      lineTotalLkr: price,
    };
    setMaterialItems((prev) => [...prev, item]);
  };

  const handleSaveEstimate = async () => {
    if (!calc.valid) return;
    const now = new Date().toISOString();
    const existing = costEstimates.find((c) => c.id === estimateId);
    const record: CostEstimate = {
      id: estimateId,
      projectId: projectId || null,
      title: title.trim() || 'Untitled Quotation',
      materialItems,
      labourCostLkr: calc.labourCostLkr,
      transportCostLkr: calc.transportCostLkr,
      additionalExpensesLkr: calc.additionalExpensesLkr,
      profitPercent: calc.profitPercent,
      pricingMode,
      subtotalCostLkr: calc.subtotalCostLkr,
      profitAmountLkr: calc.profitAmountLkr,
      finalQuotationLkr: calc.finalQuotationLkr,
      notes,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await onSaveEstimate(record);
    setFeedback(t('common.saved'));
    setTimeout(() => setFeedback(''), 2500);
  };

  const handleLoadEstimate = (est: CostEstimate) => {
    setEstimateId(est.id);
    setTitle(est.title);
    setProjectId(est.projectId ?? '');
    setMaterialItems(est.materialItems);
    setLabourCost(String(est.labourCostLkr));
    setTransportCost(String(est.transportCostLkr));
    setAdditionalExpenses(String(est.additionalExpensesLkr));
    setProfitPercent(String(est.profitPercent));
    setPricingMode(est.pricingMode);
    setNotes(est.notes);
  };

  const handleShare = async () => {
    const text = formatQuotationShareText(
      title || 'Project Quote',
      settings.workshopName,
      materialItems,
      calc
    );
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: title || 'Woodify Quotation', text });
        return;
      } catch {
        // clipboard fallback
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setFeedback(t('common.copied'));
      setTimeout(() => setFeedback(''), 2500);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('costing.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('costing.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
          >
            <Printer className="h-4 w-4" />
            <span>{t('costing.printQuote')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
          >
            <Share2 className="h-4 w-4" />
            <span>{t('costing.shareQuote')}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSaveEstimate()}
            disabled={!calc.valid}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{t('costing.saveEstimate')}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <p className="no-print text-xs font-semibold text-emerald-700" role="status">
          {feedback}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Inputs & Materials */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="quote-title" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('costing.quoteTitle')}
                </label>
                <input
                  id="quote-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm text-[#231F1D]"
                />
              </div>
              <div>
                <label htmlFor="quote-project" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('measure.projectLink')}
                </label>
                <select
                  id="quote-project"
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
            </div>

            {/* Quick Add from Material Preset */}
            <div className="no-print border-t border-[#EFE8DE] pt-4">
              <label htmlFor="preset-quick-add" className="block text-xs font-semibold text-[#5C524A] mb-1.5">
                Quick-add from Material Presets (editable prices)
              </label>
              <select
                id="preset-quick-add"
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAddFromPreset(e.target.value);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              >
                <option value="">Select a material preset to add...</option>
                {presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.unitPriceLkr !== null ? ` (${formatCurrencyLkr(p.unitPriceLkr)})` : ' (Enter LKR price after adding)'}
                  </option>
                ))}
              </select>
            </div>

            {/* Material Lines Table */}
            {materialItems.length > 0 && (
              <div className="space-y-2.5 pt-2">
                {materialItems.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 gap-2 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        aria-label="Material line item label"
                        value={item.label}
                        onChange={(e) => handleUpdateLineItem(item.id, { label: e.target.value })}
                        className="w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 py-1.5 text-sm font-medium text-[#231F1D]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        inputMode="decimal"
                        aria-label={`Quantity for ${item.label}`}
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateLineItem(item.id, { quantity: Number(e.target.value) || 0 })
                        }
                        className="font-mono-num w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 py-1.5 text-sm text-[#231F1D]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        inputMode="decimal"
                        aria-label={`Unit price LKR for ${item.label}`}
                        value={item.unitPriceLkr}
                        onChange={(e) =>
                          handleUpdateLineItem(item.id, {
                            unitPriceLkr: Number(e.target.value) || 0,
                          })
                        }
                        placeholder="LKR / unit"
                        className="font-mono-num w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 py-1.5 text-sm text-[#231F1D]"
                      />
                    </div>
                    <div className="flex items-center justify-between sm:col-span-3 sm:justify-end gap-2">
                      <span className="font-mono-num text-xs font-bold text-[#4A2E17] whitespace-nowrap">
                        {formatCurrencyLkr(item.quantity * item.unitPriceLkr)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setMaterialItems((prev) => prev.filter((x) => x.id !== item.id))
                        }
                        aria-label={`${t('common.delete')} ${item.label}`}
                        className="no-print inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Custom Material Line Form */}
            <form onSubmit={handleAddLineItem} className="no-print border-t border-[#EFE8DE] pt-4 space-y-3">
              <p className="text-xs font-semibold text-[#4A2E17]">{t('costing.addLine')}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  value={newLineLabel}
                  onChange={(e) => setNewLineLabel(e.target.value)}
                  placeholder="Material / Hardware"
                  className="min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm sm:col-span-2"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  value={newLineQty}
                  onChange={(e) => setNewLineQty(e.target.value)}
                  placeholder="Qty"
                  className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
                <input
                  type="number"
                  inputMode="decimal"
                  value={newLinePrice}
                  onChange={(e) => setNewLinePrice(e.target.value)}
                  placeholder="LKR / unit"
                  className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-3">
                <input
                  type="text"
                  value={newLineUnit}
                  onChange={(e) => setNewLineUnit(e.target.value)}
                  placeholder="Unit (sheets, pcs, ft)"
                  className="min-h-[40px] w-40 rounded-xl border border-[#D0C3B4] px-3 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-4 text-xs font-semibold text-white hover:bg-[#3A332E]"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('costing.addLine')}</span>
                </button>
              </div>
              {lineError && (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {lineError}
                </p>
              )}
            </form>
          </section>

          {/* Workshop Labour, Transport, Expenses & Profit */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <NumericUnitInput
                id="cost-labour"
                label={t('costing.labour')}
                value={labourCost}
                onChange={setLabourCost}
                unitLabel="LKR"
                error={calc.errors.labour ? t(calc.errors.labour) : undefined}
              />
              <NumericUnitInput
                id="cost-transport"
                label={t('costing.transport')}
                value={transportCost}
                onChange={setTransportCost}
                unitLabel="LKR"
                error={calc.errors.transport ? t(calc.errors.transport) : undefined}
              />
              <NumericUnitInput
                id="cost-additional"
                label={t('costing.additional')}
                value={additionalExpenses}
                onChange={setAdditionalExpenses}
                unitLabel="LKR"
                error={calc.errors.additional ? t(calc.errors.additional) : undefined}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#EFE8DE] pt-4 sm:grid-cols-2">
              <div>
                <span className="block text-sm font-medium text-[#231F1D] mb-2">
                  Profit Mode
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
                  <button
                    type="button"
                    onClick={() => setPricingMode('markup')}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold ${
                      pricingMode === 'markup'
                        ? 'bg-[#231F1D] text-white'
                        : 'text-[#4A2E17]'
                    }`}
                  >
                    {t('costing.mode.markup')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPricingMode('margin')}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold ${
                      pricingMode === 'margin'
                        ? 'bg-[#231F1D] text-white'
                        : 'text-[#4A2E17]'
                    }`}
                  >
                    {t('costing.mode.margin')}
                  </button>
                </div>
              </div>

              <NumericUnitInput
                id="cost-profit"
                label={t('costing.profit')}
                value={profitPercent}
                onChange={setProfitPercent}
                unitLabel="%"
                error={calc.errors.profitPercent ? t(calc.errors.profitPercent) : undefined}
              />
            </div>
          </section>
        </div>

        {/* Right: Printable LKR Quotation Summary */}
        <div className="space-y-4 lg:col-span-5">
          <section className="print-surface rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-6 text-[#FAF7F2]">
            <p className="text-xs font-semibold text-[#F59E0B]">
              {settings.workshopName || t('app.name')} · LKR
            </p>
            <h3 className="font-display mt-1 text-xl font-bold text-white">{title}</h3>

            <dl className="mt-5 space-y-3 border-t border-[#3A332E] pt-4 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-[#C4B7A6]">
                  Materials ({materialItems.length} {materialItems.length === 1 ? 'line' : 'lines'})
                </dt>
                <dd className="font-mono-num font-semibold text-white">
                  {formatCurrencyLkr(calc.materialTotalLkr)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#C4B7A6]">{t('costing.labour')}</dt>
                <dd className="font-mono-num font-semibold text-white">
                  {formatCurrencyLkr(calc.labourCostLkr)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#C4B7A6]">{t('costing.transport')}</dt>
                <dd className="font-mono-num font-semibold text-white">
                  {formatCurrencyLkr(calc.transportCostLkr)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#C4B7A6]">{t('costing.additional')}</dt>
                <dd className="font-mono-num font-semibold text-white">
                  {formatCurrencyLkr(calc.additionalExpensesLkr)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-t border-[#3A332E] pt-3">
                <dt className="font-semibold text-[#FAF7F2]">{t('costing.subtotal')}</dt>
                <dd className="font-mono-num font-bold text-white">
                  {calc.valid ? formatCurrencyLkr(calc.subtotalCostLkr) : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[#C4B7A6]">
                  {t('costing.profitAmount')} ({calc.valid ? `${calc.effectiveMarginPercent.toFixed(1)}% quote margin` : '—'})
                </dt>
                <dd className="font-mono-num font-semibold text-[#F59E0B]">
                  {calc.valid ? formatCurrencyLkr(calc.profitAmountLkr) : '—'}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl bg-[#2E2825] p-4">
              <p className="text-xs font-medium text-[#C4B7A6]">{t('costing.finalQuote')}</p>
              <p className="font-mono-num mt-1 text-3xl font-extrabold text-[#F59E0B]">
                {calc.valid ? formatCurrencyLkr(calc.finalQuotationLkr) : '—'}
              </p>
            </div>
          </section>

          {/* Saved Quotations History */}
          <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-5">
            <h3 className="font-display text-base font-bold text-[#231F1D] mb-3">
              Saved Quotations ({costEstimates.length})
            </h3>
            {costEstimates.length === 0 ? (
              <p className="text-xs text-[#5C524A]">No saved quotations yet.</p>
            ) : (
              <ul className="divide-y divide-[#EFE8DE]">
                {costEstimates.map((est) => (
                  <li key={est.id} className="flex items-center justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => handleLoadEstimate(est)}
                      className="text-left min-w-0 flex-1 hover:opacity-80"
                    >
                      <p className="text-sm font-semibold text-[#231F1D] truncate">{est.title}</p>
                      <p className="font-mono-num text-xs font-semibold text-[#B45309]">
                        {formatCurrencyLkr(est.finalQuotationLkr)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteEstimate(est.id)}
                      aria-label={`${t('common.delete')} ${est.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
