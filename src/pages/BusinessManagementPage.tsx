import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  FileText,
  Globe,
  MessageCircle,
  ShieldCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import type {
  CostEstimate,
  Customer,
  ExpenseRecord,
  InvoiceRecord,
  JobScheduleItem,
  Project,
  PurchaseOrderRecord,
  QualityInspection,
  QuotationRecord,
  SupplierPriceQuote,
  SupplierRecord,
  WarrantyRecord,
  WorkshopSettings,
} from '../types/karumate';
import {
  analyzeProjectProfits,
  getWarrantyStatus,
  summarizeInvoicePayments,
} from '../calculations/businessManagement';
import { formatCurrencyLkr } from '../calculations/units';
import { QuotationsPanel } from '../components/business/QuotationsPanel';
import { InvoicesPaymentsPanel } from '../components/business/InvoicesPaymentsPanel';
import { CustomerPortalPanel } from '../components/business/CustomerPortalPanel';
import { SupplierManagementPanel } from '../components/business/SupplierManagementPanel';
import { ProfitAnalyticsPanel } from '../components/business/ProfitAnalyticsPanel';
import { WhatsAppCenterPanel } from '../components/business/WhatsAppCenterPanel';
import { WarrantyManagementPanel } from '../components/business/WarrantyManagementPanel';
import { useI18n } from '../i18n/I18nContext';

export type BusinessSubTab =
  | 'quotations'
  | 'invoices'
  | 'portal'
  | 'suppliers'
  | 'analytics'
  | 'whatsapp'
  | 'warranty';

interface BusinessManagementPageProps {
  settings: WorkshopSettings;
  customers: Customer[];
  projects: Project[];
  costEstimates: CostEstimate[];
  expenses: ExpenseRecord[];
  suppliers: SupplierRecord[];
  purchases: PurchaseOrderRecord[];
  jobSchedules: JobScheduleItem[];
  qualityInspections: QualityInspection[];
  quotations: QuotationRecord[];
  invoices: InvoiceRecord[];
  supplierPrices: SupplierPriceQuote[];
  warranties: WarrantyRecord[];
  initialSubTab?: BusinessSubTab | null;
  onClearInitialSubTab?: () => void;
  onSaveQuotation: (quotation: QuotationRecord) => Promise<void>;
  onDeleteQuotation: (id: string) => Promise<void>;
  onSaveInvoice: (invoice: InvoiceRecord) => Promise<void>;
  onDeleteInvoice: (id: string) => Promise<void>;
  onSaveSupplierPrice: (quote: SupplierPriceQuote) => Promise<void>;
  onDeleteSupplierPrice: (id: string) => Promise<void>;
  onSaveWarranty: (warranty: WarrantyRecord) => Promise<void>;
  onDeleteWarranty: (id: string) => Promise<void>;
}

