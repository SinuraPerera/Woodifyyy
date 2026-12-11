import React from 'react';
import {
  ArrowRight,
  Bot,
  Box,
  Calculator,
  CalendarClock,
  Camera,
  ClipboardCheck,
  ClipboardList,
  Compass,
  CreditCard,
  FileText,
  FolderPlus,
  Globe,
  Layers,
  LayoutGrid,
  MessageCircle,
  Mic,
  PackageSearch,
  Puzzle,
  Receipt,
  Recycle,
  Ruler,
  Scissors,
  ShieldCheck,
  Store,
  TrendingUp,
  Wand2,
  Wrench,
} from 'lucide-react';
import type {
  AiInnovationSubTab,
  AppTab,
  Customer,
  CutList,
  ExpenseRecord,
  InventoryItem,
  MaterialEstimateRecord,
  MeasurementRecord,
  Project,
  WorkshopSettings,
} from '../types/karumate';
import type { IntelligenceSubTab } from './WorkshopIntelligencePage';
import type { BusinessSubTab } from './BusinessManagementPage';
import { useI18n } from '../i18n/I18nContext';
import {
  SQ_MM_PER_SQ_FT,
  SQ_MM_PER_SQ_M,
  formatCurrencyLkr,
  formatMeasure,
} from '../calculations/units';

