import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FilePlus2,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type {
  BusinessLineItem,
  Customer,
  InvoiceRecord,
  InvoiceStatus,
  PaymentMethod,
  PaymentType,
  Project,
  QuotationRecord,
  WorkshopSettings,
} from '../../types/karumate';
import {
  buildInvoiceWhatsAppMessage,
  buildWhatsAppShareUrl,
  computeBusinessTotals,
  generateNextDocNumber,
  summarizeInvoicePayments,
} from '../../calculations/businessManagement';
import { formatCurrencyLkr } from '../../calculations/units';
import { createId } from '../../hooks/useWorkshopStore';
import { useI18n } from '../../i18n/I18nContext';

interface InvoicesPaymentsPanelProps {
  settings: WorkshopSettings;
  invoices: InvoiceRecord[];
  customers: Customer[];
  projects: Project[];
  draftFromQuotation: QuotationRecord | null;
  onClearDraftQuotation: () => void;
  onSaveInvoice: (invoice: InvoiceRecord) => Promise<void>;
  onDeleteInvoice: (id: string) => Promise<void>;
}

const INV_STATUS_LABEL: Record<InvoiceStatus, string> = {
  unpaid: 'Unpaid',
  deposit_paid: 'Deposit Paid',
  partial: 'Instalment Paid',
  paid: 'Settled in Full',
  overdue: 'Overdue',
};

const METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: 'Cash',
  bank_transfer: 'Bank Transfer',
  cheque: 'Cheque',
  card: 'Card',
};

const PAY_TYPE_LABEL: Record<PaymentType, string> = {
  deposit: 'Deposit',
  instalment: 'Instalment',
  final: 'Final Balance',
};

