import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FilePlus2,
  FileText,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  BusinessLineItem,
  CostEstimate,
  Customer,
  Project,
  QuotationRecord,
  QuotationStatus,
  WorkshopSettings,
} from '../../types/karumate';
import {
  buildQuotationWhatsAppMessage,
  buildWhatsAppShareUrl,
  computeBusinessTotals,
  generateNextDocNumber,
} from '../../calculations/businessManagement';
import { formatCurrencyLkr } from '../../calculations/units';
import { createId } from '../../hooks/useWorkshopStore';
import { useI18n } from '../../i18n/I18nContext';

interface QuotationsPanelProps {
  settings: WorkshopSettings;
  quotations: QuotationRecord[];
  customers: Customer[];
  projects: Project[];
  costEstimates: CostEstimate[];
  onSaveQuotation: (quotation: QuotationRecord) => Promise<void>;
  onDeleteQuotation: (id: string) => Promise<void>;
  onConvertToInvoice: (quotation: QuotationRecord) => void;
}

const QUOTE_STATUS_LABELS: Record<QuotationStatus, string> = {
  draft: 'Draft',
  sent: 'Sent to Client',
  accepted: 'Accepted',
  declined: 'Declined',
};

export const QuotationsPanel: React.FC<QuotationsPanelProps> = ({
  settings,
  quotations,
  customers,
  projects,
  costEstimates,
  onSaveQuotation,
  onDeleteQuotation,
  onConvertToInvoice,
}) => {
  const { t } = useI18n();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultValidIso = useMemo(
    () => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    []
  );

  const [selectedId, setSelectedId] = useState<string>(quotations[0]?.id ?? '');
  const [statusFilter, setStatusFilter] = useState<'all' | QuotationStatus>('all');
  const [copiedId, setCopiedId] = useState<string>('');

  // Builder form state
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [validUntil, setValidUntil] = useState(defaultValidIso);
  const [warrantyMonthsRaw, setWarrantyMonthsRaw] = useState('24');
  const [labourRaw, setLabourRaw] = useState('25000');
  const [transportRaw, setTransportRaw] = useState('5000');
  const [discountRaw, setDiscountRaw] = useState('0');
  const [terms, setTerms] = useState(
    '50% advance deposit to begin cutting; 30% on assembly; 20% upon delivery & installation.'
  );
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<BusinessLineItem[]>([
    {
      id: createId('ql'),
      description: '18mm Plywood / Board & Timber Package',
      quantity: 3,
      unitLabel: 'sheets',
      unitPriceLkr: 11500,
      lineTotalLkr: 34500,
    },
  ]);

  // Quick line adder
  const [newDesc, setNewDesc] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newPrice, setNewPrice] = useState('');
  const [formError, setFormError] = useState('');

  const filteredQuotes = useMemo(
    () =>
      statusFilter === 'all'
        ? quotations
        : quotations.filter((q) => q.status === statusFilter),
    [quotations, statusFilter]
  );

  const activeQuote = useMemo(
    () => quotations.find((q) => q.id === selectedId) ?? filteredQuotes[0] ?? quotations[0] ?? null,
    [quotations, filteredQuotes, selectedId]
  );

  const draftTotals = useMemo(
    () =>
      computeBusinessTotals(
        lineItems,
        Number(labourRaw) || 0,
        Number(transportRaw) || 0,
        Number(discountRaw) || 0
      ),
    [lineItems, labourRaw, transportRaw, discountRaw]
  );

  const handleSelectCustomer = (cid: string) => {
    setCustomerId(cid);
    const cust = customers.find((c) => c.id === cid);
    if (cust) {
      setCustomerName(cust.name);
      setCustomerPhone(cust.phone);
      setCustomerAddress(cust.address);
    }
  };

  const handleSelectProject = (pid: string) => {
    setProjectId(pid);
    const proj = projects.find((p) => p.id === pid);
    if (proj) {
      if (!title.trim()) setTitle(proj.name);
      if (proj.customerId) handleSelectCustomer(proj.customerId);
    }
  };

  const handleImportCostEstimate = (estId: string) => {
    const est = costEstimates.find((e) => e.id === estId);
    if (!est) return;
    setTitle(est.title);
    if (est.projectId) handleSelectProject(est.projectId);
    setLineItems(
      est.materialItems.map((m) => ({
        id: createId('ql'),
        description: m.label,
        quantity: m.quantity,
        unitLabel: m.unitLabel,
        unitPriceLkr: m.unitPriceLkr,
        lineTotalLkr: m.lineTotalLkr,
      }))
    );
    setLabourRaw(String(est.labourCostLkr));
    setTransportRaw(String(est.transportCostLkr + est.additionalExpensesLkr));
    setNotes(est.notes);
  };

  const handleAddLine = () => {
    setFormError('');
    const q = Number(newQty);
    const p = Number(newPrice);
    if (!newDesc.trim()) {
      setFormError(t('validation.requiredField'));
      return;
    }
    if (!Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p < 0) {
      setFormError(t('validation.nonNegativeAmount'));
      return;
    }
    setLineItems((prev) => [
      ...prev,
      {
        id: createId('ql'),
        description: newDesc.trim(),
        quantity: q,
        unitLabel: newUnit.trim() || 'pcs',
        unitPriceLkr: p,
        lineTotalLkr: q * p,
      },
    ]);
    setNewDesc('');
    setNewQty('1');
    setNewPrice('');
  };

  const handleCreateQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim() || !customerName.trim()) {
      setFormError('Enter both a quotation title and customer name.');
      return;
    }
    const now = new Date().toISOString();
    const quoteNumber = generateNextDocNumber(
      'KM-Q',
      quotations.map((q) => q.quoteNumber)
    );

    const record: QuotationRecord = {
      id: createId('quote'),
      quoteNumber,
      projectId: projectId || null,
      customerId: customerId || null,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      title: title.trim(),
      issueDate: todayIso,
      validUntil,
      lineItems,
      labourCostLkr: Math.max(0, Number(labourRaw) || 0),
      transportCostLkr: Math.max(0, Number(transportRaw) || 0),
      discountLkr: Math.max(0, Number(discountRaw) || 0),
      subtotalLkr: draftTotals.subtotalLkr,
      totalLkr: draftTotals.totalLkr,
      warrantyMonths: Math.max(0, Number(warrantyMonthsRaw) || 0),
      terms: terms.trim(),
      notes: notes.trim(),
      status: 'draft',
      linkedEstimateId: null,
      createdAt: now,
      updatedAt: now,
    };

    await onSaveQuotation(record);
    setSelectedId(record.id);
    setTitle('');
    setNotes('');
  };

  const handleStatusChange = async (quote: QuotationRecord, status: QuotationStatus) => {
    await onSaveQuotation({
      ...quote,
      status,
      updatedAt: new Date().toISOString(),
    });
  };

  const activeWhatsAppMsg = useMemo(() => {
    if (!activeQuote) return '';
    return buildQuotationWhatsAppMessage(
      activeQuote,
      settings.workshopName,
      settings.workshopPhone
    );
  }, [activeQuote, settings.workshopName, settings.workshopPhone]);

  const handleCopyWhatsApp = async () => {
    if (!activeQuote || !activeWhatsAppMsg || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    await navigator.clipboard.writeText(activeWhatsAppMsg);
    setCopiedId(activeQuote.id);
    setTimeout(() => setCopiedId(''), 2200);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Create Branded Quotation + Saved List */}
      <div className="no-print space-y-5 lg:col-span-5">
        <form
          onSubmit={handleCreateQuotation}
          className="space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              New Branded Quotation
            </h3>
            {costEstimates.length > 0 && (
              <select
                aria-label="Import from Cost Calculator"
                value=""
                onChange={(e) => {
                  if (e.target.value) handleImportCostEstimate(e.target.value);
                }}
                className="min-h-[34px] max-w-[190px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-2 text-xs font-medium text-[#4A2E17]"
              >
                <option value="">Import Cost Calc...</option>
                {costEstimates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="q-cust-sel" className="block text-xs font-medium text-[#231F1D] mb-1">
                Customer Record
              </label>
              <select
                id="q-cust-sel"
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs"
              >
                <option value="">Enter Customer Below</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="q-proj-sel" className="block text-xs font-medium text-[#231F1D] mb-1">
                Project (Opt.)
              </label>
              <select
                id="q-proj-sel"
                value={projectId}
                onChange={(e) => handleSelectProject(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs"
              >
                <option value="">Standalone Quote</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="q-title" className="block text-xs font-medium text-[#231F1D] mb-1">
              Quotation Subject / Furniture Item
            </label>
            <input
              id="q-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Teak Master Bedroom Wardrobe"
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="q-cname" className="block text-xs font-medium text-[#231F1D] mb-1">
                Customer Name
              </label>
              <input
                id="q-cname"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer full name"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="q-cphone" className="block text-xs font-medium text-[#231F1D] mb-1">
                WhatsApp / Phone
              </label>
              <input
                id="q-cphone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="077 XXX XXXX"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="q-valid" className="block text-xs font-medium text-[#231F1D] mb-1">
                Valid Until
              </label>
              <input
                id="q-valid"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="q-warranty" className="block text-xs font-medium text-[#231F1D] mb-1">
                Warranty (Months)
              </label>
              <input
                id="q-warranty"
                type="number"
                inputMode="numeric"
                value={warrantyMonthsRaw}
                onChange={(e) => setWarrantyMonthsRaw(e.target.value)}
                className="font-mono-num min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
          </div>

          {/* Line Items Builder */}
          <div className="space-y-2 border-t border-[#EFE8DE] pt-3">
            <p className="text-xs font-semibold text-[#231F1D]">
              Material & Component Lines ({lineItems.length})
            </p>
            {lineItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#FAF7F2] px-2.5 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#231F1D] truncate">{item.description}</p>
                  <p className="font-mono-num text-[11px] text-[#5C524A]">
                    {item.quantity} {item.unitLabel} × {formatCurrencyLkr(item.unitPriceLkr)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-num font-bold text-[#231F1D]">
                    {formatCurrencyLkr(item.quantity * item.unitPriceLkr)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setLineItems((prev) => prev.filter((x) => x.id !== item.id))
                    }
                    aria-label={`Remove ${item.description}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-[#5C524A] hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <div className="grid grid-cols-12 gap-1.5 pt-1">
              <input
                type="text"
                aria-label="Line description"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Item description"
                className="col-span-5 min-h-[38px] rounded-lg border border-[#D0C3B4] px-2.5 text-xs"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Line quantity"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder="Qty"
                className="font-mono-num col-span-2 min-h-[38px] rounded-lg border border-[#D0C3B4] px-2 text-xs"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Line unit price LKR"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder="LKR"
                className="font-mono-num col-span-3 min-h-[38px] rounded-lg border border-[#D0C3B4] px-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddLine}
                aria-label="Add quotation line"
                className="col-span-2 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#231F1D] text-white hover:bg-[#3A332E]"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="q-labour" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                Labour (LKR)
              </label>
              <input
                id="q-labour"
                type="number"
                inputMode="decimal"
                value={labourRaw}
                onChange={(e) => setLabourRaw(e.target.value)}
                className="font-mono-num min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="q-transport" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                Delivery (LKR)
              </label>
              <input
                id="q-transport"
                type="number"
                inputMode="decimal"
                value={transportRaw}
                onChange={(e) => setTransportRaw(e.target.value)}
                className="font-mono-num min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="q-discount" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                Discount (LKR)
              </label>
              <input
                id="q-discount"
                type="number"
                inputMode="decimal"
                value={discountRaw}
                onChange={(e) => setDiscountRaw(e.target.value)}
                className="font-mono-num min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="q-terms" className="block text-xs font-medium text-[#231F1D] mb-1">
              Payment Terms
            </label>
            <input
              id="q-terms"
              type="text"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-3 text-xs"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs">
            <span className="text-[#5C524A]">Draft Quotation Total</span>
            <span className="font-mono-num font-bold text-[#231F1D]">
              {formatCurrencyLkr(draftTotals.totalLkr)}
            </span>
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
            <FilePlus2 className="h-4 w-4" />
            <span>Generate Branded Quotation</span>
          </button>
        </form>

        {/* Saved Quotations Directory */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#231F1D]">
              Quotations ({filteredQuotes.length})
            </h3>
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
              {(['all', 'draft', 'sent', 'accepted'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[28px] rounded-lg px-2.5 text-[11px] font-semibold capitalize ${
                    statusFilter === st ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredQuotes.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#5C524A]">No quotations in this status.</p>
          ) : (
            <ul className="divide-y divide-[#EFE8DE]">
              {filteredQuotes.map((q) => {
                const selected = activeQuote?.id === q.id;
                return (
                  <li key={q.id} className="flex items-center justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedId(q.id)}
                      className={`min-w-0 flex-1 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected ? 'bg-[#FEF3C7]/60' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-xs font-bold text-[#B45309]">
                          {q.quoteNumber}
                        </span>
                        <span className="text-[11px] font-semibold text-[#5C524A]">
                          {QUOTE_STATUS_LABELS[q.status]}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#231F1D] truncate">{q.title}</p>
                      <p className="font-mono-num text-xs text-[#5C524A]">
                        {q.customerName} · {formatCurrencyLkr(q.totalLkr)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteQuotation(q.id)}
                      aria-label={`Delete ${q.quoteNumber}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Right Column: Branded Print/PDF Quotation Sheet & Actions */}
      <div className="space-y-4 lg:col-span-7">
        {!activeQuote ? (
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-10 text-center text-sm text-[#5C524A]">
            Create or select a quotation to preview the branded PDF layout, convert to invoice, or share via WhatsApp.
          </div>
        ) : (
          <>
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5DDD2] bg-white p-4">
              <div className="flex items-center gap-2">
                <label htmlFor="active-quote-status" className="text-xs font-medium text-[#5C524A]">
                  Status:
                </label>
                <select
                  id="active-quote-status"
                  value={activeQuote.status}
                  onChange={(e) =>
                    void handleStatusChange(activeQuote, e.target.value as QuotationStatus)
                  }
                  className="min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent to Client</option>
                  <option value="accepted">Accepted</option>
                  <option value="declined">Declined</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#FAF7F2] whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyWhatsApp()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#FAF7F2] whitespace-nowrap"
                >
                  {copiedId === activeQuote.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === activeQuote.id ? 'Copied' : 'Copy Text'}</span>
                </button>
                <a
                  href={buildWhatsAppShareUrl(activeQuote.customerPhone, activeWhatsAppMsg)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => onConvertToInvoice(activeQuote)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D97706] px-3 text-xs font-semibold text-white hover:bg-[#B45309] whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Convert to Invoice</span>
                </button>
              </div>
            </div>

            {/* Branded Printable Quotation Sheet */}
            <article className="print-surface rounded-2xl border border-[#E5DDD2] bg-white p-6 sm:p-8 space-y-6">
              {/* Branded Header */}
              <div className="flex flex-col gap-4 border-b-2 border-[#231F1D] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#231F1D] font-display text-lg font-extrabold text-[#D97706]">
                    {(settings.workshopName || 'K').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-display text-lg font-bold text-[#231F1D]">
                      {settings.workshopName || 'Woodify Carpentry Workshop'}
                    </h4>
                    <p className="text-xs text-[#5C524A]">
                      Custom Furniture & Precision Woodworking
                      {settings.workshopPhone ? ` · Tel: ${settings.workshopPhone}` : ''}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 sm:text-right">
                  <p className="text-xs font-bold tracking-wider text-[#B45309]">QUOTATION</p>
                  <p className="font-mono-num text-base font-bold text-[#231F1D]">
                    {activeQuote.quoteNumber}
                  </p>
                  <p className="font-mono-num text-xs text-[#5C524A] whitespace-nowrap">
                    Issued: {activeQuote.issueDate}
                  </p>
                  <p className="font-mono-num text-xs text-[#5C524A] whitespace-nowrap">
                    Valid until: {activeQuote.validUntil}
                  </p>
                </div>
              </div>

              {/* Client & Job Summary */}
              <div className="grid grid-cols-1 gap-4 rounded-xl bg-[#FAF7F2] p-4 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#5C524A]">Prepared For</p>
                  <p className="mt-0.5 text-sm font-bold text-[#231F1D]">
                    {activeQuote.customerName}
                  </p>
                  {activeQuote.customerPhone && (
                    <p className="font-mono-num text-xs text-[#5C524A]">
                      {activeQuote.customerPhone}
                    </p>
                  )}
                  {activeQuote.customerAddress && (
                    <p className="text-xs text-[#5C524A]">{activeQuote.customerAddress}</p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="text-[11px] font-semibold text-[#5C524A]">Project Scope</p>
                  <p className="mt-0.5 text-sm font-bold text-[#231F1D]">{activeQuote.title}</p>
                  <p className="text-xs text-[#5C524A]">
                    Status: {QUOTE_STATUS_LABELS[activeQuote.status]} · Warranty:{' '}
                    {activeQuote.warrantyMonths} months
                  </p>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D0C3B4] text-[#5C524A]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Description</th>
                      <th className="py-2 pr-3 font-semibold text-right">Qty</th>
                      <th className="py-2 pr-3 font-semibold text-right">Rate (LKR)</th>
                      <th className="py-2 font-semibold text-right">Amount (LKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {activeQuote.lineItems.map((line) => (
                      <tr key={line.id}>
                        <td className="py-2.5 pr-3 font-medium text-[#231F1D]">
                          {line.description}
                        </td>
                        <td className="font-mono-num py-2.5 pr-3 text-right text-[#5C524A]">
                          {line.quantity} {line.unitLabel}
                        </td>
                        <td className="font-mono-num py-2.5 pr-3 text-right text-[#5C524A]">
                          {formatCurrencyLkr(line.unitPriceLkr)}
                        </td>
                        <td className="font-mono-num py-2.5 text-right font-semibold text-[#231F1D]">
                          {formatCurrencyLkr(line.quantity * line.unitPriceLkr)}
                        </td>
                      </tr>
                    ))}
                    {activeQuote.labourCostLkr > 0 && (
                      <tr>
                        <td className="py-2.5 pr-3 font-medium text-[#231F1D]" colSpan={3}>
                          Workshop Craftsmanship, Joinery & Finishing Labour
                        </td>
                        <td className="font-mono-num py-2.5 text-right font-semibold text-[#231F1D]">
                          {formatCurrencyLkr(activeQuote.labourCostLkr)}
                        </td>
                      </tr>
                    )}
                    {activeQuote.transportCostLkr > 0 && (
                      <tr>
                        <td className="py-2.5 pr-3 font-medium text-[#231F1D]" colSpan={3}>
                          Delivery & On-Site Installation
                        </td>
                        <td className="font-mono-num py-2.5 text-right font-semibold text-[#231F1D]">
                          {formatCurrencyLkr(activeQuote.transportCostLkr)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="flex flex-col items-end space-y-1.5 border-t border-[#D0C3B4] pt-4 text-xs">
                <div className="flex w-full max-w-xs justify-between">
                  <span className="text-[#5C524A]">Subtotal</span>
                  <span className="font-mono-num font-semibold text-[#231F1D]">
                    {formatCurrencyLkr(activeQuote.subtotalLkr)}
                  </span>
                </div>
                {activeQuote.discountLkr > 0 && (
                  <div className="flex w-full max-w-xs justify-between text-emerald-700">
                    <span>Workshop Discount</span>
                    <span className="font-mono-num font-semibold">
                      -{formatCurrencyLkr(activeQuote.discountLkr)}
                    </span>
                  </div>
                )}
                <div className="flex w-full max-w-xs justify-between border-t border-[#231F1D] pt-2 text-base font-bold text-[#231F1D]">
                  <span>Total Quote</span>
                  <span className="font-mono-num text-[#B45309]">
                    {formatCurrencyLkr(activeQuote.totalLkr)}
                  </span>
                </div>
              </div>

              {/* Terms & Sign-off */}
              <div className="grid grid-cols-1 gap-4 border-t border-[#EFE8DE] pt-4 text-xs text-[#5C524A] sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="font-bold text-[#231F1D]">Terms & Warranty</p>
                  <p>{activeQuote.terms || 'Standard workshop terms apply.'}</p>
                  <p>
                    Coverage: {activeQuote.warrantyMonths}-month workmanship & hardware adjustment warranty.
                  </p>
                  {activeQuote.notes && <p className="text-[#4A2E17]">Note: {activeQuote.notes}</p>}
                </div>
                <div className="flex flex-col justify-end sm:items-end">
                  <div className="mt-6 w-48 border-t border-[#D0C3B4] pt-1.5 text-center text-[11px]">
                    Customer Approval Signature
                  </div>
                </div>
              </div>
            </article>
          </>
        )}
      </div>
    </div>
  );
};
