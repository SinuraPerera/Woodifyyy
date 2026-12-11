import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addMonthsIso,
  analyzeProjectProfits,
  buildCustomerPortalSnapshot,
  buildWhatsAppShareUrl,
  compareSupplierPrices,
  computeBusinessTotals,
  decodePortalSnapshotToken,
  encodePortalSnapshotToken,
  generateNextDocNumber,
  getWarrantyStatus,
  normalizeSriLankaPhoneForWhatsApp,
  summarizeInvoicePayments,
} from './businessManagement';
import type {
  CostEstimate,
  Customer,
  ExpenseRecord,
  InvoiceRecord,
  JobScheduleItem,
  Project,
  QualityInspection,
  QuotationRecord,
  SupplierPriceQuote,
  SupplierRecord,
  WarrantyRecord,
} from '../types/karumate';

test('computeBusinessTotals calculates materials, subtotal, and clamped total LKR', () => {
  const res = computeBusinessTotals(
    [
      { id: '1', description: 'Ply', quantity: 4, unitLabel: 'sheets', unitPriceLkr: 10000, lineTotalLkr: 40000 },
      { id: '2', description: 'Hinges', quantity: 2, unitLabel: 'pairs', unitPriceLkr: 750, lineTotalLkr: 1500 },
    ],
    20000,
    3500,
    2500
  );
  assert.equal(res.materialsTotalLkr, 41500);
  assert.equal(res.subtotalLkr, 65000);
  assert.equal(res.totalLkr, 62500);
});

test('generateNextDocNumber increments sequentially for matching year prefix', () => {
  assert.equal(
    generateNextDocNumber('KM-Q', ['KM-Q-2026-001', 'KM-Q-2026-004', 'KM-Q-2025-099'], '2026'),
    'KM-Q-2026-005'
  );
  assert.equal(generateNextDocNumber('KM-INV', [], '2026'), 'KM-INV-2026-001');
});

test('summarizeInvoicePayments distinguishes deposit_paid, partial, paid, and overdue', () => {
  const baseInv: InvoiceRecord = {
    id: 'inv-1',
    invoiceNumber: 'KM-INV-2026-001',
    quotationId: null,
    projectId: null,
    customerId: 'c1',
    customerName: 'Nimal',
    customerPhone: '0771234567',
    customerAddress: 'Kandy',
    title: 'Wardrobe',
    issueDate: '2026-12-01',
    dueDate: '2026-12-20',
    lineItems: [],
    labourCostLkr: 0,
    transportCostLkr: 0,
    discountLkr: 0,
    totalLkr: 100000,
    payments: [],
    notes: '',
    createdAt: '',
    updatedAt: '',
  };

  assert.equal(summarizeInvoicePayments(baseInv, '2026-12-10').status, 'unpaid');
  assert.equal(summarizeInvoicePayments(baseInv, '2026-12-25').status, 'overdue');

  const withDeposit: InvoiceRecord = {
    ...baseInv,
    payments: [
      { id: 'p1', date: '2026-12-02', amountLkr: 40000, paymentType: 'deposit', method: 'cash', reference: '', notes: '' },
    ],
  };
  const depSum = summarizeInvoicePayments(withDeposit, '2026-12-10');
  assert.equal(depSum.status, 'deposit_paid');
  assert.equal(depSum.balanceDueLkr, 60000);
  assert.equal(depSum.paidPercent, 40);

  const withInstalment: InvoiceRecord = {
    ...withDeposit,
    payments: [
      ...withDeposit.payments,
      { id: 'p2', date: '2026-12-05', amountLkr: 30000, paymentType: 'instalment', method: 'bank_transfer', reference: '', notes: '' },
    ],
  };
  assert.equal(summarizeInvoicePayments(withInstalment, '2026-12-10').status, 'partial');

  const settled: InvoiceRecord = {
    ...withInstalment,
    payments: [
      ...withInstalment.payments,
      { id: 'p3', date: '2026-12-09', amountLkr: 30000, paymentType: 'final', method: 'cash', reference: '', notes: '' },
    ],
  };
  const paidSum = summarizeInvoicePayments(settled, '2026-12-30');
  assert.equal(paidSum.status, 'paid');
  assert.equal(paidSum.balanceDueLkr, 0);
});