export const InvoicesPaymentsPanel: React.FC<InvoicesPaymentsPanelProps> = ({
  settings,
  invoices,
  customers,
  projects,
  draftFromQuotation,
  onClearDraftQuotation,
  onSaveInvoice,
  onDeleteInvoice,
}) => {
  const { t } = useI18n();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const defaultDueIso = useMemo(
    () => new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10),
    []
  );

  const [selectedId, setSelectedId] = useState<string>(invoices[0]?.id ?? '');
  const [filterStatus, setFilterStatus] = useState<'all' | 'open' | 'paid'>('all');

  // New invoice form
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [projectId, setProjectId] = useState('');
  const [quotationId, setQuotationId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(defaultDueIso);
  const [lineItems, setLineItems] = useState<BusinessLineItem[]>([]);
  const [labourRaw, setLabourRaw] = useState('0');
  const [transportRaw, setTransportRaw] = useState('0');
  const [discountRaw, setDiscountRaw] = useState('0');
  const [customLineDesc, setCustomLineDesc] = useState('');
  const [customLineQty, setCustomLineQty] = useState('1');
  const [customLinePrice, setCustomLinePrice] = useState('');
  const [initialDepositRaw, setInitialDepositRaw] = useState('');
  const [invNotes, setInvNotes] = useState('');
  const [invError, setInvError] = useState('');

  // Record payment / instalment form for selected invoice
  const [payAmountRaw, setPayAmountRaw] = useState('');
  const [payDate, setPayDate] = useState(todayIso);
  const [payType, setPayType] = useState<PaymentType>('instalment');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState('');

  useEffect(() => {
    if (draftFromQuotation) {
      setCustomerId(draftFromQuotation.customerId ?? '');
      setCustomerName(draftFromQuotation.customerName);
      setCustomerPhone(draftFromQuotation.customerPhone);
      setCustomerAddress(draftFromQuotation.customerAddress);
      setProjectId(draftFromQuotation.projectId ?? '');
      setQuotationId(draftFromQuotation.id);
      setTitle(draftFromQuotation.title);
      setLineItems(draftFromQuotation.lineItems);
      setLabourRaw(String(draftFromQuotation.labourCostLkr));
      setTransportRaw(String(draftFromQuotation.transportCostLkr));
      setDiscountRaw(String(draftFromQuotation.discountLkr));
      setInvNotes(`Converted from ${draftFromQuotation.quoteNumber}.`);
      onClearDraftQuotation();
    }
  }, [draftFromQuotation, onClearDraftQuotation]);

  const invoiceSummaries = useMemo(
    () =>
      invoices.map((inv) => ({
        invoice: inv,
        summary: summarizeInvoicePayments(inv, todayIso),
      })),
    [invoices, todayIso]
  );

  const filteredInvoices = useMemo(
    () =>
      invoiceSummaries.filter(({ summary }) => {
        if (filterStatus === 'paid') return summary.status === 'paid';
        if (filterStatus === 'open') return summary.status !== 'paid';
        return true;
      }),
    [invoiceSummaries, filterStatus]
  );

  const activeEntry = useMemo(
    () =>
      invoiceSummaries.find((x) => x.invoice.id === selectedId) ??
      filteredInvoices[0] ??
      invoiceSummaries[0] ??
      null,
    [invoiceSummaries, filteredInvoices, selectedId]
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

  const handleAddLine = () => {
    const q = Number(customLineQty);
    const p = Number(customLinePrice);
    if (!customLineDesc.trim() || !Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p < 0) {
      setInvError('Enter valid item description, quantity, and LKR price.');
      return;
    }
    setInvError('');
    setLineItems((prev) => [
      ...prev,
      {
        id: createId('il'),
        description: customLineDesc.trim(),
        quantity: q,
        unitLabel: 'pcs',
        unitPriceLkr: p,
        lineTotalLkr: q * p,
      },
    ]);
    setCustomLineDesc('');
    setCustomLineQty('1');
    setCustomLinePrice('');
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    if (!title.trim() || !customerName.trim()) {
      setInvError('Invoice title and customer name are required.');
      return;
    }
    if (draftTotals.totalLkr <= 0) {
      setInvError('Add at least one billable item or labour amount.');
      return;
    }

    const depositVal = Number(initialDepositRaw);
    const now = new Date().toISOString();
    const invoiceNumber = generateNextDocNumber(
      'KM-INV',
      invoices.map((i) => i.invoiceNumber)
    );

    const initialPayments =
      Number.isFinite(depositVal) && depositVal > 0
        ? [
            {
              id: createId('pay'),
              date: todayIso,
              amountLkr: depositVal,
              paymentType: 'deposit' as const,
              method: 'cash' as const,
              reference: 'DEP-01',
              notes: 'Advance deposit on invoice issue',
            },
          ]
        : [];

    const record: InvoiceRecord = {
      id: createId('invdoc'),
      invoiceNumber,
      quotationId,
      projectId: projectId || null,
      customerId: customerId || null,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      title: title.trim(),
      issueDate: todayIso,
      dueDate,
      lineItems,
      labourCostLkr: Math.max(0, Number(labourRaw) || 0),
      transportCostLkr: Math.max(0, Number(transportRaw) || 0),
      discountLkr: Math.max(0, Number(discountRaw) || 0),
      totalLkr: draftTotals.totalLkr,
      payments: initialPayments,
      notes: invNotes.trim(),
      createdAt: now,
      updatedAt: now,
    };

    await onSaveInvoice(record);
    setSelectedId(record.id);
    setTitle('');
    setQuotationId(null);
    setLineItems([]);
    setInitialDepositRaw('');
    setInvNotes('');
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEntry) return;
    setPayError('');
    const amt = Number(payAmountRaw);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError(t('validation.positiveLength'));
      return;
    }
    const nextPayments = [
      ...activeEntry.invoice.payments,
      {
        id: createId('pay'),
        date: payDate,
        amountLkr: amt,
        paymentType: payType,
        method: payMethod,
        reference: payRef.trim() || `RCPT-${activeEntry.invoice.payments.length + 1}`,
        notes: payNotes.trim(),
      },
    ];
    await onSaveInvoice({
      ...activeEntry.invoice,
      payments: nextPayments,
      updatedAt: new Date().toISOString(),
    });
    setPayAmountRaw('');
    setPayRef('');
    setPayNotes('');
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (!activeEntry) return;
    await onSaveInvoice({
      ...activeEntry.invoice,
      payments: activeEntry.invoice.payments.filter((p) => p.id !== paymentId),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: New Invoice Builder + Invoice Register */}
      <div className="no-print space-y-5 lg:col-span-5">
        <form
          onSubmit={handleCreateInvoice}
          className="space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5"
        >
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            Create Invoice
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-cust-sel" className="block text-xs font-medium text-[#231F1D] mb-1">
                Customer
              </label>
              <select
                id="inv-cust-sel"
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs"
              >
                <option value="">Manual Entry</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-proj-sel" className="block text-xs font-medium text-[#231F1D] mb-1">
                Project (Opt.)
              </label>
              <select
                id="inv-proj-sel"
                value={projectId}
                onChange={(e) => {
                  const pid = e.target.value;
                  setProjectId(pid);
                  const proj = projects.find((p) => p.id === pid);
                  if (proj && !title.trim()) setTitle(proj.name);
                  if (proj?.customerId) handleSelectCustomer(proj.customerId);
                }}
                className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs"
              >
                <option value="">Standalone Invoice</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="inv-title" className="block text-xs font-medium text-[#231F1D] mb-1">
              Invoice Description
            </label>
            <input
              id="inv-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Kitchen Pantry & Dining Set"
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inv-cname" className="block text-xs font-medium text-[#231F1D] mb-1">
                Bill To (Name)
              </label>
              <input
                id="inv-cname"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="inv-due" className="block text-xs font-medium text-[#231F1D] mb-1">
                Due Date
              </label>
              <input
                id="inv-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-xs"
              />
            </div>
          </div>

          {/* Line Items */}
          <div className="space-y-2 border-t border-[#EFE8DE] pt-3">
            <p className="text-xs font-semibold text-[#231F1D]">
              Billable Items ({lineItems.length})
            </p>
            {lineItems.map((it) => (
              <div
                key={it.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-[#FAF7F2] px-2.5 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-[#231F1D]">
                  {it.description} ({it.quantity})
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono-num font-bold">
                    {formatCurrencyLkr(it.quantity * it.unitPriceLkr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLineItems((prev) => prev.filter((x) => x.id !== it.id))}
                    aria-label={`Remove ${it.description}`}
                    className="text-[#5C524A] hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            <div className="grid grid-cols-12 gap-1.5">
              <input
                type="text"
                aria-label="Invoice item description"
                value={customLineDesc}
                onChange={(e) => setCustomLineDesc(e.target.value)}
                placeholder="Furniture / board line"
                className="col-span-5 min-h-[38px] rounded-lg border border-[#D0C3B4] px-2 text-xs"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Invoice item quantity"
                value={customLineQty}
                onChange={(e) => setCustomLineQty(e.target.value)}
                className="font-mono-num col-span-2 min-h-[38px] rounded-lg border border-[#D0C3B4] px-2 text-xs"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Invoice item unit LKR"
                value={customLinePrice}
                onChange={(e) => setCustomLinePrice(e.target.value)}
                placeholder="LKR"
                className="font-mono-num col-span-3 min-h-[38px] rounded-lg border border-[#D0C3B4] px-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddLine}
                aria-label="Add invoice line"
                className="col-span-2 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#231F1D] text-white"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="inv-labour" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                Labour (LKR)
              </label>
              <input
                id="inv-labour"
                type="number"
                inputMode="decimal"
                value={labourRaw}
                onChange={(e) => setLabourRaw(e.target.value)}
                className="font-mono-num min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="inv-transport" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                Delivery (LKR)
              </label>
              <input
                id="inv-transport"
                type="number"
                inputMode="decimal"
                value={transportRaw}
                onChange={(e) => setTransportRaw(e.target.value)}
                className="font-mono-num min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="inv-deposit" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                Deposit Paid
              </label>
              <input
                id="inv-deposit"
                type="number"
                inputMode="decimal"
                value={initialDepositRaw}
                onChange={(e) => setInitialDepositRaw(e.target.value)}
                placeholder="Opt."
                className="font-mono-num min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-2 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3 py-2 text-xs">
            <span className="text-[#5C524A]">Draft Invoice Total</span>
            <span className="font-mono-num font-bold text-[#231F1D]">
              {formatCurrencyLkr(draftTotals.totalLkr)}
            </span>
          </div>

          {invError && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {invError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Issue Invoice</span>
          </button>
        </form>

        {/* Saved Invoices Register */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#231F1D]">
              Invoices ({filteredInvoices.length})
            </h3>
            <div className="inline-flex gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
              {(['all', 'open', 'paid'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterStatus(f)}
                  className={`min-h-[28px] rounded-lg px-2.5 text-[11px] font-semibold capitalize ${
                    filterStatus === f ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#5C524A]">No invoices in this filter.</p>
          ) : (
            <ul className="divide-y divide-[#EFE8DE]">
              {filteredInvoices.map(({ invoice, summary }) => {
                const selected = activeEntry?.invoice.id === invoice.id;
                return (
                  <li key={invoice.id} className="flex items-center justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedId(invoice.id)}
                      className={`min-w-0 flex-1 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected ? 'bg-[#FEF3C7]/60' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-xs font-bold text-[#231F1D]">
                          {invoice.invoiceNumber}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            summary.status === 'paid'
                              ? 'text-emerald-700'
                              : summary.status === 'overdue'
                                ? 'text-red-700'
                                : 'text-[#B45309]'
                          }`}
                        >
                          {INV_STATUS_LABEL[summary.status]}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#231F1D] truncate">{invoice.title}</p>
                      <p className="font-mono-num text-xs text-[#5C524A]">
                        {invoice.customerName} · Bal: {formatCurrencyLkr(summary.balanceDueLkr)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteInvoice(invoice.id)}
                      aria-label={`Delete ${invoice.invoiceNumber}`}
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

      {/* Right Column: Printable Invoice + Deposit & Instalment Payment Tracker */}
      <div className="space-y-5 lg:col-span-7">
        {!activeEntry ? (
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-10 text-center text-sm text-[#5C524A]">
            Issue or select an invoice to track deposits, instalments, balances, and print PDF receipts.
          </div>
        ) : (
          <>
            {/* Top Action Bar */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5DDD2] bg-white p-4">
              <div>
                <p className="font-mono-num text-xs font-bold text-[#231F1D]">
                  {activeEntry.invoice.invoiceNumber} · {INV_STATUS_LABEL[activeEntry.summary.status]}
                </p>
                <p className="font-mono-num text-xs text-[#5C524A]">
                  Collected {activeEntry.summary.paidPercent}% (
                  {formatCurrencyLkr(activeEntry.summary.paidLkr)} of{' '}
                  {formatCurrencyLkr(activeEntry.summary.totalLkr)})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#FAF7F2] whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / PDF Invoice</span>
                </button>
                <a
                  href={buildWhatsAppShareUrl(
                    activeEntry.invoice.customerPhone,
                    buildInvoiceWhatsAppMessage(
                      activeEntry.invoice,
                      settings.workshopName,
                      todayIso
                    )
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Send Balance on WhatsApp</span>
                </a>
              </div>
            </div>

            {/* 16. Payment Tracker: Record Deposit / Instalment + History */}
            <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DE] pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-[#231F1D]">
                    Payment Tracker (Deposits & Instalments)
                  </h3>
                  <p className="text-xs text-[#5C524A]">
                    Record customer advances, stage instalments, and final settlements.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-[#5C524A]">Outstanding Balance</p>
                  <p
                    className={`font-mono-num text-lg font-extrabold ${
                      activeEntry.summary.balanceDueLkr > 0 ? 'text-[#B45309]' : 'text-emerald-700'
                    }`}
                  >
                    {formatCurrencyLkr(activeEntry.summary.balanceDueLkr)}
                  </p>
                </div>
              </div>

              {/* Collection Progress Bar */}
              <div className="space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE8DE]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      activeEntry.summary.status === 'paid' ? 'bg-emerald-700' : 'bg-[#D97706]'
                    }`}
                    style={{ width: `${activeEntry.summary.paidPercent}%` }}
                  />
                </div>
                <div className="font-mono-num flex justify-between text-[11px] text-[#5C524A]">
                  <span>Deposit: {formatCurrencyLkr(activeEntry.summary.depositPaidLkr)}</span>
                  <span>Instalments: {formatCurrencyLkr(activeEntry.summary.instalmentsPaidLkr)}</span>
                </div>
              </div>

              {/* Add Payment Form */}
              <form
                onSubmit={handleAddPayment}
                className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAF7F2] p-3.5 sm:grid-cols-12"
              >
                <div className="col-span-2 sm:col-span-4">
                  <label htmlFor="pay-amount" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                    Amount Received (LKR)
                  </label>
                  <input
                    id="pay-amount"
                    type="number"
                    inputMode="decimal"
                    value={payAmountRaw}
                    onChange={(e) => setPayAmountRaw(e.target.value)}
                    placeholder={
                      activeEntry.summary.balanceDueLkr > 0
                        ? String(activeEntry.summary.balanceDueLkr)
                        : '0'
                    }
                    className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-sm"
                  />
                </div>
                <div className="col-span-1 sm:col-span-4">
                  <label htmlFor="pay-type" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                    Type
                  </label>
                  <select
                    id="pay-type"
                    value={payType}
                    onChange={(e) => setPayType(e.target.value as PaymentType)}
                    className="min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs"
                  >
                    <option value="deposit">Deposit</option>
                    <option value="instalment">Instalment</option>
                    <option value="final">Final Balance</option>
                  </select>
                </div>
                <div className="col-span-1 sm:col-span-4">
                  <label htmlFor="pay-method" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                    Method
                  </label>
                  <select
                    id="pay-method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label htmlFor="pay-date" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                    Date
                  </label>
                  <input
                    id="pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="font-mono-num min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label htmlFor="pay-ref" className="block text-[11px] font-medium text-[#231F1D] mb-1">
                    Receipt / Bank Ref
                  </label>
                  <input
                    id="pay-ref"
                    type="text"
                    aria-label="Payment reference or note"
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Optional ref"
                    className="min-h-[40px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="col-span-2 sm:col-span-4 flex items-end">
                  <button
                    type="submit"
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#231F1D] px-3 text-xs font-semibold text-white hover:bg-[#3A332E] whitespace-nowrap"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>Record</span>
                  </button>
                </div>
                <input
                  type="text"
                  aria-label="Payment stage note"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Milestone note (e.g. Advance for teak wood)"
                  className="col-span-2 min-h-[36px] rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs sm:col-span-12"
                />
              </form>

              {payError && (
                <p className="text-xs font-medium text-red-700" role="alert">
                  {payError}
                </p>
              )}

              {/* Payment History Ledger */}
              {activeEntry.invoice.payments.length === 0 ? (
                <p className="text-xs text-[#5C524A]">No payments recorded against this invoice yet.</p>
              ) : (
                <ul className="divide-y divide-[#EFE8DE]">
                  {activeEntry.invoice.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#231F1D]">
                          {PAY_TYPE_LABEL[p.paymentType]} · {METHOD_LABEL[p.method]}
                          {p.reference ? ` (${p.reference})` : ''}
                        </p>
                        <p className="font-mono-num text-[11px] text-[#5C524A]">
                          {p.date}
                          {p.notes ? ` · ${p.notes}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-num font-bold text-emerald-700">
                          {formatCurrencyLkr(p.amountLkr)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeletePayment(p.id)}
                          aria-label={`Delete payment ${p.reference}`}
                          className="text-[#5C524A] hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Branded Printable Invoice Sheet */}
            <article className="print-surface rounded-2xl border border-[#E5DDD2] bg-white p-6 sm:p-8 space-y-5">
              <div className="flex flex-col gap-3 border-b-2 border-[#231F1D] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h4 className="font-display text-lg font-bold text-[#231F1D]">
                    {settings.workshopName || 'Woodify Carpentry Workshop'}
                  </h4>
                  <p className="text-xs text-[#5C524A]">
                    Tax / Workshop Invoice
                    {settings.workshopPhone ? ` · Tel: ${settings.workshopPhone}` : ''}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-bold tracking-wider text-[#231F1D]">INVOICE</p>
                  <p className="font-mono-num text-base font-bold text-[#B45309]">
                    {activeEntry.invoice.invoiceNumber}
                  </p>
                  <p className="font-mono-num text-xs text-[#5C524A]">
                    Issued: {activeEntry.invoice.issueDate} · Due: {activeEntry.invoice.dueDate}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF7F2] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[#5C524A]">Billed To</p>
                  <p className="text-sm font-bold text-[#231F1D]">
                    {activeEntry.invoice.customerName}
                  </p>
                  {activeEntry.invoice.customerAddress && (
                    <p className="text-[#5C524A]">{activeEntry.invoice.customerAddress}</p>
                  )}
                </div>
                <div className="sm:text-right">
                  <p className="font-semibold text-[#5C524A]">Order</p>
                  <p className="text-sm font-bold text-[#231F1D]">{activeEntry.invoice.title}</p>
                  <p className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    {activeEntry.summary.status === 'paid' && <CheckCircle2 className="h-3.5 w-3.5" />}
                    <span>{INV_STATUS_LABEL[activeEntry.summary.status]}</span>
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#D0C3B4] text-[#5C524A]">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Item</th>
                      <th className="py-2 pr-3 font-semibold text-right">Qty</th>
                      <th className="py-2 font-semibold text-right">Amount (LKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {activeEntry.invoice.lineItems.map((line) => (
                      <tr key={line.id}>
                        <td className="py-2 pr-3 font-medium text-[#231F1D]">{line.description}</td>
                        <td className="font-mono-num py-2 pr-3 text-right text-[#5C524A]">
                          {line.quantity} {line.unitLabel}
                        </td>
                        <td className="font-mono-num py-2 text-right font-semibold text-[#231F1D]">
                          {formatCurrencyLkr(line.quantity * line.unitPriceLkr)}
                        </td>
                      </tr>
                    ))}
                    {activeEntry.invoice.labourCostLkr > 0 && (
                      <tr>
                        <td className="py-2 pr-3 font-medium text-[#231F1D]" colSpan={2}>
                          Workshop Craftsmanship & Labour
                        </td>
                        <td className="font-mono-num py-2 text-right font-semibold">
                          {formatCurrencyLkr(activeEntry.invoice.labourCostLkr)}
                        </td>
                      </tr>
                    )}
                    {activeEntry.invoice.transportCostLkr > 0 && (
                      <tr>
                        <td className="py-2 pr-3 font-medium text-[#231F1D]" colSpan={2}>
                          Delivery & Site Installation
                        </td>
                        <td className="font-mono-num py-2 text-right font-semibold">
                          {formatCurrencyLkr(activeEntry.invoice.transportCostLkr)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col items-end space-y-1 border-t border-[#D0C3B4] pt-3 text-xs">
                <div className="flex w-full max-w-xs justify-between">
                  <span className="text-[#5C524A]">Invoice Total</span>
                  <span className="font-mono-num font-bold text-[#231F1D]">
                    {formatCurrencyLkr(activeEntry.summary.totalLkr)}
                  </span>
                </div>
                <div className="flex w-full max-w-xs justify-between text-emerald-700">
                  <span>Payments Received</span>
                  <span className="font-mono-num font-semibold">
                    -{formatCurrencyLkr(activeEntry.summary.paidLkr)}
                  </span>
                </div>
                <div className="flex w-full max-w-xs justify-between border-t border-[#231F1D] pt-1.5 text-sm font-extrabold text-[#231F1D]">
                  <span>Balance Due</span>
                  <span className="font-mono-num text-[#B45309]">
                    {formatCurrencyLkr(activeEntry.summary.balanceDueLkr)}
                  </span>
                </div>
              </div>
            </article>
          </>
        )}
      </div>
    </div>
  );
};
