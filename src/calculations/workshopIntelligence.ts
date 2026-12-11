import type {
  CutList,
  InventoryItem,
  JobScheduleItem,
  MaterialCategory,
  ProductionStage,
  PurchaseOrderRecord,
  QcCategory,
  QcChecklistItem,
  QcInspectionStatus,
  SavedOffcut,
} from '../types/karumate';
import { cleanFloat, toMm } from './units';

/* -------------------------------------------------------------------------- */
/* 09. Offcut Management — Reusable Board Matching                            */
/* -------------------------------------------------------------------------- */

export interface OffcutMatchQuery {
  requiredLengthMm: number;
  requiredWidthMm: number;
  requiredThicknessMm?: number | null;
  materialCategory?: MaterialCategory | 'all';
  allowRotation?: boolean;
  kerfMm?: number;
  includeReserved?: boolean;
}

export interface OffcutMatchResult {
  offcut: SavedOffcut;
  rotated: boolean;
  offcutAreaSqM: number;
  requiredAreaSqM: number;
  utilizationPercent: number;
  leftoverAreaSqM: number;
}

export function findMatchingOffcuts(
  offcuts: SavedOffcut[],
  query: OffcutMatchQuery
): OffcutMatchResult[] {
  const kerf = Math.max(0, query.kerfMm ?? 0);
  const reqL = query.requiredLengthMm + kerf;
  const reqW = query.requiredWidthMm + kerf;
  if (!Number.isFinite(query.requiredLengthMm) || !Number.isFinite(query.requiredWidthMm)) {
    return [];
  }
  if (query.requiredLengthMm <= 0 || query.requiredWidthMm <= 0) {
    return [];
  }

  const reqAreaSqM = (query.requiredLengthMm * query.requiredWidthMm) / 1_000_000;
  const allowRotation = query.allowRotation ?? true;

  const matches: OffcutMatchResult[] = [];

  for (const offcut of offcuts) {
    const status = offcut.status ?? 'available';
    if (status === 'used') continue;
    if (!query.includeReserved && status === 'reserved') continue;

    if (
      query.materialCategory &&
      query.materialCategory !== 'all' &&
      offcut.materialCategory &&
      offcut.materialCategory !== query.materialCategory
    ) {
      continue;
    }

    if (
      query.requiredThicknessMm !== null &&
      query.requiredThicknessMm !== undefined &&
      query.requiredThicknessMm > 0 &&
      Math.abs(offcut.thicknessMm - query.requiredThicknessMm) > 1.5
    ) {
      continue;
    }

    const fitsNormal = offcut.lengthMm + 1e-6 >= reqL && offcut.widthMm + 1e-6 >= reqW;
    const canRotate = allowRotation && offcut.grainDirection === 'none';
    const fitsRotated =
      canRotate && offcut.lengthMm + 1e-6 >= reqW && offcut.widthMm + 1e-6 >= reqL;

    if (!fitsNormal && !fitsRotated) continue;

    const rotated = !fitsNormal && fitsRotated;
    const offcutAreaSqM = (offcut.lengthMm * offcut.widthMm) / 1_000_000;
    const utilizationPercent =
      offcutAreaSqM > 0 ? Math.min(100, cleanFloat((reqAreaSqM / offcutAreaSqM) * 100, 1)) : 0;

    matches.push({
      offcut,
      rotated,
      offcutAreaSqM: cleanFloat(offcutAreaSqM, 3),
      requiredAreaSqM: cleanFloat(reqAreaSqM, 3),
      utilizationPercent,
      leftoverAreaSqM: cleanFloat(Math.max(0, offcutAreaSqM - reqAreaSqM), 3),
    });
  }

  // Best-fit first: highest utilization (smallest usable remnant that fits)
  return matches.sort((a, b) => b.utilizationPercent - a.utilizationPercent);
}

export interface CutListOffcutCandidate {
  partId: string;
  partName: string;
  requiredLengthMm: number;
  requiredWidthMm: number;
  requiredThicknessMm: number;
  quantity: number;
  bestMatch: OffcutMatchResult | null;
  matchCount: number;
}

export function matchCutListPartsAgainstOffcuts(
  cutList: CutList,
  offcuts: SavedOffcut[],
  kerfMm = 3.2
): CutListOffcutCandidate[] {
  return cutList.parts.map((part) => {
    const reqL = cleanFloat(toMm(part.length, part.unit), 1);
    const reqW = cleanFloat(toMm(part.width, part.unit), 1);
    const reqT = cleanFloat(toMm(part.thickness, part.unit), 1);
    const allowRotation = (part.grainLock ?? 'none') === 'none';

    const matches = findMatchingOffcuts(offcuts, {
      requiredLengthMm: reqL,
      requiredWidthMm: reqW,
      requiredThicknessMm: reqT,
      allowRotation,
      kerfMm,
      includeReserved: false,
    });

    return {
      partId: part.id,
      partName: part.name,
      requiredLengthMm: reqL,
      requiredWidthMm: reqW,
      requiredThicknessMm: reqT,
      quantity: part.quantity,
      bestMatch: matches[0] ?? null,
      matchCount: matches.length,
    };
  });
}