test('compareSupplierPrices identifies lowest rate and price difference per item', () => {
  const suppliers: SupplierRecord[] = [
    { id: 's1', name: 'Moratuwa Ply', contactPerson: '', phone: '', address: '', specialties: 'plywood', leadTimeDays: 2, notes: '', createdAt: '', updatedAt: '' },
    { id: 's2', name: 'Kandy Yard', contactPerson: '', phone: '', address: '', specialties: 'plywood', leadTimeDays: 1, notes: '', createdAt: '', updatedAt: '' },
  ];
  const quotes: SupplierPriceQuote[] = [
    { id: 'q1', supplierId: 's2', itemName: '18mm Plywood', category: 'plywood', unitLabel: 'sheet', unitPriceLkr: 9900, lastQuotedDate: '2026-12-01', notes: '' },
    { id: 'q2', supplierId: 's1', itemName: '18mm Plywood', category: 'plywood', unitLabel: 'sheet', unitPriceLkr: 9400, lastQuotedDate: '2026-12-02', notes: '' },
  ];

  const result = compareSupplierPrices(quotes, suppliers);
  assert.equal(result.length, 1);
  assert.equal(result[0].bestSupplierName, 'Moratuwa Ply');
  assert.equal(result[0].lowestPriceLkr, 9400);
  assert.equal(result[0].offers[0].isLowestPrice, true);
  assert.equal(result[0].offers[1].deltaFromLowestLkr, 500);
});

test('analyzeProjectProfits compares estimated vs actual profit accurately', () => {
  const projects: Project[] = [
    { id: 'p1', name: 'Teak Wardrobe', description: '', customerId: 'c1', furnitureType: 'wardrobe', status: 'in_progress', createdAt: '', updatedAt: '' },
  ];
  const customers: Customer[] = [
    { id: 'c1', name: 'Nimal', phone: '077', address: 'Kandy', notes: '', createdAt: '', updatedAt: '' },
  ];
  const costEstimates: CostEstimate[] = [
    {
      id: 'ce1', projectId: 'p1', title: 'Est', materialItems: [],
      labourCostLkr: 15000, transportCostLkr: 5000, additionalExpensesLkr: 0,
      subtotalCostLkr: 80000, profitPercent: 25, pricingMode: 'markup', profitAmountLkr: 20000, finalQuotationLkr: 100000,
      notes: '', createdAt: '', updatedAt: '',
    },
  ];
  const quotations: QuotationRecord[] = [];
  const invoices: InvoiceRecord[] = [
    {
      id: 'inv1', invoiceNumber: 'KM-INV-2026-001', quotationId: null, projectId: 'p1',
      customerId: 'c1', customerName: 'Nimal', customerPhone: '', customerAddress: '',
      title: 'Wardrobe', issueDate: '2026-12-01', dueDate: '2026-12-20',
      lineItems: [], labourCostLkr: 0, transportCostLkr: 0, discountLkr: 0,
      totalLkr: 100000,
      payments: [{ id: 'pay1', date: '2026-12-02', amountLkr: 60000, paymentType: 'deposit', method: 'cash', reference: '', notes: '' }],
      notes: '', createdAt: '', updatedAt: '',
    },
  ];
  const expenses: ExpenseRecord[] = [
    { id: 'ex1', projectId: 'p1', category: 'materials', description: 'Ply', amountLkr: 72000, date: '2026-12-02', createdAt: '' },
  ];

  const summary = analyzeProjectProfits({ projects, customers, costEstimates, quotations, invoices, expenses });
  assert.equal(summary.totalEstimatedProfitLkr, 20000);
  assert.equal(summary.totalActualProfitLkr, 28000);
  assert.equal(summary.rows[0].profitVarianceLkr, 8000);
});

