import type {
  CostEstimate,
  Customer,
  CutList,
  ExpenseRecord,
  FurnitureDesignTemplate,
  InventoryItem,
  InvoiceRecord,
  JobScheduleItem,
  MaterialEstimateRecord,
  MaterialPreset,
  MeasurementRecord,
  Project,
  PurchaseOrderRecord,
  QualityInspection,
  QuotationRecord,
  SavedOffcut,
  Session,
  SupplierPriceQuote,
  SupplierRecord,
  User,
  WarrantyRecord,
  WorkshopBackupPayload,
  WorkshopSettings,
} from '../types/karumate';
import {
  DEFAULT_MATERIAL_PRESETS,
  DEFAULT_SETTINGS,
  SEED_CUSTOMERS,
  SEED_CUT_LISTS,
  SEED_DESIGN_TEMPLATES,
  SEED_EXPENSES,
  SEED_INVENTORY,
  SEED_INVOICES,
  SEED_JOB_SCHEDULES,
  SEED_MEASUREMENTS,
  SEED_OFFCUTS,
  SEED_PROJECTS,
  SEED_PURCHASES,
  SEED_QUALITY_INSPECTIONS,
  SEED_QUOTATIONS,
  SEED_SUPPLIERS,
  SEED_SUPPLIER_PRICES,
  SEED_WARRANTIES,
} from './seedData';

const DB_NAME = 'woodify_db';
const DB_VERSION = 7;

export type StoreName =
  | 'settings'
  | 'materialPresets'
  | 'customers'
  | 'projects'
  | 'measurements'
  | 'cutLists'
  | 'costEstimates'
  | 'inventory'
  | 'expenses'
  | 'materialEstimates'
  | 'offcuts'
  | 'designTemplates'
  | 'suppliers'
  | 'purchases'
  | 'jobSchedules'
  | 'qualityInspections'
  | 'quotations'
  | 'invoices'
  | 'supplierPrices'
  | 'warranties'
  | 'users'
  | 'sessions';

