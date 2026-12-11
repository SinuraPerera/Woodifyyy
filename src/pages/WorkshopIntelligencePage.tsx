import React, { useMemo, useState } from 'react';
import type {
  Customer,
  CutList,
  ExpenseRecord,
  InventoryItem,
  JobScheduleItem,
  LengthUnit,
  MaterialPreset,
  Project,
  PurchaseOrderRecord,
  QualityInspection,
  SavedOffcut,
  SupplierRecord,
} from '../types/karumate';
import {
  analyzeInventoryStock,
  analyzeWorkshopSchedule,
  summarizeQualityInspection,
} from '../calculations/workshopIntelligence';
import { useI18n } from '../i18n/I18nContext';
import { OffcutManagementPanel } from '../components/intelligence/OffcutManagementPanel';
import { SmartInventoryPanel } from '../components/intelligence/SmartInventoryPanel';
import { JobSchedulingPanel } from '../components/intelligence/JobSchedulingPanel';
import { QualityControlPanel } from '../components/intelligence/QualityControlPanel';

export type IntelligenceSubTab = 'offcuts' | 'inventory' | 'scheduling' | 'qc';

interface WorkshopIntelligencePageProps {
  defaultUnit: LengthUnit;
  presets: MaterialPreset[];
  cutLists: CutList[];
  projects: Project[];
  customers: Customer[];
  savedOffcuts: SavedOffcut[];
  inventory: InventoryItem[];
  suppliers: SupplierRecord[];
  purchases: PurchaseOrderRecord[];
  jobSchedules: JobScheduleItem[];
  qualityInspections: QualityInspection[];
  initialSubTab?: IntelligenceSubTab | null;
  onClearInitialSubTab?: () => void;
  onSaveOffcut: (offcut: SavedOffcut) => Promise<void>;
  onDeleteOffcut: (id: string) => Promise<void>;
  onOpenInOptimizer: (cutList: CutList) => void;
  onSaveInventoryItem: (item: InventoryItem) => Promise<void>;
  onAdjustInventoryQty: (id: string, delta: number) => Promise<void>;
  onDeleteInventoryItem: (id: string) => Promise<void>;
  onSaveSupplier: (supplier: SupplierRecord) => Promise<void>;
  onDeleteSupplier: (id: string) => Promise<void>;
  onSavePurchaseOrder: (order: PurchaseOrderRecord) => Promise<void>;
  onDeletePurchaseOrder: (id: string) => Promise<void>;
  onSaveExpense: (expense: ExpenseRecord) => Promise<void>;
  onSaveJobSchedule: (job: JobScheduleItem) => Promise<void>;
  onDeleteJobSchedule: (id: string) => Promise<void>;
  onSaveQualityInspection: (inspection: QualityInspection) => Promise<void>;
  onDeleteQualityInspection: (id: string) => Promise<void>;
}