test('addMonthsIso and getWarrantyStatus handle active, expiring soon, and expired warranties', () => {
  assert.equal(addMonthsIso('2026-06-15', 24), '2028-06-15');
  const warranty: WarrantyRecord = {
    id: 'w1', projectId: null, customerId: null, customerName: 'Saman', customerPhone: '',
    projectTitle: 'Cabinet', completionDate: '2025-12-01', warrantyMonths: 12, endDate: '2026-12-20',
    coverageTerms: 'Standard',
    serviceRequests: [
      { id: 's1', reportedDate: '2026-12-01', issueSummary: 'Door', assignedTo: '', scheduledDate: '', status: 'open', resolutionNotes: '' },
      { id: 's2', reportedDate: '2026-12-02', issueSummary: 'Lock', assignedTo: '', scheduledDate: '', status: 'resolved', resolutionNotes: '' },
    ],
    createdAt: '', updatedAt: '',
  };

  assert.equal(getWarrantyStatus(warranty, '2026-10-01').status, 'active');
  assert.equal(getWarrantyStatus(warranty, '2026-12-01').status, 'expiring_soon');
  assert.equal(getWarrantyStatus(warranty, '2026-12-25').status, 'expired');
  assert.equal(getWarrantyStatus(warranty, '2026-12-01').openServiceCount, 1);
});

test('normalizeSriLankaPhoneForWhatsApp and buildWhatsAppShareUrl format wa.me links', () => {
  assert.equal(normalizeSriLankaPhoneForWhatsApp('077 412 8930'), '94774128930');
  assert.equal(normalizeSriLankaPhoneForWhatsApp('+94 71-883-2210'), '94718832210');
  const url = buildWhatsAppShareUrl('077 412 8930', 'Hello Nimal');
  assert.equal(url, 'https://wa.me/94774128930?text=Hello%20Nimal');
});

test('portal snapshot token encodes and decodes UTF-8 Sinhala & Tamil names cleanly', () => {
  const customer: Customer = {
    id: 'c-utf8',
    name: 'නිමල් පෙරේරා / நிமல்',
    phone: '077 412 8930',
    address: 'Kandy',
    notes: '',
    createdAt: '',
    updatedAt: '',
  };
  const projects: Project[] = [
    { id: 'p1', name: 'Teak Wardrobe', description: '', customerId: 'c-utf8', furnitureType: 'wardrobe', status: 'in_progress', createdAt: '', updatedAt: '' },
  ];
  const jobs: JobScheduleItem[] = [
    { id: 'j1', projectId: 'p1', title: 'Wardrobe', customerName: customer.name, stage: 'assembly', startDate: '2026-12-01', dueDate: '2026-12-10', deliveryDate: '2026-12-12', assignedTo: 'Ruwan', priority: 'normal', estimatedHours: 16, loggedHours: 6, notes: '', createdAt: '', updatedAt: '' },
  ];
  const qc: QualityInspection[] = [];
  const snapshot = buildCustomerPortalSnapshot({
    workshopName: 'Woodify Kandy',
    workshopPhone: '0771112223',
    customer,
    projects,
    jobSchedules: jobs,
    qualityInspections: qc,
    invoices: [],
    warranties: [],
    todayIso: '2026-12-09',
  });

  const token = encodePortalSnapshotToken(snapshot);
  const decoded = decodePortalSnapshotToken(token);
  assert.ok(decoded);
  assert.equal(decoded.customerName, 'නිමල් පෙරේරා / நிமல்');
  assert.equal(decoded.projects[0].deliveryDate, '2026-12-12');
  assert.equal(decodePortalSnapshotToken('invalid-token!!!'), null);
});