const ALL_STORES: StoreName[] = [
  'settings',
  'materialPresets',
  'customers',
  'projects',
  'measurements',
  'cutLists',
  'costEstimates',
  'inventory',
  'expenses',
  'materialEstimates',
  'offcuts',
  'designTemplates',
  'suppliers',
  'purchases',
  'jobSchedules',
  'qualityInspections',
  'quotations',
  'invoices',
  'supplierPrices',
  'warranties',
  'users',
  'sessions',
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const storeName of ALL_STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { keyPath: 'id' });
          if (storeName === 'projects') {
            store.createIndex('customerId', 'customerId', { unique: false });
            store.createIndex('status', 'status', { unique: false });
          }
          if (storeName === 'measurements' || storeName === 'cutLists' || storeName === 'costEstimates') {
            store.createIndex('projectId', 'projectId', { unique: false });
          }
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function putInStore<T extends { id: string }>(
  storeName: StoreName,
  record: T
): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function putManyInStore<T extends { id: string }>(
  storeName: StoreName,
  records: T[]
): Promise<void> {
  if (records.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const rec of records) {
      store.put(rec);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function clearAllStores(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALL_STORES, 'readwrite');
    for (const storeName of ALL_STORES) {
      tx.objectStore(storeName).clear();
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export interface LoadedWorkshopData {
  settings: WorkshopSettings;
  materialPresets: MaterialPreset[];
  customers: Customer[];
  projects: Project[];
  measurements: MeasurementRecord[];
  cutLists: CutList[];
  costEstimates: CostEstimate[];
  inventory: InventoryItem[];
  expenses: ExpenseRecord[];
  materialEstimates: MaterialEstimateRecord[];
  offcuts: SavedOffcut[];
  designTemplates: FurnitureDesignTemplate[];
  suppliers: SupplierRecord[];
  purchases: PurchaseOrderRecord[];
  jobSchedules: JobScheduleItem[];
  qualityInspections: QualityInspection[];
  quotations: QuotationRecord[];
  invoices: InvoiceRecord[];
  supplierPrices: SupplierPriceQuote[];
  warranties: WarrantyRecord[];
  users: User[];
  sessions: Session[];
}

const SEEDED_FLAG_KEY = 'karumate_idb_seeded_v1';
const SEEDED_TEMPLATES_KEY = 'karumate_idb_seeded_templates_v1';
const SEEDED_INTEL_KEY = 'karumate_idb_seeded_intel_v1';
const SEEDED_BUSINESS_KEY = 'karumate_idb_seeded_business_v1';

export async function loadAndInitializeWorkshopData(): Promise<LoadedWorkshopData> {
  const [
    settingsRows,
    presetsRows,
    customersRows,
    projectsRows,
    measurementsRows,
    cutListsRows,
    costEstimatesRows,
    inventoryRows,
    expensesRows,
    materialEstimatesRows,
    offcutsRows,
    designTemplatesRows,
    suppliersRows,
    purchasesRows,
    jobSchedulesRows,
    qualityInspectionsRows,
    quotationsRows,
    invoicesRows,
    supplierPricesRows,
    warrantiesRows,
    usersRows,
    sessionsRows,
  ] = await Promise.all([
    getAllFromStore<WorkshopSettings>('settings'),
    getAllFromStore<MaterialPreset>('materialPresets'),
    getAllFromStore<Customer>('customers'),
    getAllFromStore<Project>('projects'),
    getAllFromStore<MeasurementRecord>('measurements'),
    getAllFromStore<CutList>('cutLists'),
    getAllFromStore<CostEstimate>('costEstimates'),
    getAllFromStore<InventoryItem>('inventory'),
    getAllFromStore<ExpenseRecord>('expenses'),
    getAllFromStore<MaterialEstimateRecord>('materialEstimates'),
    getAllFromStore<SavedOffcut>('offcuts'),
    getAllFromStore<FurnitureDesignTemplate>('designTemplates'),
    getAllFromStore<SupplierRecord>('suppliers'),
    getAllFromStore<PurchaseOrderRecord>('purchases'),
    getAllFromStore<JobScheduleItem>('jobSchedules'),
    getAllFromStore<QualityInspection>('qualityInspections'),
    getAllFromStore<QuotationRecord>('quotations'),
    getAllFromStore<InvoiceRecord>('invoices'),
    getAllFromStore<SupplierPriceQuote>('supplierPrices'),
    getAllFromStore<WarrantyRecord>('warranties'),
    getAllFromStore<User>('users'),
    getAllFromStore<Session>('sessions'),
  ]);

  const alreadySeeded =
    typeof localStorage !== 'undefined' && localStorage.getItem(SEEDED_FLAG_KEY) === '1';
  const templatesSeeded =
    typeof localStorage !== 'undefined' && localStorage.getItem(SEEDED_TEMPLATES_KEY) === '1';
  const intelSeeded =
    typeof localStorage !== 'undefined' && localStorage.getItem(SEEDED_INTEL_KEY) === '1';
  const businessSeeded =
    typeof localStorage !== 'undefined' && localStorage.getItem(SEEDED_BUSINESS_KEY) === '1';

  if (!alreadySeeded && settingsRows.length === 0 && presetsRows.length === 0) {
    await Promise.all([
      putInStore('settings', DEFAULT_SETTINGS),
      putManyInStore('materialPresets', DEFAULT_MATERIAL_PRESETS),
      putManyInStore('customers', SEED_CUSTOMERS),
      putManyInStore('projects', SEED_PROJECTS),
      putManyInStore('measurements', SEED_MEASUREMENTS),
      putManyInStore('cutLists', SEED_CUT_LISTS),
      putManyInStore('inventory', SEED_INVENTORY),
      putManyInStore('expenses', SEED_EXPENSES),
      putManyInStore('offcuts', SEED_OFFCUTS),
      putManyInStore('designTemplates', SEED_DESIGN_TEMPLATES),
      putManyInStore('suppliers', SEED_SUPPLIERS),
      putManyInStore('purchases', SEED_PURCHASES),
      putManyInStore('jobSchedules', SEED_JOB_SCHEDULES),
      putManyInStore('qualityInspections', SEED_QUALITY_INSPECTIONS),
      putManyInStore('quotations', SEED_QUOTATIONS),
      putManyInStore('invoices', SEED_INVOICES),
      putManyInStore('supplierPrices', SEED_SUPPLIER_PRICES),
      putManyInStore('warranties', SEED_WARRANTIES),
    ]);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SEEDED_FLAG_KEY, '1');
      localStorage.setItem(SEEDED_TEMPLATES_KEY, '1');
      localStorage.setItem(SEEDED_INTEL_KEY, '1');
      localStorage.setItem(SEEDED_BUSINESS_KEY, '1');
    }
    return {
      settings: DEFAULT_SETTINGS,
      materialPresets: DEFAULT_MATERIAL_PRESETS,
      customers: SEED_CUSTOMERS,
      projects: SEED_PROJECTS,
      measurements: SEED_MEASUREMENTS,
      cutLists: SEED_CUT_LISTS,
      costEstimates: [],
      inventory: SEED_INVENTORY,
      expenses: SEED_EXPENSES,
      materialEstimates: [],
      offcuts: SEED_OFFCUTS,
      designTemplates: SEED_DESIGN_TEMPLATES,
      suppliers: SEED_SUPPLIERS,
      purchases: SEED_PURCHASES,
      jobSchedules: SEED_JOB_SCHEDULES,
      qualityInspections: SEED_QUALITY_INSPECTIONS,
      quotations: SEED_QUOTATIONS,
      invoices: SEED_INVOICES,
      supplierPrices: SEED_SUPPLIER_PRICES,
      warranties: SEED_WARRANTIES,
    };
  }

  let resolvedTemplates = designTemplatesRows;
  if (!templatesSeeded && designTemplatesRows.length === 0) {
    await putManyInStore('designTemplates', SEED_DESIGN_TEMPLATES);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SEEDED_TEMPLATES_KEY, '1');
    }
    resolvedTemplates = SEED_DESIGN_TEMPLATES;
  }

  let resolvedSuppliers = suppliersRows;
  let resolvedPurchases = purchasesRows;
  let resolvedJobs = jobSchedulesRows;
  let resolvedInspections = qualityInspectionsRows;

  if (!intelSeeded) {
    const ops: Promise<void>[] = [];
    if (suppliersRows.length === 0) {
      ops.push(putManyInStore('suppliers', SEED_SUPPLIERS));
      resolvedSuppliers = SEED_SUPPLIERS;
    }
    if (purchasesRows.length === 0) {
      ops.push(putManyInStore('purchases', SEED_PURCHASES));
      resolvedPurchases = SEED_PURCHASES;
    }
    if (jobSchedulesRows.length === 0) {
      ops.push(putManyInStore('jobSchedules', SEED_JOB_SCHEDULES));
      resolvedJobs = SEED_JOB_SCHEDULES;
    }
    if (qualityInspectionsRows.length === 0) {
      ops.push(putManyInStore('qualityInspections', SEED_QUALITY_INSPECTIONS));
      resolvedInspections = SEED_QUALITY_INSPECTIONS;
    }
    if (ops.length > 0) await Promise.all(ops);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SEEDED_INTEL_KEY, '1');
    }
  }

  let resolvedQuotations = quotationsRows;
  let resolvedInvoices = invoicesRows;
  let resolvedSupplierPrices = supplierPricesRows;
  let resolvedWarranties = warrantiesRows;

  if (!businessSeeded) {
    const ops: Promise<void>[] = [];
    if (quotationsRows.length === 0) {
      ops.push(putManyInStore('quotations', SEED_QUOTATIONS));
      resolvedQuotations = SEED_QUOTATIONS;
    }
    if (invoicesRows.length === 0) {
      ops.push(putManyInStore('invoices', SEED_INVOICES));
      resolvedInvoices = SEED_INVOICES;
    }
    if (supplierPricesRows.length === 0) {
      ops.push(putManyInStore('supplierPrices', SEED_SUPPLIER_PRICES));
      resolvedSupplierPrices = SEED_SUPPLIER_PRICES;
    }
    if (warrantiesRows.length === 0) {
      ops.push(putManyInStore('warranties', SEED_WARRANTIES));
      resolvedWarranties = SEED_WARRANTIES;
    }
    if (ops.length > 0) await Promise.all(ops);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SEEDED_BUSINESS_KEY, '1');
    }
  }

  return {
    settings: settingsRows[0] ?? DEFAULT_SETTINGS,
    materialPresets: presetsRows.length > 0 ? presetsRows : DEFAULT_MATERIAL_PRESETS,
    customers: customersRows,
    projects: projectsRows,
    measurements: measurementsRows,
    cutLists: cutListsRows,
    costEstimates: costEstimatesRows,
    inventory: inventoryRows,
    expenses: expensesRows,
    materialEstimates: materialEstimatesRows,
    offcuts: offcutsRows,
    designTemplates: resolvedTemplates,
    suppliers: resolvedSuppliers,
    purchases: resolvedPurchases,
    jobSchedules: resolvedJobs,
    qualityInspections: resolvedInspections,
    quotations: resolvedQuotations,
    invoices: resolvedInvoices,
    supplierPrices: resolvedSupplierPrices,
    warranties: resolvedWarranties,
    users: usersRows,
    sessions: sessionsRows,
  };
}