export const BusinessManagementPage: React.FC<BusinessManagementPageProps> = ({
  settings,
  customers,
  projects,
  costEstimates,
  expenses,
  suppliers,
  purchases,
  jobSchedules,
  qualityInspections,
  quotations,
  invoices,
  supplierPrices,
  warranties,
  initialSubTab,
  onClearInitialSubTab,
  onSaveQuotation,
  onDeleteQuotation,
  onSaveInvoice,
  onDeleteInvoice,
  onSaveSupplierPrice,
  onDeleteSupplierPrice,
  onSaveWarranty,
  onDeleteWarranty,
}) => {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<BusinessSubTab>(initialSubTab ?? 'quotations');
  const [draftQuoteToInvoice, setDraftQuoteToInvoice] = useState<QuotationRecord | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onClearInitialSubTab?.();
    }
  }, [initialSubTab, onClearInitialSubTab]);

  const kpis = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const activeQuotesCount = quotations.filter((q) => q.status !== 'declined').length;
    const outstandingBalanceLkr = invoices.reduce(
      (sum, inv) => sum + summarizeInvoicePayments(inv, todayIso).balanceDueLkr,
      0
    );
    const openServiceTickets = warranties.reduce(
      (sum, w) => sum + getWarrantyStatus(w, todayIso).openServiceCount,
      0
    );
    const profitSum = analyzeProjectProfits({
      projects,
      customers,
      costEstimates,
      quotations,
      invoices,
      expenses,
    });
    return {
      activeQuotesCount,
      outstandingBalanceLkr,
      openServiceTickets,
      actualProfitLkr: profitSum.totalActualProfitLkr,
    };
  }, [quotations, invoices, warranties, projects, customers, costEstimates, expenses]);

  const handleConvertToInvoice = (quote: QuotationRecord) => {
    setDraftQuoteToInvoice(quote);
    setSubTab('invoices');
  };

  const tabs: { id: BusinessSubTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'quotations',
      label: t('biz.tab.quotations'),
      icon: <FileText className="h-4 w-4" />,
    },
    {
      id: 'invoices',
      label: t('biz.tab.invoices'),
      icon: <CreditCard className="h-4 w-4" />,
    },
    {
      id: 'portal',
      label: t('biz.tab.portal'),
      icon: <Globe className="h-4 w-4" />,
    },
    {
      id: 'suppliers',
      label: t('biz.tab.suppliers'),
      icon: <Store className="h-4 w-4" />,
    },
    {
      id: 'analytics',
      label: t('biz.tab.analytics'),
      icon: <TrendingUp className="h-4 w-4" />,
    },
    {
      id: 'whatsapp',
      label: t('biz.tab.whatsapp'),
      icon: <MessageCircle className="h-4 w-4" />,
    },
    {
      id: 'warranty',
      label: t('biz.tab.warranty'),
      icon: <ShieldCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-1">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[#231F1D]">
          {t('biz.title')}
        </h2>
        <p className="text-sm text-[#5C524A]">{t('biz.subtitle')}</p>
      </header>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSubTab('quotations')}
          className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('biz.kpi.quotes')}</p>
          <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#231F1D]">
            {kpis.activeQuotesCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('invoices')}
          className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('biz.kpi.outstanding')}</p>
          <p
            className={`font-mono-num mt-1.5 text-base font-bold sm:text-xl whitespace-nowrap ${
              kpis.outstandingBalanceLkr > 0 ? 'text-[#B45309]' : 'text-[#15803D]'
            }`}
          >
            {formatCurrencyLkr(kpis.outstandingBalanceLkr)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('analytics')}
          className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('biz.kpi.profit')}</p>
          <p
            className={`font-mono-num mt-1.5 text-base font-bold sm:text-xl whitespace-nowrap ${
              kpis.actualProfitLkr >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {formatCurrencyLkr(kpis.actualProfitLkr)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('warranty')}
          className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('biz.kpi.tickets')}</p>
          <p
            className={`font-mono-num mt-1.5 text-2xl font-bold ${
              kpis.openServiceTickets > 0 ? 'text-[#B45309]' : 'text-[#231F1D]'
            }`}
          >
            {kpis.openServiceTickets}
          </p>
        </button>
      </section>

      {/* Sub-navigation Tabs */}
      <nav
        aria-label="Business and Customer Management sections"
        className="no-print flex flex-wrap gap-2 border-b border-[#E5DDD2] pb-3"
      >
        {tabs.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#231F1D] bg-[#231F1D] text-white'
                  : 'border-[#E5DDD2] bg-white text-[#231F1D] hover:border-[#D97706]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Active Panel */}
      {subTab === 'quotations' && (
        <QuotationsPanel
          settings={settings}
          quotations={quotations}
          customers={customers}
          projects={projects}
          costEstimates={costEstimates}
          onSaveQuotation={onSaveQuotation}
          onDeleteQuotation={onDeleteQuotation}
          onConvertToInvoice={handleConvertToInvoice}
        />
      )}

      {subTab === 'invoices' && (
        <InvoicesPaymentsPanel
          settings={settings}
          invoices={invoices}
          customers={customers}
          projects={projects}
          draftFromQuotation={draftQuoteToInvoice}
          onClearDraftQuotation={() => setDraftQuoteToInvoice(null)}
          onSaveInvoice={onSaveInvoice}
          onDeleteInvoice={onDeleteInvoice}
        />
      )}

      {subTab === 'portal' && (
        <CustomerPortalPanel
          settings={settings}
          customers={customers}
          projects={projects}
          jobSchedules={jobSchedules}
          qualityInspections={qualityInspections}
          invoices={invoices}
          warranties={warranties}
          onSaveWarranty={onSaveWarranty}
        />
      )}

      {subTab === 'suppliers' && (
        <SupplierManagementPanel
          suppliers={suppliers}
          purchases={purchases}
          supplierPrices={supplierPrices}
          onSaveSupplierPrice={onSaveSupplierPrice}
          onDeleteSupplierPrice={onDeleteSupplierPrice}
        />
      )}

      {subTab === 'analytics' && (
        <ProfitAnalyticsPanel
          projects={projects}
          customers={customers}
          costEstimates={costEstimates}
          quotations={quotations}
          invoices={invoices}
          expenses={expenses}
        />
      )}

      {subTab === 'whatsapp' && (
        <WhatsAppCenterPanel
          settings={settings}
          quotations={quotations}
          invoices={invoices}
          projects={projects}
          customers={customers}
          jobSchedules={jobSchedules}
          qualityInspections={qualityInspections}
          warranties={warranties}
        />
      )}

      {subTab === 'warranty' && (
        <WarrantyManagementPanel
          warranties={warranties}
          customers={customers}
          projects={projects}
          onSaveWarranty={onSaveWarranty}
          onDeleteWarranty={onDeleteWarranty}
        />
      )}
    </div>
  );
};