/* -------------------------------------------------------------------------- */
/* 10. Smart Inventory — Stock Health, Alerts, Valuation & Purchase Receipts  */
/* -------------------------------------------------------------------------- */

export type StockHealthStatus = 'healthy' | 'low' | 'out';

export interface AnalyzedInventoryRow {
  item: InventoryItem;
  status: StockHealthStatus;
  suggestedReorderQty: number;
  stockValueLkr: number | null;
}

export interface InventoryAnalysisSummary {
  rows: AnalyzedInventoryRow[];
  totalItems: number;
  lowStockCount: number;
  outOfStockCount: number;
  alertCount: number;
  totalValuationLkr: number;
  pricedItemsCount: number;
}

export function getStockHealthStatus(item: Pick<InventoryItem, 'quantity' | 'minThreshold'>): StockHealthStatus {
  if (item.quantity <= 0) return 'out';
  if (item.quantity <= item.minThreshold) return 'low';
  return 'healthy';
}

export function analyzeInventoryStock(inventory: InventoryItem[]): InventoryAnalysisSummary {
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalValuationLkr = 0;
  let pricedItemsCount = 0;

  const rows: AnalyzedInventoryRow[] = inventory.map((item) => {
    const status = getStockHealthStatus(item);
    if (status === 'out') outOfStockCount += 1;
    else if (status === 'low') lowStockCount += 1;

    const targetLevel = Math.max(item.minThreshold * 2, item.minThreshold + 2);
    const suggestedReorderQty =
      status === 'healthy' ? 0 : Math.max(1, Math.ceil(targetLevel - item.quantity));

    const stockValueLkr =
      item.unitCostLkr !== null && Number.isFinite(item.unitCostLkr)
        ? cleanFloat(item.quantity * item.unitCostLkr, 2)
        : null;

    if (stockValueLkr !== null) {
      totalValuationLkr += stockValueLkr;
      pricedItemsCount += 1;
    }

    return {
      item,
      status,
      suggestedReorderQty,
      stockValueLkr,
    };
  });

  // Order alerts first (out -> low -> healthy)
  const rank: Record<StockHealthStatus, number> = { out: 0, low: 1, healthy: 2 };
  rows.sort((a, b) => rank[a.status] - rank[b.status] || a.item.name.localeCompare(b.item.name));

  return {
    rows,
    totalItems: inventory.length,
    lowStockCount,
    outOfStockCount,
    alertCount: lowStockCount + outOfStockCount,
    totalValuationLkr: cleanFloat(totalValuationLkr, 2),
    pricedItemsCount,
  };
}

export function applyReceivedPurchaseToInventory(
  order: PurchaseOrderRecord,
  inventory: InventoryItem[],
  receivedDateIso: string
): {
  updatedOrder: PurchaseOrderRecord;
  updatedInventoryItem: InventoryItem | null;
} {
  const updatedOrder: PurchaseOrderRecord = {
    ...order,
    status: 'received',
    receivedDate: receivedDateIso,
  };

  if (!order.inventoryItemId) {
    return { updatedOrder, updatedInventoryItem: null };
  }

  const target = inventory.find((i) => i.id === order.inventoryItemId);
  if (!target) {
    return { updatedOrder, updatedInventoryItem: null };
  }

  const updatedInventoryItem: InventoryItem = {
    ...target,
    quantity: cleanFloat(target.quantity + order.quantity, 2),
    unitCostLkr: order.unitCostLkr > 0 ? order.unitCostLkr : target.unitCostLkr,
    supplierId: order.supplierId ?? target.supplierId ?? null,
    lastRestockedAt: receivedDateIso,
    updatedAt: new Date().toISOString(),
  };

  return { updatedOrder, updatedInventoryItem };
}

/* -------------------------------------------------------------------------- */
/* 11. Job Scheduling — Deadlines, Production Stages & Workload               */
/* -------------------------------------------------------------------------- */

export const PRODUCTION_STAGE_ORDER: ProductionStage[] = [
  'design',
  'cutting',
  'joinery',
  'assembly',
  'finishing',
  'qc_ready',
  'delivered',
];