export async function importBackupPayload(payload: WorkshopBackupPayload): Promise<void> {
  await clearAllStores();
  await Promise.all([
    putInStore('settings', payload.settings ?? DEFAULT_SETTINGS),
    putManyInStore('materialPresets', payload.materialPresets ?? DEFAULT_MATERIAL_PRESETS),
    putManyInStore('customers', payload.customers ?? []),
    putManyInStore('projects', payload.projects ?? []),
    putManyInStore('measurements', payload.measurements ?? []),
    putManyInStore('cutLists', payload.cutLists ?? []),
    putManyInStore('costEstimates', payload.costEstimates ?? []),
    putManyInStore('inventory', payload.inventory ?? []),
    putManyInStore('expenses', payload.expenses ?? []),
    putManyInStore('materialEstimates', payload.materialEstimates ?? []),
    putManyInStore('offcuts', payload.offcuts ?? []),
    putManyInStore('designTemplates', payload.designTemplates ?? SEED_DESIGN_TEMPLATES),
    putManyInStore('suppliers', payload.suppliers ?? []),
    putManyInStore('purchases', payload.purchases ?? []),
    putManyInStore('jobSchedules', payload.jobSchedules ?? []),
    putManyInStore('qualityInspections', payload.qualityInspections ?? []),
    putManyInStore('quotations', payload.quotations ?? []),
    putManyInStore('invoices', payload.invoices ?? []),
    putManyInStore('supplierPrices', payload.supplierPrices ?? []),
    putManyInStore('warranties', payload.warranties ?? []),
    putManyInStore('users', []),
    putManyInStore('sessions', []),
  ]);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SEEDED_FLAG_KEY, '1');
    localStorage.setItem(SEEDED_TEMPLATES_KEY, '1');
    localStorage.setItem(SEEDED_INTEL_KEY, '1');
    localStorage.setItem(SEEDED_BUSINESS_KEY, '1');
  }
}

export async function getAllUsers(): Promise<User[]> {
  return getAllFromStore<User>('users');
}

export async function saveUser(user: User): Promise<void> {
  return putInStore('users', user);
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const users = await getAllUsers();
  return users.find((u) => u.email.toLowerCase() === email.toLowerCase()) ?? null;
}

export async function saveSession(session: Session): Promise<void> {
  return putInStore('sessions', session);
}

export async function getSessionByToken(token: string): Promise<Session | null> {
  const sessions = await getAllFromStore<Session>('sessions');
  const session = sessions.find((s) => s.token === token);
  if (!session) return null;
  if (new Date(session.expiresAt) < new Date()) {
    await deleteFromStore('sessions', session.id);
    return null;
  }
  return session;
}

export async function deleteSession(token: string): Promise<void> {
  const sessions = await getAllFromStore<Session>('sessions');
  const session = sessions.find((s) => s.token === token);
  if (session) {
    await deleteFromStore('sessions', session.id);
  }
}

export async function deleteAllUserSessions(userId: string): Promise<void> {
  const sessions = await getAllFromStore<Session>('sessions');
  const userSessions = sessions.filter((s) => s.userId === userId);
  for (const session of userSessions) {
    await deleteFromStore('sessions', session.id);
  }
}