export const WorkshopIntelligencePage: React.FC<WorkshopIntelligencePageProps> = ({
  defaultUnit,
  presets,
  cutLists,
  projects,
  customers,
  savedOffcuts,
  inventory,
  suppliers,
  purchases,
  jobSchedules,
  qualityInspections,
  initialSubTab,
  onClearInitialSubTab,
  onSaveOffcut,
  onDeleteOffcut,
  onOpenInOptimizer,
  onSaveInventoryItem,
  onAdjustInventoryQty,
  onDeleteInventoryItem,
  onSaveSupplier,
  onDeleteSupplier,
  onSavePurchaseOrder,
  onDeletePurchaseOrder,
  onSaveExpense,
  onSaveJobSchedule,
  onDeleteJobSchedule,
  onSaveQualityInspection,
  onDeleteQualityInspection,
}) => {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<IntelligenceSubTab>(initialSubTab ?? 'offcuts');
  const [qcDraftJob, setQcDraftJob] = useState<JobScheduleItem | null>(null);

  React.useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onClearInitialSubTab?.();
    }
  }, [initialSubTab, onClearInitialSubTab]);

  const availableOffcutsCount = useMemo(
    () => savedOffcuts.filter((o) => (o.status ?? 'available') === 'available').length,
    [savedOffcuts]
  );

  const inventorySummary = useMemo(() => analyzeInventoryStock(inventory), [inventory]);

  const scheduleSummary = useMemo(
    () => analyzeWorkshopSchedule(jobSchedules, new Date().toISOString().slice(0, 10)),
    [jobSchedules]
  );

  const qcPassedCount = useMemo(
    () =>
      qualityInspections.filter(
        (qc) => summarizeQualityInspection(qc.items).recommendedStatus === 'passed'
      ).length,
    [qualityInspections]
  );

  const handleStartQcFromJob = (job: JobScheduleItem) => {
    setQcDraftJob(job);
    setSubTab('qc');
  };

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('intel.title')}</h2>
        <p className="mt-1 text-sm text-[#5C524A]">{t('intel.subtitle')}</p>
      </div>

      {/* Operational KPI Strip (clickable switches across the 4 modules) */}
      <section className="no-print grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setSubTab('offcuts')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            subTab === 'offcuts'
              ? 'border-[#D97706] bg-white'
              : 'border-[#E5DDD2] bg-white hover:border-[#D0C3B4]'
          }`}
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('intel.kpi.offcuts')}</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {availableOffcutsCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C524A]">Ready leftover pieces</p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('inventory')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            subTab === 'inventory'
              ? 'border-[#D97706] bg-white'
              : 'border-[#E5DDD2] bg-white hover:border-[#D0C3B4]'
          }`}
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('intel.kpi.inventoryAlerts')}</p>
          <p
            className={`font-mono-num mt-1 text-2xl font-bold ${
              inventorySummary.alertCount > 0 ? 'text-[#B45309]' : 'text-[#231F1D]'
            }`}
          >
            {inventorySummary.alertCount}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C524A]">
            {purchases.filter((p) => p.status === 'ordered').length} open PO(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('scheduling')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            subTab === 'scheduling'
              ? 'border-[#D97706] bg-white'
              : 'border-[#E5DDD2] bg-white hover:border-[#D0C3B4]'
          }`}
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('intel.kpi.activeJobs')}</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {scheduleSummary.activeCount}
          </p>
          <p
            className={`mt-0.5 text-[11px] ${
              scheduleSummary.overdueCount > 0 ? 'font-semibold text-red-700' : 'text-[#5C524A]'
            }`}
          >
            {scheduleSummary.overdueCount} overdue · {scheduleSummary.totalRemainingHours}h left
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('qc')}
          className={`rounded-2xl border p-4 text-left transition-colors ${
            subTab === 'qc'
              ? 'border-[#D97706] bg-white'
              : 'border-[#E5DDD2] bg-white hover:border-[#D0C3B4]'
          }`}
        >
          <p className="text-xs font-medium text-[#5C524A]">{t('intel.kpi.qcChecks')}</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {qcPassedCount}/{qualityInspections.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C524A]">Inspections passed</p>
        </button>
      </section>

      {/* Primary Segmented Module Switcher */}
      <div
        role="tablist"
        aria-label="Workshop intelligence modules"
        className="no-print flex flex-wrap gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1 w-fit max-w-full"
      >
        {(
          [
            { id: 'offcuts', label: t('intel.tab.offcuts') },
            { id: 'inventory', label: t('intel.tab.inventory') },
            { id: 'scheduling', label: t('intel.tab.scheduling') },
            { id: 'qc', label: t('intel.tab.qc') },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-[#231F1D] text-white'
                : 'text-[#4A2E17] hover:text-[#231F1D]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === 'offcuts' && (
        <OffcutManagementPanel
          defaultUnit={defaultUnit}
          presets={presets}
          cutLists={cutLists}
          savedOffcuts={savedOffcuts}
          onSaveOffcut={onSaveOffcut}
          onDeleteOffcut={onDeleteOffcut}
          onOpenInOptimizer={onOpenInOptimizer}
        />
      )}

      {subTab === 'inventory' && (
        <SmartInventoryPanel
          inventory={inventory}
          suppliers={suppliers}
          purchases={purchases}
          onSaveInventoryItem={onSaveInventoryItem}
          onAdjustInventoryQty={onAdjustInventoryQty}
          onDeleteInventoryItem={onDeleteInventoryItem}
          onSaveSupplier={onSaveSupplier}
          onDeleteSupplier={onDeleteSupplier}
          onSavePurchaseOrder={onSavePurchaseOrder}
          onDeletePurchaseOrder={onDeletePurchaseOrder}
          onSaveExpense={onSaveExpense}
        />
      )}

      {subTab === 'scheduling' && (
        <JobSchedulingPanel
          jobs={jobSchedules}
          projects={projects}
          customers={customers}
          onSaveJob={onSaveJobSchedule}
          onDeleteJob={onDeleteJobSchedule}
          onStartQcForJob={handleStartQcFromJob}
        />
      )}

      {subTab === 'qc' && (
        <QualityControlPanel
          inspections={qualityInspections}
          projects={projects}
          draftJob={qcDraftJob}
          onClearDraftJob={() => setQcDraftJob(null)}
          onSaveInspection={onSaveQualityInspection}
          onDeleteInspection={onDeleteQualityInspection}
        />
      )}
    </div>
  );
};
