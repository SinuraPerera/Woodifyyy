import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  FolderKanban,
  MessageCircle,
  Receipt,
} from 'lucide-react';
import type {
  Customer,
  InvoiceRecord,
  JobScheduleItem,
  Project,
  QualityInspection,
  QuotationRecord,
  WarrantyRecord,
  WorkshopSettings,
} from '../../types/karumate';
import {
  buildCustomerPortalSnapshot,
  buildInvoiceWhatsAppMessage,
  buildProjectUpdateWhatsAppMessage,
  buildQuotationWhatsAppMessage,
  buildWhatsAppShareUrl,
  encodePortalSnapshotToken,
  summarizeInvoicePayments,
} from '../../calculations/businessManagement';
import { PRODUCTION_STAGE_ORDER } from '../../calculations/workshopIntelligence';

interface WhatsAppCenterPanelProps {
  settings: WorkshopSettings;
  quotations: QuotationRecord[];
  invoices: InvoiceRecord[];
  projects: Project[];
  customers: Customer[];
  jobSchedules: JobScheduleItem[];
  qualityInspections: QualityInspection[];
  warranties: WarrantyRecord[];
}

type ShareKind = 'quotation' | 'invoice' | 'project_update';

export const WhatsAppCenterPanel: React.FC<WhatsAppCenterPanelProps> = ({
  settings,
  quotations,
  invoices,
  projects,
  customers,
  jobSchedules,
  qualityInspections,
  warranties,
}) => {
  const [kind, setKind] = useState<ShareKind>('quotation');
  const [selectedQuoteId, setSelectedQuoteId] = useState(quotations[0]?.id ?? '');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(invoices[0]?.id ?? '');
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? '');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedQuote = useMemo(
    () => quotations.find((q) => q.id === selectedQuoteId) ?? quotations[0] ?? null,
    [quotations, selectedQuoteId]
  );

  const selectedInvoice = useMemo(
    () => invoices.find((i) => i.id === selectedInvoiceId) ?? invoices[0] ?? null,
    [invoices, selectedInvoiceId]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null,
    [projects, selectedProjectId]
  );

  useEffect(() => {
    if (kind === 'quotation' && selectedQuote) {
      setRecipientPhone(selectedQuote.customerPhone);
      setMessageText(
        buildQuotationWhatsAppMessage(
          selectedQuote,
          settings.workshopName,
          settings.workshopPhone
        )
      );
      return;
    }

    if (kind === 'invoice' && selectedInvoice) {
      setRecipientPhone(selectedInvoice.customerPhone);
      setMessageText(buildInvoiceWhatsAppMessage(selectedInvoice, settings.workshopName));
      return;
    }

    if (kind === 'project_update' && selectedProject) {
      const customer = customers.find((c) => c.id === selectedProject.customerId) ?? null;
      const job = jobSchedules.find((j) => j.projectId === selectedProject.id);
      const projInvoices = invoices.filter((i) => i.projectId === selectedProject.id);
      const balanceDue = projInvoices.reduce(
        (sum, inv) => sum + summarizeInvoicePayments(inv).balanceDueLkr,
        0
      );

      let portalUrl = '';
      if (customer) {
        const snap = buildCustomerPortalSnapshot({
          workshopName: settings.workshopName,
          workshopPhone: settings.workshopPhone,
          customer,
          projects,
          jobSchedules,
          qualityInspections,
          invoices,
          warranties,
        });
        const token = encodePortalSnapshotToken(snap);
        const origin =
          typeof window !== 'undefined' ? window.location.origin : 'https://karumate.app';
        portalUrl = `${origin}/?portal=${token}`;
      }

      setRecipientPhone(customer?.phone ?? '');
      setMessageText(
        buildProjectUpdateWhatsAppMessage({
          workshopName: settings.workshopName,
          customerName: customer?.name ?? 'Valued Customer',
          projectName: selectedProject.name,
          stage: job?.stage ?? PRODUCTION_STAGE_ORDER[0],
          deliveryDate: job?.deliveryDate ?? '',
          balanceDueLkr: balanceDue,
          portalUrl,
        })
      );
    }
  }, [
    kind,
    selectedQuote,
    selectedInvoice,
    selectedProject,
    customers,
    jobSchedules,
    invoices,
    projects,
    qualityInspections,
    warranties,
    settings.workshopName,
    settings.workshopPhone,
  ]);

  const waUrl = useMemo(
    () => buildWhatsAppShareUrl(recipientPhone, messageText),
    [recipientPhone, messageText]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback: textarea stays editable & selectable
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Message Composer Controls */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5 lg:col-span-5">
        <div>
          <h2 className="font-display text-base font-bold text-[#231F1D]">
            WhatsApp Client Dispatch
          </h2>
          <p className="mt-0.5 text-xs text-[#5C524A]">
            Auto-format Sri Lankan LKR quotations, balance reminders, or live production updates with your client portal link.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setKind('quotation')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
              kind === 'quotation'
                ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#5C524A]'
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Quotation</span>
          </button>
          <button
            type="button"
            onClick={() => setKind('invoice')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
              kind === 'invoice'
                ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#5C524A]'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span>Invoice</span>
          </button>
          <button
            type="button"
            onClick={() => setKind('project_update')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
              kind === 'project_update'
                ? 'border-[#D97706] bg-[#FEF3C7] text-[#92400E]'
                : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#5C524A]'
            }`}
          >
            <FolderKanban className="h-4 w-4" />
            <span>Progress</span>
          </button>
        </div>

        {kind === 'quotation' && (
          <div>
            <label htmlFor="wa-quote-select" className="block text-xs font-semibold text-[#5C524A]">
              Select Quotation
            </label>
            <select
              id="wa-quote-select"
              value={selectedQuote?.id ?? ''}
              onChange={(e) => setSelectedQuoteId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            >
              {quotations.length === 0 ? (
                <option value="">No quotations saved</option>
              ) : (
                quotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quoteNumber} · {q.customerName}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        {kind === 'invoice' && (
          <div>
            <label htmlFor="wa-inv-select" className="block text-xs font-semibold text-[#5C524A]">
              Select Invoice
            </label>
            <select
              id="wa-inv-select"
              value={selectedInvoice?.id ?? ''}
              onChange={(e) => setSelectedInvoiceId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            >
              {invoices.length === 0 ? (
                <option value="">No invoices saved</option>
              ) : (
                invoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.invoiceNumber} · {i.customerName}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        {kind === 'project_update' && (
          <div>
            <label htmlFor="wa-proj-select" className="block text-xs font-semibold text-[#5C524A]">
              Select Project Build
            </label>
            <select
              id="wa-proj-select"
              value={selectedProject?.id ?? ''}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            >
              {projects.length === 0 ? (
                <option value="">No projects saved</option>
              ) : (
                projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="wa-phone-input" className="block text-xs font-semibold text-[#5C524A]">
            Client WhatsApp Number (Sri Lanka 07x or +94...)
          </label>
          <input
            id="wa-phone-input"
            type="tel"
            value={recipientPhone}
            onChange={(e) => setRecipientPhone(e.target.value)}
            placeholder="077 412 8930"
            className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
          />
        </div>
      </section>

      {/* Right: Message Preview & Send */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#231F1D]">
            Editable Message Preview
          </h3>
          <span className="text-xs text-[#5C524A]">
            Auto-normalizes Sri Lankan 07x numbers to +94
          </span>
        </div>

        <label htmlFor="wa-message-textarea" className="sr-only">
          WhatsApp message body
        </label>
        <textarea
          id="wa-message-textarea"
          rows={11}
          value={messageText}
          onChange={(e) => setMessageText(e.target.value)}
          className="w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] p-3.5 text-sm leading-relaxed text-[#231F1D]"
        />

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#15803D] px-5 text-sm font-semibold text-white hover:bg-[#166534] whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Open in WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D0C3B4] bg-white px-4 text-sm font-semibold text-[#231F1D] hover:bg-[#F3ECE2] whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#15803D]" />
                <span>Copied Message</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>Copy Message</span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
};