interface DashboardPageProps {
  settings: WorkshopSettings;
  projects: Project[];
  customers: Customer[];
  measurements: MeasurementRecord[];
  materialEstimates: MaterialEstimateRecord[];
  cutLists: CutList[];
  inventory: InventoryItem[];
  expenses: ExpenseRecord[];
  onNavigate: (tab: AppTab) => void;
  onOpenAssistant: (subTab: AiInnovationSubTab) => void;
  onOpenIntelligence: (subTab: IntelligenceSubTab) => void;
  onOpenBusiness: (subTab: BusinessSubTab) => void;
  onStartNewProject: () => void;
  onStartNewCutList: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenCutList: (cutListId: string) => void;
  onOpenMeasurement: (measurement: MeasurementRecord) => void;
  onOpenMaterialEstimate: (estimate: MaterialEstimateRecord) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  settings,
  projects,
  customers,
  measurements,
  materialEstimates,
  cutLists,
  inventory,
  expenses,
  onNavigate,
  onOpenAssistant,
  onOpenIntelligence,
  onOpenBusiness,
  onStartNewProject,
  onStartNewCutList,
  onOpenProject,
  onOpenCutList,
  onOpenMeasurement,
  onOpenMaterialEstimate,
}) => {
  const { t } = useI18n();

  const activeProjects = projects.filter((p) => p.status !== 'completed');
  const lowStockCount = inventory.filter((item) => item.quantity <= item.minThreshold).length;
  const totalExpensesLkr = expenses.reduce((sum, e) => sum + e.amountLkr, 0);
  const totalSavedCalculations = measurements.length + materialEstimates.length;
  const customerMap = new Map(customers.map((c) => [c.id, c.name]));

  // Merge recent measurements and material calculations into one chronological activity feed
  const recentCalcs = [
    ...measurements.map((m) => ({
      kind: 'measurement' as const,
      id: m.id,
      createdAt: m.createdAt,
      title: m.label,
      record: m,
    })),
    ...materialEstimates.map((e) => ({
      kind: 'material' as const,
      id: e.id,
      createdAt: e.createdAt,
      title: e.label || e.presetName,
      record: e,
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const quickActions = [
    {
      id: 'measure',
      title: t('dashboard.action.measure'),
      desc: t('dashboard.action.measureDesc'),
      icon: <Ruler className="h-5 w-5" />,
      primary: true,
      onClick: () => onNavigate('measure'),
    },
    {
      id: 'studio',
      title: t('dashboard.action.studio'),
      desc: t('dashboard.action.studioDesc'),
      icon: <Box className="h-5 w-5" />,
      primary: false,
      onClick: () => onNavigate('studio'),
    },
    {
      id: 'materials',
      title: t('dashboard.action.materials'),
      desc: t('dashboard.action.materialsDesc'),
      icon: <Layers className="h-5 w-5" />,
      primary: false,
      onClick: () => onNavigate('materials'),
    },
    {
      id: 'cutlist',
      title: t('dashboard.action.cutlist'),
      desc: t('dashboard.action.cutlistDesc'),
      icon: <ClipboardList className="h-5 w-5" />,
      primary: false,
      onClick: onStartNewCutList,
    },
    {
      id: 'costing',
      title: t('nav.costing'),
      desc: t('costing.subtitle'),
      icon: <Calculator className="h-5 w-5" />,
      primary: false,
      onClick: () => onNavigate('costing'),
    },
    {
      id: 'project',
      title: t('dashboard.action.project'),
      desc: t('dashboard.action.projectDesc'),
      icon: <FolderPlus className="h-5 w-5" />,
      primary: false,
      onClick: onStartNewProject,
    },
  ];

  const intelligentTools = [
    {
      id: 'optimizer',
      title: t('dashboard.action.optimizer'),
      desc: t('dashboard.action.optimizerDesc'),
      icon: <LayoutGrid className="h-5 w-5" />,
      onClick: () => onNavigate('optimizer'),
    },
    {
      id: 'joinery',
      title: t('dashboard.action.joinery'),
      desc: t('dashboard.action.joineryDesc'),
      icon: <Puzzle className="h-5 w-5" />,
      onClick: () => onNavigate('joinery'),
    },
    {
      id: 'hardware',
      title: t('dashboard.action.hardware'),
      desc: t('dashboard.action.hardwareDesc'),
      icon: <Wrench className="h-5 w-5" />,
      onClick: () => onNavigate('hardware'),
    },
    {
      id: 'edgebanding',
      title: t('dashboard.action.edgebanding'),
      desc: t('dashboard.action.edgebandingDesc'),
      icon: <Scissors className="h-5 w-5" />,
      onClick: () => onNavigate('edgebanding'),
    },
    {
      id: 'geometry',
      title: t('dashboard.action.geometry'),
      desc: t('dashboard.action.geometryDesc'),
      icon: <Compass className="h-5 w-5" />,
      onClick: () => onNavigate('geometry'),
    },
    {
      id: 'assistant',
      title: t('dashboard.action.assistant'),
      desc: t('dashboard.action.assistantDesc'),
      icon: <Camera className="h-5 w-5" />,
      onClick: () => onNavigate('assistant'),
    },
  ];

  return (
    <div className="space-y-7">
      {/* Workshop Welcome Banner — single dominant CTA + 1 quiet secondary action */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-5 text-[#FAF7F2] sm:p-6 lg:p-8">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#F59E0B]">
              {settings.workshopName ? settings.workshopName : t('app.tagline')}
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-white lg:text-3xl text-balance">
              {t('dashboard.welcome')}
            </h2>
            <p className="text-sm leading-relaxed text-[#D6CBC0]">
              {t('dashboard.subtitle')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('measure')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B45309] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Ruler className="h-4 w-4" />
              <span>{t('dashboard.action.measure')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-[#4D443D] bg-[#2E2825] px-4 py-2.5 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-[#3A332E] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
            >
              <Box className="h-4 w-4 text-[#F59E0B]" />
              <span>{t('nav.studio')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Primary Quick Actions Grid */}
      <section aria-labelledby="quick-actions-heading" className="space-y-3">
        <h3 id="quick-actions-heading" className="font-display text-base font-bold text-[#231F1D]">
          {t('dashboard.quickActions')}
        </h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {quickActions.map((action) => (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              className="group flex min-h-[96px] flex-col justify-between rounded-2xl border border-[#E5DDD2] bg-white p-3.5 sm:p-4 text-left transition-colors hover:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    action.primary
                      ? 'bg-[#D97706] text-white'
                      : 'bg-[#F3ECE2] text-[#6B4423] group-hover:bg-[#FEF3C7] group-hover:text-[#B45309]'
                  }`}
                >
                  {action.icon}
                </span>
                <ArrowRight className="h-4 w-4 text-[#8A7D70] transition-transform group-hover:translate-x-0.5 group-hover:text-[#B45309]" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-[#231F1D]">{action.title}</p>
                <p className="mt-0.5 text-xs text-[#5C524A] line-clamp-2">{action.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Intelligent Woodworking Tools Grid */}
      <section aria-labelledby="intelligent-tools-heading" className="space-y-3">
        <h3 id="intelligent-tools-heading" className="font-display text-base font-bold text-[#231F1D]">
          {t('dashboard.intelligentTools')}
        </h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {intelligentTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={tool.onClick}
              className="group flex min-h-[92px] flex-col justify-between rounded-2xl border border-[#E5DDD2] bg-white p-3.5 sm:p-4 text-left transition-colors hover:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFE8DE] text-[#4A2E17] transition-colors group-hover:bg-[#FEF3C7] group-hover:text-[#B45309]">
                  {tool.icon}
                </span>
                <ArrowRight className="h-4 w-4 text-[#8A7D70] transition-transform group-hover:translate-x-0.5 group-hover:text-[#B45309]" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-[#231F1D]">{tool.title}</p>
                <p className="mt-0.5 text-xs text-[#5C524A] line-clamp-2">{tool.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* AI-Powered Innovation Studio (Features 21-25) */}
      <section aria-labelledby="ai-innovation-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 id="ai-innovation-heading" className="font-display text-base font-bold text-[#231F1D]">
            {t('dashboard.aiInnovation')}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
          >
            {t('dashboard.viewAll')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            {
              id: 'scanner' as const,
              title: t('dashboard.action.scanner'),
              desc: t('dashboard.action.scannerDesc'),
              icon: <Camera className="h-5 w-5" />,
            },
            {
              id: 'sinhala_voice' as const,
              title: t('dashboard.action.sinhalaVoice'),
              desc: t('dashboard.action.sinhalaVoiceDesc'),
              icon: <Mic className="h-5 w-5" />,
            },
            {
              id: 'design_assistant' as const,
              title: t('dashboard.action.designAi'),
              desc: t('dashboard.action.designAiDesc'),
              icon: <Wand2 className="h-5 w-5" />,
            },
            {
              id: 'ar_placement' as const,
              title: t('dashboard.action.arPlacement'),
              desc: t('dashboard.action.arPlacementDesc'),
              icon: <Box className="h-5 w-5" />,
            },
            {
              id: 'workshop_consultant' as const,
              title: t('dashboard.action.consultant'),
              desc: t('dashboard.action.consultantDesc'),
              icon: <Bot className="h-5 w-5" />,
            },
          ].map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onOpenAssistant(mod.id)}
              className="group flex min-h-[96px] flex-col justify-between rounded-2xl border border-[#E5DDD2] bg-white p-3.5 text-left transition-colors hover:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF3C7]/70 text-[#B45309] transition-colors group-hover:bg-[#D97706] group-hover:text-white">
                  {mod.icon}
                </span>
                <ArrowRight className="h-4 w-4 text-[#8A7D70] transition-transform group-hover:translate-x-0.5 group-hover:text-[#B45309]" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-[#231F1D]">{mod.title}</p>
                <p className="mt-0.5 text-xs text-[#5C524A] line-clamp-2">{mod.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Workshop Intelligence Modules */}
      <section aria-labelledby="workshop-intelligence-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3
            id="workshop-intelligence-heading"
            className="font-display text-base font-bold text-[#231F1D]"
          >
            {t('dashboard.workshopIntelligence')}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('intelligence')}
            className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
          >
            {t('dashboard.viewAll')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              id: 'offcuts' as const,
              title: t('dashboard.action.offcuts'),
              desc: t('dashboard.action.offcutsDesc'),
              icon: <Recycle className="h-5 w-5" />,
            },
            {
              id: 'inventory' as const,
              title: t('dashboard.action.smartInventory'),
              desc: t('dashboard.action.smartInventoryDesc'),
              icon: <PackageSearch className="h-5 w-5" />,
            },
            {
              id: 'scheduling' as const,
              title: t('dashboard.action.scheduling'),
              desc: t('dashboard.action.schedulingDesc'),
              icon: <CalendarClock className="h-5 w-5" />,
            },
            {
              id: 'qc' as const,
              title: t('dashboard.action.qc'),
              desc: t('dashboard.action.qcDesc'),
              icon: <ClipboardCheck className="h-5 w-5" />,
            },
          ].map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onOpenIntelligence(mod.id)}
              className="group flex min-h-[92px] flex-col justify-between rounded-2xl border border-[#E5DDD2] bg-white p-3.5 sm:p-4 text-left transition-colors hover:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3ECE2] text-[#4A2E17] transition-colors group-hover:bg-[#FEF3C7] group-hover:text-[#B45309]">
                  {mod.icon}
                </span>
                <ArrowRight className="h-4 w-4 text-[#8A7D70] transition-transform group-hover:translate-x-0.5 group-hover:text-[#B45309]" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-[#231F1D]">{mod.title}</p>
                <p className="mt-0.5 text-xs text-[#5C524A] line-clamp-2">{mod.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Business & Customer Management Modules */}
      <section aria-labelledby="business-management-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3
            id="business-management-heading"
            className="font-display text-base font-bold text-[#231F1D]"
          >
            {t('dashboard.businessManagement')}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('business')}
            className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
          >
            {t('dashboard.viewAll')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            {
              key: 'quotations',
              subTab: 'quotations' as const,
              title: t('dashboard.action.quotations'),
              desc: t('dashboard.action.quotationsDesc'),
              icon: <FileText className="h-5 w-5" />,
            },
            {
              key: 'invoices',
              subTab: 'invoices' as const,
              title: t('dashboard.action.invoices'),
              desc: t('dashboard.action.invoicesDesc'),
              icon: <Receipt className="h-5 w-5" />,
            },
            {
              key: 'portal',
              subTab: 'portal' as const,
              title: t('dashboard.action.portal'),
              desc: t('dashboard.action.portalDesc'),
              icon: <Globe className="h-5 w-5" />,
            },
            {
              key: 'payments',
              subTab: 'invoices' as const,
              title: t('dashboard.action.payments'),
              desc: t('dashboard.action.paymentsDesc'),
              icon: <CreditCard className="h-5 w-5" />,
            },
            {
              key: 'suppliers',
              subTab: 'suppliers' as const,
              title: t('dashboard.action.supplierCompare'),
              desc: t('dashboard.action.supplierCompareDesc'),
              icon: <Store className="h-5 w-5" />,
            },
            {
              key: 'analytics',
              subTab: 'analytics' as const,
              title: t('dashboard.action.profitAnalytics'),
              desc: t('dashboard.action.profitAnalyticsDesc'),
              icon: <TrendingUp className="h-5 w-5" />,
            },
            {
              key: 'whatsapp',
              subTab: 'whatsapp' as const,
              title: t('dashboard.action.whatsappShare'),
              desc: t('dashboard.action.whatsappShareDesc'),
              icon: <MessageCircle className="h-5 w-5" />,
            },
            {
              key: 'warranty',
              subTab: 'warranty' as const,
              title: t('dashboard.action.warranty'),
              desc: t('dashboard.action.warrantyDesc'),
              icon: <ShieldCheck className="h-5 w-5" />,
            },
          ].map((mod) => (
            <button
              key={mod.key}
              type="button"
              onClick={() => onOpenBusiness(mod.subTab)}
              className="group flex min-h-[92px] flex-col justify-between rounded-2xl border border-[#E5DDD2] bg-white p-3.5 sm:p-4 text-left transition-colors hover:border-[#D97706] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3ECE2] text-[#4A2E17] transition-colors group-hover:bg-[#FEF3C7] group-hover:text-[#B45309]">
                  {mod.icon}
                </span>
                <ArrowRight className="h-4 w-4 text-[#8A7D70] transition-transform group-hover:translate-x-0.5 group-hover:text-[#B45309]" />
              </div>
              <div className="mt-3">
                <p className="font-display text-sm font-bold text-[#231F1D]">{mod.title}</p>
                <p className="mt-0.5 text-xs text-[#5C524A] line-clamp-2">{mod.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Quick Workshop Summary Strip (interactive drill-downs) */}
      <section aria-labelledby="workshop-summary-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 id="workshop-summary-heading" className="font-display text-base font-bold text-[#231F1D]">
            {t('dashboard.workshopSummary')}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('workshop')}
            className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
          >
            {t('dashboard.viewAll')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
          >
            <p className="text-xs font-medium text-[#5C524A]">{t('dashboard.summary.activeBuilds')}</p>
            <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#231F1D]">
              {activeProjects.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('measure')}
            className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
          >
            <p className="text-xs font-medium text-[#5C524A]">{t('dashboard.summary.savedCalcs')}</p>
            <p className="font-mono-num mt-1.5 text-2xl font-bold text-[#231F1D]">
              {totalSavedCalculations}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('workshop')}
            className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
          >
            <p className="text-xs font-medium text-[#5C524A]">{t('dashboard.summary.lowStock')}</p>
            <p
              className={`font-mono-num mt-1.5 text-2xl font-bold ${
                lowStockCount > 0 ? 'text-[#B45309]' : 'text-[#231F1D]'
              }`}
            >
              {lowStockCount}
            </p>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('workshop')}
            className="rounded-2xl border border-[#E5DDD2] bg-white p-4 text-left transition-colors hover:border-[#D97706]"
          >
            <p className="text-xs font-medium text-[#5C524A]">{t('dashboard.summary.monthlyExpenses')}</p>
            <p className="font-mono-num mt-1.5 text-lg font-bold text-[#231F1D] sm:text-xl">
              {formatCurrencyLkr(totalExpensesLkr)}
            </p>
          </button>
        </div>
      </section>

      {/* Two-Column Activity: Recent Calculations & Active Projects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Calculations (interactive click-to-resume) */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5">
          <div className="flex items-center justify-between border-b border-[#EFE8DE] pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                {t('dashboard.recentCalculations')}
              </h3>
              {recentCalcs.length > 0 && (
                <p className="text-[11px] text-[#5C524A]">{t('dashboard.tapToLoad')}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('measure')}
              className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
            >
              {t('dashboard.viewAll')}
            </button>
          </div>

          {recentCalcs.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#5C524A]">{t('dashboard.emptyMeasurements')}</p>
              <button
                type="button"
                onClick={() => onNavigate('measure')}
                className="mt-3 min-h-[40px] rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309]"
              >
                {t('dashboard.action.measure')}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE8DE]">
              {recentCalcs.map((item) => {
                if (item.kind === 'measurement') {
                  const m = item.record;
                  return (
                    <li key={`meas-${m.id}`}>
                      <button
                        type="button"
                        onClick={() => onOpenMeasurement(m)}
                        className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-[#FAF7F2] rounded-lg px-2 -mx-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#231F1D] truncate">{m.label}</p>
                          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
                            {m.mode === 'converter'
                              ? `${formatMeasure(m.lengthInput ?? 0, 4)} ${m.inputUnit} · ${t('measure.historyConverter')}`
                              : `${m.lengthInput !== null ? formatMeasure(m.lengthInput, 3) : '—'}${
                                  m.widthInput !== null ? ` × ${formatMeasure(m.widthInput, 3)}` : ''
                                }${
                                  m.heightInput !== null ? ` × ${formatMeasure(m.heightInput, 3)}` : ''
                                } ${m.inputUnit}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 text-right shrink-0">
                          {m.areaSqMm !== null && (
                            <p className="font-mono-num text-xs font-semibold text-[#4A2E17]">
                              {formatMeasure(m.areaSqMm / SQ_MM_PER_SQ_M, 3)} m² ·{' '}
                              {formatMeasure(m.areaSqMm / SQ_MM_PER_SQ_FT, 2)} ft²
                            </p>
                          )}
                          <ArrowRight className="h-3.5 w-3.5 text-[#8A7D70]" />
                        </div>
                      </button>
                    </li>
                  );
                }

                const est = item.record;
                return (
                  <li key={`mat-${est.id}`}>
                    <button
                      type="button"
                      onClick={() => onOpenMaterialEstimate(est)}
                      className="flex min-h-[56px] w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-[#FAF7F2] rounded-lg px-2 -mx-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#231F1D] truncate">
                          {est.label || est.presetName}
                        </p>
                        <p className="font-mono-num mt-0.5 text-xs text-[#5C524A] truncate">
                          {est.presetName} · {est.quantity} pcs ({est.wastagePercent}%)
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-right shrink-0">
                        <p className="font-mono-num text-xs font-semibold text-[#4A2E17]">
                          {est.estimatedUnits}{' '}
                          {est.mode === 'sheet' ? t('cutlist.sheetsWord') : t('cutlist.lengthsWord')}
                        </p>
                        <ArrowRight className="h-3.5 w-3.5 text-[#8A7D70]" />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Active Projects & Cut Lists */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#EFE8DE] pb-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                {t('dashboard.activeProjects')}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('projects')}
                className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
              >
                {t('dashboard.viewAll')}
              </button>
            </div>

            {activeProjects.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-sm text-[#5C524A]">{t('dashboard.emptyProjects')}</p>
                <button
                  type="button"
                  onClick={onStartNewProject}
                  className="mt-3 min-h-[40px] rounded-xl bg-[#231F1D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A332E]"
                >
                  {t('projects.new')}
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-[#EFE8DE]">
                {activeProjects.slice(0, 3).map((project) => {
                  const customerName = project.customerId
                    ? customerMap.get(project.customerId)
                    : undefined;
                  return (
                    <li key={project.id}>
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id)}
                        className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[#FAF7F2] rounded-lg px-2 -mx-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#231F1D] truncate">
                            {project.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5C524A] truncate">
                            {t(`projects.furniture.${project.furnitureType}`)}
                            {customerName ? ` · ${customerName}` : ''}
                            {` · ${t(`projects.status.${project.status}`)}`}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#8A7D70]" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="border-t border-[#EFE8DE] pt-4">
            <div className="flex items-center justify-between pb-2">
              <h3 className="font-display text-sm font-bold text-[#231F1D]">
                {t('dashboard.recentCutLists')} ({cutLists.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('cutlist')}
                className="text-xs font-semibold text-[#B45309] hover:underline whitespace-nowrap"
              >
                {t('dashboard.viewAll')}
              </button>
            </div>
            {cutLists.length === 0 ? (
              <p className="text-xs text-[#5C524A] py-2">{t('dashboard.emptyCutLists')}</p>
            ) : (
              <ul className="divide-y divide-[#EFE8DE]">
                {cutLists.slice(0, 2).map((list) => (
                  <li key={list.id}>
                    <button
                      type="button"
                      onClick={() => onOpenCutList(list.id)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:bg-[#FAF7F2] rounded-lg px-2 -mx-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#231F1D] truncate">
                          {list.title}
                        </p>
                        <p className="font-mono-num text-xs text-[#5C524A]">
                          {list.parts.reduce((sum, p) => sum + p.quantity, 0)} pcs ·{' '}
                          {list.wastagePercent}% wastage
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#8A7D70]" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