export type DeadlineUrgency = 'overdue' | 'due_soon' | 'on_track' | 'delivered';

export interface AnalyzedJobSchedule {
  job: JobScheduleItem;
  urgency: DeadlineUrgency;
  daysUntilDue: number;
  stageProgressPercent: number;
  remainingHours: number;
}

export interface AssigneeWorkloadSummary {
  assignee: string;
  activeJobCount: number;
  overdueCount: number;
  estimatedHoursTotal: number;
  remainingHoursTotal: number;
}

export interface WorkshopScheduleSummary {
  jobs: AnalyzedJobSchedule[];
  activeCount: number;
  overdueCount: number;
  dueSoonCount: number;
  deliveredCount: number;
  totalRemainingHours: number;
  workloadByAssignee: AssigneeWorkloadSummary[];
}

function parseIsoDayUtc(dateStr: string): number {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return NaN;
  return Date.UTC(y, m - 1, d);
}

export function diffDaysIso(fromDateIso: string, toDateIso: string): number {
  const fromMs = parseIsoDayUtc(fromDateIso);
  const toMs = parseIsoDayUtc(toDateIso);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0;
  return Math.round((toMs - fromMs) / (1000 * 60 * 60 * 24));
}

export function analyzeWorkshopSchedule(
  jobs: JobScheduleItem[],
  referenceDateIso: string
): WorkshopScheduleSummary {
  let activeCount = 0;
  let overdueCount = 0;
  let dueSoonCount = 0;
  let deliveredCount = 0;
  let totalRemainingHours = 0;

  const workloadMap = new Map<string, AssigneeWorkloadSummary>();

  const analyzed: AnalyzedJobSchedule[] = jobs.map((job) => {
    const stageIdx = PRODUCTION_STAGE_ORDER.indexOf(job.stage);
    const stageProgressPercent =
      stageIdx >= 0
        ? Math.round((stageIdx / (PRODUCTION_STAGE_ORDER.length - 1)) * 100)
        : 0;
    const daysUntilDue = diffDaysIso(referenceDateIso, job.dueDate);
    const remainingHours = Math.max(0, cleanFloat(job.estimatedHours - job.loggedHours, 1));

    let urgency: DeadlineUrgency;
    if (job.stage === 'delivered') {
      urgency = 'delivered';
      deliveredCount += 1;
    } else {
      activeCount += 1;
      totalRemainingHours += remainingHours;
      if (daysUntilDue < 0) {
        urgency = 'overdue';
        overdueCount += 1;
      } else if (daysUntilDue <= 3) {
        urgency = 'due_soon';
        dueSoonCount += 1;
      } else {
        urgency = 'on_track';
      }

      const assigneeKey = job.assignedTo.trim() || 'Unassigned';
      const existing = workloadMap.get(assigneeKey) ?? {
        assignee: assigneeKey,
        activeJobCount: 0,
        overdueCount: 0,
        estimatedHoursTotal: 0,
        remainingHoursTotal: 0,
      };
      existing.activeJobCount += 1;
      if (urgency === 'overdue') existing.overdueCount += 1;
      existing.estimatedHoursTotal = cleanFloat(
        existing.estimatedHoursTotal + job.estimatedHours,
        1
      );
      existing.remainingHoursTotal = cleanFloat(
        existing.remainingHoursTotal + remainingHours,
        1
      );
      workloadMap.set(assigneeKey, existing);
    }

    return {
      job,
      urgency,
      daysUntilDue,
      stageProgressPercent,
      remainingHours,
    };
  });

  // Sort active urgent/earliest deadlines first, delivered at end
  const urgencyRank: Record<DeadlineUrgency, number> = {
    overdue: 0,
    due_soon: 1,
    on_track: 2,
    delivered: 3,
  };
  analyzed.sort(
    (a, b) =>
      urgencyRank[a.urgency] - urgencyRank[b.urgency] ||
      a.daysUntilDue - b.daysUntilDue ||
      a.job.title.localeCompare(b.job.title)
  );

  const workloadByAssignee = Array.from(workloadMap.values()).sort(
    (a, b) => b.remainingHoursTotal - a.remainingHoursTotal
  );

  return {
    jobs: analyzed,
    activeCount,
    overdueCount,
    dueSoonCount,
    deliveredCount,
    totalRemainingHours: cleanFloat(totalRemainingHours, 1),
    workloadByAssignee,
  };
}

/* -------------------------------------------------------------------------- */
/* 12. Quality Control — Multi-Stage Checklists & Sign-Off Summary            */
/* -------------------------------------------------------------------------- */

export const QC_CATEGORIES: QcCategory[] = [
  'measurements',
  'assembly',
  'finishing',
  'installation',
];

