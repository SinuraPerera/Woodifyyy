import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeInventoryStock,
  analyzeWorkshopSchedule,
  applyReceivedPurchaseToInventory,
  createDefaultQcChecklistItems,
  findMatchingOffcuts,
  matchCutListPartsAgainstOffcuts,
  summarizeQualityInspection,
} from './workshopIntelligence';
import type {
  CutList,
  InventoryItem,
  JobScheduleItem,
  PurchaseOrderRecord,
  SavedOffcut,
} from '../types/karumate';

const NOW = '2026-12-09T08:00:00.000Z';

test('findMatchingOffcuts respects rotation, grain lock, thickness, kerf, and best-fit sorting', () => {
  const offcuts: SavedOffcut[] = [
    {
      id: 'off-large',
      label: 'Large Ply Remnant',
      materialPresetId: 'preset-ply-18-8x4',
      materialCategory: 'plywood',
      lengthMm: 1400,
      widthMm: 600,
      thicknessMm: 18,
      grainDirection: 'none',
      status: 'available',
      notes: '',
      createdAt: NOW,
    },
    {
      id: 'off-tight-rotatable',
      label: 'Rotated Best Fit',
      materialPresetId: 'preset-ply-18-8x4',
      materialCategory: 'plywood',
      lengthMm: 950,
      widthMm: 420,
      thicknessMm: 18,
      grainDirection: 'none',
      status: 'available',
      notes: '',
      createdAt: NOW,
    },
    {
      id: 'off-grain-locked',
      label: 'Grain Locked Vertical',
      materialPresetId: 'preset-ply-18-8x4',
      materialCategory: 'plywood',
      lengthMm: 950,
      widthMm: 420,
      thicknessMm: 18,
      grainDirection: 'length',
      status: 'available',
      notes: '',
      createdAt: NOW,
    },
    {
      id: 'off-used',
      label: 'Already Used',
      materialPresetId: 'preset-ply-18-8x4',
      materialCategory: 'plywood',
      lengthMm: 1000,
      widthMm: 500,
      thicknessMm: 18,
      grainDirection: 'none',
      status: 'used',
      notes: '',
      createdAt: NOW,
    },
  ];

  // Requiring 400 x 900 mm -> fits tight rotatable when rotated, fits large normal (1400x600 no because 900 > 600 unless rotated!),
  // and rejects grain-locked (since 400 <= 950 but 900 > 420) and rejects 'used'
  const matches = findMatchingOffcuts(offcuts, {
    requiredLengthMm: 400,
    requiredWidthMm: 900,
    requiredThicknessMm: 18,
    allowRotation: true,
    kerfMm: 3,
  });

  assert.equal(matches.length, 2);
  assert.equal(matches[0].offcut.id, 'off-tight-rotatable');
  assert.equal(matches[0].rotated, true);
  assert.equal(matches[1].offcut.id, 'off-large');
  assert.equal(matches[1].rotated, true);

  // If rotation is disallowed, neither rotated piece matches
  const noRot = findMatchingOffcuts(offcuts, {
    requiredLengthMm: 400,
    requiredWidthMm: 900,
    allowRotation: false,
    kerfMm: 3,
  });
  assert.equal(noRot.length, 0);
});

test('matchCutListPartsAgainstOffcuts finds matching remnant for compatible cut list part', () => {
  const cutList: CutList = {
    id: 'cl-1',
    projectId: null,
    title: 'Drawer Set',
    wastagePercent: 10,
    createdAt: NOW,
    updatedAt: NOW,
    parts: [
      {
        id: 'p1',
        name: 'Drawer Front',
        length: 600,
        width: 220,
        thickness: 18,
        unit: 'mm',
        quantity: 2,
        materialPresetId: 'preset-ply-18-8x4',
        grainLock: 'none',
      },
      {
        id: 'p2',
        name: 'Tall Side',
        length: 2100,
        width: 600,
        thickness: 18,
        unit: 'mm',
        quantity: 2,
        materialPresetId: 'preset-ply-18-8x4',
        grainLock: 'length',
      },
    ],
  };

  const offcuts: SavedOffcut[] = [
    {
      id: 'off-1',
      label: 'Shelf Remnant',
      materialPresetId: 'preset-ply-18-8x4',
      lengthMm: 700,
      widthMm: 300,
      thicknessMm: 18,
      grainDirection: 'none',
      status: 'available',
      notes: '',
      createdAt: NOW,
    },
  ];

  const results = matchCutListPartsAgainstOffcuts(cutList, offcuts, 3);
  assert.equal(results[0].bestMatch?.offcut.id, 'off-1');
  assert.equal(results[1].bestMatch, null);
});

