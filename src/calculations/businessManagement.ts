import type {
  BusinessLineItem,
  CostEstimate,
  Customer,
  CustomerPortalSnapshot,
  ExpenseRecord,
  InvoiceRecord,
  InvoiceStatus,
  JobScheduleItem,
  ProductionStage,
  Project,
  PurchaseOrderRecord,
  QualityInspection,
  QuotationRecord,
  SupplierPriceQuote,
  SupplierRecord,
  WarrantyRecord,
} from '../types/karumate';
import { formatCurrencyLkr } from './units';
import {
  PRODUCTION_STAGE_ORDER,
  diffDaysIso,
  summarizeQualityInspection,
} from './workshopIntelligence';

export function roundLkr(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeBusinessTotals(
  lineItems: BusinessLineItem[],
  labourCostLkr: number,
  transportCostLkr: number,
  discountLkr: number
): {
  materialsTotalLkr: number;
  subtotalLkr: number;
  totalLkr: number;
} {
  const materialsTotalLkr = roundLkr(
    lineItems.reduce((sum, item) => sum + item.quantity * item.unitPriceLkr, 0)
  );
  const subtotalLkr = roundLkr(
    materialsTotalLkr + Math.max(0, labourCostLkr) + Math.max(0, transportCostLkr)
  );
  const totalLkr = roundLkr(Math.max(0, subtotalLkr - Math.max(0, discountLkr)));
  return { materialsTotalLkr, subtotalLkr, totalLkr };
}

export function generateNextDocNumber(
  prefix: string,
  existingNumbers: string[],
  yearStr: string = new Date().toISOString().slice(0, 4)
): string {
  const pattern = new RegExp(`^${prefix}-${yearStr}-(\\d+)$`);
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = pattern.exec(num.trim());
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}-${yearStr}-${String(maxSeq + 1).padStart(3, '0')}`;
}

export interface InvoicePaymentSummary {
  totalLkr: number;
  paidLkr: number;
  depositPaidLkr: number;
  instalmentsPaidLkr: number;
  balanceDueLkr: number;
  paidPercent: number;
  status: InvoiceStatus;
  daysUntilDue: number;
}

export function summarizeInvoicePayments(
  invoice: InvoiceRecord,
  todayIso: string = new Date().toISOString().slice(0, 10)
): InvoicePaymentSummary {
  const paidLkr = roundLkr(invoice.payments.reduce((s, p) => s + Math.max(0, p.amountLkr), 0));
  const depositPaidLkr = roundLkr(
    invoice.payments
      .filter((p) => p.paymentType === 'deposit')
      .reduce((s, p) => s + Math.max(0, p.amountLkr), 0)
  );
  const instalmentsPaidLkr = roundLkr(
    invoice.payments
      .filter((p) => p.paymentType === 'instalment' || p.paymentType === 'final')
      .reduce((s, p) => s + Math.max(0, p.amountLkr), 0)
  );
  const totalLkr = Math.max(0, roundLkr(invoice.totalLkr));
  const balanceDueLkr = Math.max(0, roundLkr(totalLkr - paidLkr));
  const paidPercent =
    totalLkr > 0 ? Math.min(100, Math.round((paidLkr / totalLkr) * 1000) / 10) : 100;
  const daysUntilDue = diffDaysIso(todayIso, invoice.dueDate);

  let status: InvoiceStatus = 'unpaid';
  if (balanceDueLkr <= 0 && totalLkr > 0) {
    status = 'paid';
  } else if (daysUntilDue < 0 && balanceDueLkr > 0) {
    status = 'overdue';
  } else if (paidLkr > 0) {
    const hasOnlyDeposit = invoice.payments.every((p) => p.paymentType === 'deposit');
    status = hasOnlyDeposit ? 'deposit_paid' : 'partial';
  }

  return {
    totalLkr,
    paidLkr,
    depositPaidLkr,
    instalmentsPaidLkr,
    balanceDueLkr,
    paidPercent,
    status,
    daysUntilDue,
  };
}

export interface SupplierItemComparison {
  itemKey: string;
  itemName: string;
  category: string;
  unitLabel: string;
  offers: {
    quote: SupplierPriceQuote;
    supplierName: string;
    leadTimeDays: number;
    isLowestPrice: boolean;
    deltaFromLowestLkr: number;
  }[];
  lowestPriceLkr: number;
  bestSupplierName: string;
}

export function compareSupplierPrices(
  quotes: SupplierPriceQuote[],
  suppliers: SupplierRecord[]
): SupplierItemComparison[] {
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));
  const grouped = new Map<string, SupplierPriceQuote[]>();

  for (const q of quotes) {
    const key = q.itemName.trim().toLowerCase();
    const bucket = grouped.get(key) ?? [];
    bucket.push(q);
    grouped.set(key, bucket);
  }

  const comparisons: SupplierItemComparison[] = [];
  for (const [itemKey, group] of grouped.entries()) {
    const sorted = [...group].sort((a, b) => a.unitPriceLkr - b.unitPriceLkr);
    const lowest = sorted[0]?.unitPriceLkr ?? 0;
    const offers = sorted.map((q) => {
      const sup = supplierMap.get(q.supplierId);
      return {
        quote: q,
        supplierName: sup?.name ?? 'Unknown Supplier',
        leadTimeDays: sup?.leadTimeDays ?? 0,
        isLowestPrice: q.unitPriceLkr === lowest,
        deltaFromLowestLkr: roundLkr(q.unitPriceLkr - lowest),
      };
    });
    comparisons.push({
      itemKey,
      itemName: sorted[0].itemName,
      category: sorted[0].category,
      unitLabel: sorted[0].unitLabel,
      offers,
      lowestPriceLkr: lowest,
      bestSupplierName: offers[0]?.supplierName ?? '—',
    });
  }

  return comparisons.sort((a, b) => a.itemName.localeCompare(b.itemName));
}

export interface ProjectProfitRow {
  projectId: string;
  projectName: string;
  customerName: string;
  status: Project['status'];
  estimatedRevenueLkr: number;
  estimatedCostLkr: number;
  estimatedProfitLkr: number;
  estimatedMarginPercent: number;
  invoicedRevenueLkr: number;
  collectedRevenueLkr: number;
  actualExpenseLkr: number;
  actualProfitLkr: number;
  actualMarginPercent: number;
  profitVarianceLkr: number;
}

export interface WorkshopProfitSummary {
  rows: ProjectProfitRow[];
  totalEstimatedRevenueLkr: number;
  totalEstimatedProfitLkr: number;
  totalInvoicedLkr: number;
  totalCollectedLkr: number;
  totalActualExpensesLkr: number;
  totalActualProfitLkr: number;
  avgEstimatedMarginPercent: number;
  avgActualMarginPercent: number;
}

export function analyzeProjectProfits(params: {
  projects: Project[];
  customers: Customer[];
  costEstimates: CostEstimate[];
  quotations: QuotationRecord[];
  invoices: InvoiceRecord[];
  expenses: ExpenseRecord[];
}): WorkshopProfitSummary {
  const { projects, customers, costEstimates, quotations, invoices, expenses } = params;
  const customerMap = new Map(customers.map((c) => [c.id, c.name]));

  const rows: ProjectProfitRow[] = projects.map((proj) => {
    const projEstimates = costEstimates.filter((e) => e.projectId === proj.id);
    const projQuotes = quotations.filter(
      (q) => q.projectId === proj.id && q.status !== 'declined'
    );
    const projInvoices = invoices.filter((i) => i.projectId === proj.id);
    const projExpenses = expenses.filter((ex) => ex.projectId === proj.id);

    // Prefer accepted quotation, else latest active quote, else latest cost estimate
    const acceptedQuote = projQuotes.find((q) => q.status === 'accepted') ?? projQuotes[0];
    const latestEst = projEstimates[0];

    const estimatedRevenueLkr = acceptedQuote
      ? acceptedQuote.totalLkr
      : latestEst
        ? latestEst.finalQuotationLkr
        : projInvoices.reduce((s, inv) => s + inv.totalLkr, 0);

    const estimatedCostLkr = latestEst
      ? latestEst.subtotalCostLkr
      : acceptedQuote
        ? roundLkr(acceptedQuote.subtotalLkr * 0.8)
        : 0;

    const estimatedProfitLkr = roundLkr(estimatedRevenueLkr - estimatedCostLkr);
    const estimatedMarginPercent =
      estimatedRevenueLkr > 0
        ? Math.round((estimatedProfitLkr / estimatedRevenueLkr) * 1000) / 10
        : 0;

    const invoicedRevenueLkr = roundLkr(projInvoices.reduce((s, i) => s + i.totalLkr, 0));
    const collectedRevenueLkr = roundLkr(
      projInvoices.reduce(
        (s, i) => s + i.payments.reduce((ps, p) => ps + p.amountLkr, 0),
        0
      )
    );
    const actualExpenseLkr = roundLkr(projExpenses.reduce((s, ex) => s + ex.amountLkr, 0));

    // Use invoiced revenue when billed, otherwise collected or estimated baseline if expenses exist
    const realizedBaseRevenue =
      invoicedRevenueLkr > 0 ? invoicedRevenueLkr : collectedRevenueLkr;
    const actualProfitLkr = roundLkr(realizedBaseRevenue - actualExpenseLkr);
    const actualMarginPercent =
      realizedBaseRevenue > 0
        ? Math.round((actualProfitLkr / realizedBaseRevenue) * 1000) / 10
        : 0;
    const profitVarianceLkr = roundLkr(actualProfitLkr - estimatedProfitLkr);

    return {
      projectId: proj.id,
      projectName: proj.name,
      customerName: proj.customerId ? (customerMap.get(proj.customerId) ?? 'Client') : 'Workshop',
      status: proj.status,
      estimatedRevenueLkr,
      estimatedCostLkr,
      estimatedProfitLkr,
      estimatedMarginPercent,
      invoicedRevenueLkr,
      collectedRevenueLkr,
      actualExpenseLkr,
      actualProfitLkr,
      actualMarginPercent,
      profitVarianceLkr,
    };
  });

  const totalEstimatedRevenueLkr = roundLkr(rows.reduce((s, r) => s + r.estimatedRevenueLkr, 0));
  const totalEstimatedProfitLkr = roundLkr(rows.reduce((s, r) => s + r.estimatedProfitLkr, 0));
  const totalInvoicedLkr = roundLkr(rows.reduce((s, r) => s + r.invoicedRevenueLkr, 0));
  const totalCollectedLkr = roundLkr(rows.reduce((s, r) => s + r.collectedRevenueLkr, 0));
  const totalActualExpensesLkr = roundLkr(expenses.reduce((s, e) => s + e.amountLkr, 0));
  const totalActualProfitLkr = roundLkr(totalInvoicedLkr - totalActualExpensesLkr);

  const avgEstimatedMarginPercent =
    totalEstimatedRevenueLkr > 0
      ? Math.round((totalEstimatedProfitLkr / totalEstimatedRevenueLkr) * 1000) / 10
      : 0;
  const avgActualMarginPercent =
    totalInvoicedLkr > 0
      ? Math.round((totalActualProfitLkr / totalInvoicedLkr) * 1000) / 10
      : 0;

  return {
    rows,
    totalEstimatedRevenueLkr,
    totalEstimatedProfitLkr,
    totalInvoicedLkr,
    totalCollectedLkr,
    totalActualExpensesLkr,
    totalActualProfitLkr,
    avgEstimatedMarginPercent,
    avgActualMarginPercent,
  };
}

export function addMonthsIso(startDateIso: string, months: number): string {
  const parts = startDateIso.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return startDateIso;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1 + Math.max(0, months), parts[2]));
  return d.toISOString().slice(0, 10);
}

export type WarrantyStatus = 'active' | 'expiring_soon' | 'expired';

export function getWarrantyStatus(
  warranty: WarrantyRecord,
  todayIso: string = new Date().toISOString().slice(0, 10)
): {
  status: WarrantyStatus;
  daysRemaining: number;
  openServiceCount: number;
} {
  const daysRemaining = diffDaysIso(todayIso, warranty.endDate);
  const openServiceCount = warranty.serviceRequests.filter((r) => r.status !== 'resolved').length;
  let status: WarrantyStatus = 'active';
  if (daysRemaining < 0) status = 'expired';
  else if (daysRemaining <= 30) status = 'expiring_soon';
  return { status, daysRemaining, openServiceCount };
}

export function normalizeSriLankaPhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('94')) return digits;
  if (digits.startsWith('0') && digits.length >= 9) return `94${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppShareUrl(phone: string, message: string): string {
  const normalized = normalizeSriLankaPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildQuotationWhatsAppMessage(
  quote: QuotationRecord,
  workshopName: string,
  workshopPhone: string
): string {
  const sender = workshopName || 'Woodify Carpentry Workshop';
  const lines = [
    `*${sender}* — Quotation *${quote.quoteNumber}*`,
    `Dear ${quote.customerName || 'Customer'},`,
    `Please find your furniture quotation summary for *${quote.title}*:`,
    '',
    ...quote.lineItems.map(
      (item) =>
        `• ${item.description} (${item.quantity} ${item.unitLabel}): ${formatCurrencyLkr(
          item.quantity * item.unitPriceLkr
        )}`
    ),
  ];
  if (quote.labourCostLkr > 0) {
    lines.push(`• Craftsmanship & Labour: ${formatCurrencyLkr(quote.labourCostLkr)}`);
  }
  if (quote.transportCostLkr > 0) {
    lines.push(`• Delivery & Installation: ${formatCurrencyLkr(quote.transportCostLkr)}`);
  }
  if (quote.discountLkr > 0) {
    lines.push(`• Workshop Discount: -${formatCurrencyLkr(quote.discountLkr)}`);
  }
  lines.push(
    '',
    `*Total Quotation: ${formatCurrencyLkr(quote.totalLkr)}*`,
    `Valid until: ${quote.validUntil} | Warranty: ${quote.warrantyMonths} months`,
    quote.terms ? `Terms: ${quote.terms}` : '',
    workshopPhone ? `Contact: ${workshopPhone}` : ''
  );
  return lines.filter((l) => l !== '').join('\n');
}

export function buildInvoiceWhatsAppMessage(
  invoice: InvoiceRecord,
  workshopName: string,
  todayIso: string = new Date().toISOString().slice(0, 10)
): string {
  const sender = workshopName || 'Woodify Carpentry Workshop';
  const sum = summarizeInvoicePayments(invoice, todayIso);
  const lines = [
    `*${sender}* — Invoice *${invoice.invoiceNumber}*`,
    `Dear ${invoice.customerName || 'Customer'},`,
    `Project: *${invoice.title}*`,
    `Total Invoice: ${formatCurrencyLkr(sum.totalLkr)}`,
    `Paid to Date: ${formatCurrencyLkr(sum.paidLkr)}`,
    `*Balance Due: ${formatCurrencyLkr(sum.balanceDueLkr)}*`,
    `Due Date: ${invoice.dueDate}`,
    invoice.notes ? `Note: ${invoice.notes}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

const STAGE_CUSTOMER_LABELS: Record<ProductionStage, string> = {
  design: 'Design & Cut List Confirmed',
  cutting: 'Board & Timber Cutting',
  joinery: 'Joinery & Milling',
  assembly: 'Carcass & Frame Assembly',
  finishing: 'Sanding & Finishing Coat',
  qc_ready: 'Final QC Inspection Passed',
  delivered: 'Delivered & Installed',
};

export function buildProjectUpdateWhatsAppMessage(params: {
  workshopName: string;
  customerName: string;
  projectName: string;
  stage: ProductionStage;
  deliveryDate: string;
  balanceDueLkr: number;
  portalUrl?: string;
}): string {
  const sender = params.workshopName || 'Woodify Carpentry Workshop';
  const idx = PRODUCTION_STAGE_ORDER.indexOf(params.stage);
  const pct =
    idx >= 0 ? Math.round(((idx + 1) / PRODUCTION_STAGE_ORDER.length) * 100) : 20;
  const lines = [
    `*${sender}* — Project Update`,
    `Hello ${params.customerName},`,
    `Your order *${params.projectName}* is currently at: *${STAGE_CUSTOMER_LABELS[params.stage]}* (${pct}% complete).`,
    params.deliveryDate ? `Estimated Delivery: ${params.deliveryDate}` : '',
    params.balanceDueLkr > 0
      ? `Remaining Balance: ${formatCurrencyLkr(params.balanceDueLkr)}`
      : 'Payment Status: Settled in full',
    params.portalUrl ? `View live status portal: ${params.portalUrl}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildCustomerPortalSnapshot(params: {
  workshopName: string;
  workshopPhone: string;
  customer: Customer;
  projects: Project[];
  jobSchedules: JobScheduleItem[];
  qualityInspections: QualityInspection[];
  invoices: InvoiceRecord[];
  warranties: WarrantyRecord[];
  todayIso?: string;
}): CustomerPortalSnapshot {
  const {
    workshopName,
    workshopPhone,
    customer,
    projects,
    jobSchedules,
    qualityInspections,
    invoices,
    warranties,
    todayIso = new Date().toISOString().slice(0, 10),
  } = params;

  const custProjects = projects.filter((p) => p.customerId === customer.id);
  const custInvoices = invoices.filter(
    (inv) =>
      inv.customerId === customer.id ||
      inv.customerName.trim().toLowerCase() === customer.name.trim().toLowerCase()
  );
  const custWarranties = warranties.filter(
    (w) =>
      w.customerId === customer.id ||
      w.customerName.trim().toLowerCase() === customer.name.trim().toLowerCase()
  );

  return {
    workshopName: workshopName || 'Woodify Carpentry Workshop',
    workshopPhone,
    customerName: customer.name,
    customerPhone: customer.phone,
    generatedAt: todayIso,
    projects: custProjects.map((p) => {
      const job = jobSchedules.find((j) => j.projectId === p.id);
      const qc = qualityInspections.find((q) => q.projectId === p.id);
      const stage: ProductionStage =
        job?.stage ?? (p.status === 'completed' ? 'delivered' : 'design');
      const idx = PRODUCTION_STAGE_ORDER.indexOf(stage);
      const progressPercent =
        idx >= 0 ? Math.round(((idx + 1) / PRODUCTION_STAGE_ORDER.length) * 100) : 15;
      const qcSum = qc ? summarizeQualityInspection(qc.items) : null;
      return {
        name: p.name,
        stageLabel: STAGE_CUSTOMER_LABELS[stage],
        progressPercent,
        deliveryDate: job?.deliveryDate ?? 'To be confirmed',
        qcStatusLabel: qcSum
          ? qcSum.recommendedStatus === 'passed'
            ? 'Passed Final Inspection'
            : `${qcSum.passCount}/${qcSum.totalApplicable} Checks Passed`
          : 'Scheduled',
      };
    }),
    invoices: custInvoices.map((inv) => {
      const sum = summarizeInvoicePayments(inv, todayIso);
      return {
        invoiceNumber: inv.invoiceNumber,
        title: inv.title,
        totalLkr: sum.totalLkr,
        paidLkr: sum.paidLkr,
        balanceDueLkr: sum.balanceDueLkr,
        status: sum.status,
      };
    }),
    warranties: custWarranties.map((w) => ({
      projectTitle: w.projectTitle,
      endDate: w.endDate,
      coverageTerms: w.coverageTerms,
      openRequests: w.serviceRequests.filter((r) => r.status !== 'resolved').length,
    })),
  };
}

export function encodePortalSnapshotToken(snapshot: CustomerPortalSnapshot): string {
  const json = JSON.stringify(snapshot);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePortalSnapshotToken(token: string): CustomerPortalSnapshot | null {
  try {
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as CustomerPortalSnapshot;
    if (!parsed || typeof parsed !== 'object' || !parsed.customerName) return null;
    return parsed;
  } catch {
    return null;
  }
}