export function createDefaultQcChecklistItems(): QcChecklistItem[] {
  return [
    // Measurements
    {
      id: 'qc-meas-1',
      category: 'measurements',
      label: 'Overall width, height, and depth match drawing tolerances',
      toleranceHint: '± 1.0 mm',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-meas-2',
      category: 'measurements',
      label: 'Diagonal squareness verified corner-to-corner on carcass',
      toleranceHint: '≤ 2.0 mm difference',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-meas-3',
      category: 'measurements',
      label: 'Hinge cup, shelf pin, and runner drill centers verified',
      toleranceHint: '± 0.5 mm',
      status: 'pending',
      measuredNote: '',
    },
    // Assembly
    {
      id: 'qc-asm-1',
      category: 'assembly',
      label: 'Joinery seams and carcass corners tight without gaps',
      toleranceHint: 'Flush fit',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-asm-2',
      category: 'assembly',
      label: 'Doors hang plumb with uniform reveal gaps',
      toleranceHint: '2–3 mm consistent gap',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-asm-3',
      category: 'assembly',
      label: 'Drawers slide smoothly and soft-close catches engage cleanly',
      toleranceHint: 'Full extension, no bind',
      status: 'pending',
      measuredNote: '',
    },
    // Finishing
    {
      id: 'qc-fin-1',
      category: 'finishing',
      label: 'All timber & veneer faces sanded smooth (120→240 grit)',
      toleranceHint: 'Zero cross-grain marks',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-fin-2',
      category: 'finishing',
      label: 'Edge banding trimmed flush with no glue residue',
      toleranceHint: 'Smooth chamfered edge',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-fin-3',
      category: 'finishing',
      label: 'Stain, oil, or lacquer coat uniform with hardware wiped clean',
      toleranceHint: 'Even sheen, no runs',
      status: 'pending',
      measuredNote: '',
    },
    // Installation
    {
      id: 'qc-inst-1',
      category: 'installation',
      label: 'Unit leveled & plumbed on site floor with shims if required',
      toleranceHint: 'Spirit level true',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-inst-2',
      category: 'installation',
      label: 'Wall anchors / anti-tip brackets secured to masonry or studs',
      toleranceHint: 'Firm structural hold',
      status: 'pending',
      measuredNote: '',
    },
    {
      id: 'qc-inst-3',
      category: 'installation',
      label: 'Final hinge adjustment & customer site walkthrough completed',
      toleranceHint: 'Work area clean',
      status: 'pending',
      measuredNote: '',
    },
  ];
}

export interface QcCategoryBreakdown {
  category: QcCategory;
  total: number;
  passCount: number;
  failCount: number;
  pendingCount: number;
  naCount: number;
}

export interface QcInspectionSummary {
  totalApplicable: number;
  passCount: number;
  failCount: number;
  pendingCount: number;
  naCount: number;
  completionPercent: number;
  recommendedStatus: QcInspectionStatus;
  byCategory: QcCategoryBreakdown[];
}

export function summarizeQualityInspection(items: QcChecklistItem[]): QcInspectionSummary {
  let passCount = 0;
  let failCount = 0;
  let pendingCount = 0;
  let naCount = 0;

  const byCategory: QcCategoryBreakdown[] = QC_CATEGORIES.map((category) => {
    const catItems = items.filter((item) => item.category === category);
    let cPass = 0;
    let cFail = 0;
    let cPending = 0;
    let cNa = 0;

    for (const item of catItems) {
      if (item.status === 'pass') cPass += 1;
      else if (item.status === 'fail') cFail += 1;
      else if (item.status === 'na') cNa += 1;
      else cPending += 1;
    }

    passCount += cPass;
    failCount += cFail;
    pendingCount += cPending;
    naCount += cNa;

    return {
      category,
      total: catItems.length,
      passCount: cPass,
      failCount: cFail,
      pendingCount: cPending,
      naCount: cNa,
    };
  });

  const totalApplicable = passCount + failCount + pendingCount;
  const decided = passCount + failCount;
  const completionPercent =
    totalApplicable > 0 ? Math.round((decided / totalApplicable) * 100) : 100;

  let recommendedStatus: QcInspectionStatus = 'in_progress';
  if (failCount > 0) {
    recommendedStatus = 'rework_needed';
  } else if (totalApplicable > 0 && pendingCount === 0 && passCount === totalApplicable) {
    recommendedStatus = 'passed';
  }

  return {
    totalApplicable,
    passCount,
    failCount,
    pendingCount,
    naCount,
    completionPercent,
    recommendedStatus,
    byCategory,
  };
}