test('analyzeInventoryStock and applyReceivedPurchaseToInventory track low stock alerts and LKR valuation', () => {
  const inventory: InventoryItem[] = [
    {
      id: 'inv-1',
      name: '18mm Plywood',
      category: 'plywood',
      quantity: 2,
      unitLabel: 'sheets',
      minThreshold: 3,
      unitCostLkr: 9500,
      materialPresetId: null,
      updatedAt: NOW,
    },
    {
      id: 'inv-2',
      name: 'Soft-Close Hinges',
      category: 'hardware',
      quantity: 0,
      unitLabel: 'pairs',
      minThreshold: 10,
      unitCostLkr: 850,
      materialPresetId: null,
      updatedAt: NOW,
    },
    {
      id: 'inv-3',
      name: '12mm Plywood',
      category: 'plywood',
      quantity: 10,
      unitLabel: 'sheets',
      minThreshold: 2,
      unitCostLkr: 7200,
      materialPresetId: null,
      updatedAt: NOW,
    },
  ];

  const summary = analyzeInventoryStock(inventory);
  assert.equal(summary.outOfStockCount, 1);
  assert.equal(summary.lowStockCount, 1);
  assert.equal(summary.alertCount, 2);
  assert.equal(summary.rows[0].status, 'out');
  assert.equal(summary.totalValuationLkr, 2 * 9500 + 10 * 7200);

  const po: PurchaseOrderRecord = {
    id: 'po-1',
    supplierId: 'sup-1',
    supplierName: 'Moratuwa Timber',
    inventoryItemId: 'inv-1',
    itemName: '18mm Plywood',
    quantity: 8,
    unitLabel: 'sheets',
    unitCostLkr: 9800,
    totalCostLkr: 78400,
    status: 'ordered',
    orderDate: '2026-12-08',
    expectedDate: '2026-12-10',
    receivedDate: null,
    notes: '',
    createdAt: NOW,
  };

  const { updatedOrder, updatedInventoryItem } = applyReceivedPurchaseToInventory(
    po,
    inventory,
    '2026-12-09'
  );
  assert.equal(updatedOrder.status, 'received');
  assert.equal(updatedOrder.receivedDate, '2026-12-09');
  assert.ok(updatedInventoryItem);
  assert.equal(updatedInventoryItem.quantity, 10);
  assert.equal(updatedInventoryItem.unitCostLkr, 9800);
});

test('analyzeWorkshopSchedule computes deadline urgency, progress, and workload by assignee', () => {
  const jobs: JobScheduleItem[] = [
    {
      id: 'job-1',
      projectId: null,
      title: 'Overdue Wardrobe',
      customerName: 'Nimal',
      stage: 'assembly',
      priority: 'urgent',
      assignedTo: 'Ruwan',
      startDate: '2026-12-01',
      dueDate: '2026-12-07',
      deliveryDate: '2026-12-08',
      estimatedHours: 24,
      loggedHours: 16,
      notes: '',
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: 'job-2',
      projectId: null,
      title: 'Due Soon Kitchen Unit',
      customerName: 'Kamala',
      stage: 'cutting',
      priority: 'high',
      assignedTo: 'Ruwan',
      startDate: '2026-12-08',
      dueDate: '2026-12-11',
      deliveryDate: '2026-12-13',
      estimatedHours: 18,
      loggedHours: 4,
      notes: '',
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: 'job-3',
      projectId: null,
      title: 'Delivered Shoe Rack',
      customerName: 'Saman',
      stage: 'delivered',
      priority: 'normal',
      assignedTo: 'Suresh',
      startDate: '2026-12-01',
      dueDate: '2026-12-05',
      deliveryDate: '2026-12-05',
      estimatedHours: 10,
      loggedHours: 10,
      notes: '',
      createdAt: NOW,
      updatedAt: NOW,
    },
  ];

  const schedule = analyzeWorkshopSchedule(jobs, '2026-12-09');
  assert.equal(schedule.activeCount, 2);
  assert.equal(schedule.overdueCount, 1);
  assert.equal(schedule.dueSoonCount, 1);
  assert.equal(schedule.deliveredCount, 1);
  assert.equal(schedule.totalRemainingHours, 22);
  assert.equal(schedule.jobs[0].urgency, 'overdue');
  assert.equal(schedule.jobs[0].daysUntilDue, -2);
  assert.equal(schedule.workloadByAssignee[0].assignee, 'Ruwan');
  assert.equal(schedule.workloadByAssignee[0].activeJobCount, 2);
  assert.equal(schedule.workloadByAssignee[0].remainingHoursTotal, 22);
});

test('summarizeQualityInspection tracks 4 categories and resolves pass / rework states accurately', () => {
  const items = createDefaultQcChecklistItems();
  assert.equal(items.length, 12);

  const initialSummary = summarizeQualityInspection(items);
  assert.equal(initialSummary.recommendedStatus, 'in_progress');
  assert.equal(initialSummary.byCategory.length, 4);

  // Mark one item fail -> rework_needed
  const withFail = items.map((it, idx) => (idx === 0 ? { ...it, status: 'fail' as const } : it));
  assert.equal(summarizeQualityInspection(withFail).recommendedStatus, 'rework_needed');

  // Mark 11 pass and 1 na -> passed with 100% completion
  const allComplete = items.map((it, idx) =>
    idx === items.length - 1 ? { ...it, status: 'na' as const } : { ...it, status: 'pass' as const }
  );
  const doneSummary = summarizeQualityInspection(allComplete);
  assert.equal(doneSummary.recommendedStatus, 'passed');
  assert.equal(doneSummary.completionPercent, 100);
  assert.equal(doneSummary.passCount, 11);
  assert.equal(doneSummary.naCount, 1);
});
