import { useCallback, useEffect, useState } from 'react';
import {
  deleteFromStore,
  importBackupPayload,
  loadAndInitializeWorkshopData,
  putInStore,
} from '../storage/db';
import { DEFAULT_SETTINGS } from '../storage/seedData';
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
  SupplierPriceQuote,
  SupplierRecord,
  WarrantyRecord,
  WorkshopBackupPayload,
  WorkshopSettings,
} from '../types/karumate';

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useWorkshopStore() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [settings, setSettings] = useState<WorkshopSettings>(DEFAULT_SETTINGS);
  const [materialPresets, setMaterialPresets] = useState<MaterialPreset[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [measurements, setMeasurements] = useState<MeasurementRecord[]>([]);
  const [cutLists, setCutLists] = useState<CutList[]>([]);
  const [costEstimates, setCostEstimates] = useState<CostEstimate[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [materialEstimates, setMaterialEstimates] = useState<MaterialEstimateRecord[]>([]);
  const [savedOffcuts, setSavedOffcuts] = useState<SavedOffcut[]>([]);
  const [designTemplates, setDesignTemplates] = useState<FurnitureDesignTemplate[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrderRecord[]>([]);
  const [jobSchedules, setJobSchedules] = useState<JobScheduleItem[]>([]);
  const [qualityInspections, setQualityInspections] = useState<QualityInspection[]>([]);
  const [quotations, setQuotations] = useState<QuotationRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [supplierPrices, setSupplierPrices] = useState<SupplierPriceQuote[]>([]);
  const [warranties, setWarranties] = useState<WarrantyRecord[]>([]);

  const reloadAll = useCallback(async () => {
    try {
      const data = await loadAndInitializeWorkshopData();
      setSettings(data.settings);
      setMaterialPresets(data.materialPresets);
      setCustomers(data.customers);
      setProjects(data.projects);
      setMeasurements(
        [...data.measurements].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
      setCutLists([...data.cutLists].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      setCostEstimates(
        [...data.costEstimates].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );
      setInventory(data.inventory);
      setExpenses([...data.expenses].sort((a, b) => b.date.localeCompare(a.date)));
      setMaterialEstimates(
        [...data.materialEstimates].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
      setSavedOffcuts(
        [...data.offcuts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      );
      setDesignTemplates(
        [...data.designTemplates].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );
      setSuppliers([...data.suppliers].sort((a, b) => a.name.localeCompare(b.name)));
      setPurchases([...data.purchases].sort((a, b) => b.orderDate.localeCompare(a.orderDate)));
      setJobSchedules([...data.jobSchedules].sort((a, b) => a.dueDate.localeCompare(b.dueDate)));
      setQualityInspections(
        [...data.qualityInspections].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      );
      setQuotations([...data.quotations].sort((a, b) => b.issueDate.localeCompare(a.issueDate)));
      setInvoices([...data.invoices].sort((a, b) => b.issueDate.localeCompare(a.issueDate)));
      setSupplierPrices(
        [...data.supplierPrices].sort((a, b) => a.itemName.localeCompare(b.itemName))
      );
      setWarranties([...data.warranties].sort((a, b) => b.completionDate.localeCompare(a.completionDate)));
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  const updateSettings = useCallback(async (patch: Partial<WorkshopSettings>) => {
    const next: WorkshopSettings = {
      ...settings,
      ...patch,
      id: 'default',
      currency: 'LKR',
      updatedAt: new Date().toISOString(),
    };
    setSettings(next);
    await putInStore('settings', next);
  }, [settings]);

  const saveMeasurement = useCallback(async (record: MeasurementRecord) => {
    setMeasurements((prev) => [record, ...prev.filter((m) => m.id !== record.id)]);
    await putInStore('measurements', record);
  }, []);

  const deleteMeasurement = useCallback(async (id: string) => {
    setMeasurements((prev) => prev.filter((m) => m.id !== id));
    await deleteFromStore('measurements', id);
  }, []);

  const savePreset = useCallback(async (preset: MaterialPreset) => {
    setMaterialPresets((prev) => {
      const exists = prev.some((p) => p.id === preset.id);
      return exists ? prev.map((p) => (p.id === preset.id ? preset : p)) : [...prev, preset];
    });
    await putInStore('materialPresets', preset);
  }, []);

  const deletePreset = useCallback(async (id: string) => {
    setMaterialPresets((prev) => prev.filter((p) => p.id !== id));
    await deleteFromStore('materialPresets', id);
  }, []);

  const saveCutList = useCallback(async (list: CutList) => {
    setCutLists((prev) => [list, ...prev.filter((c) => c.id !== list.id)]);
    await putInStore('cutLists', list);
  }, []);

  const deleteCutList = useCallback(async (id: string) => {
    setCutLists((prev) => prev.filter((c) => c.id !== id));
    await deleteFromStore('cutLists', id);
  }, []);

  const saveProject = useCallback(async (project: Project) => {
    setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
    await putInStore('projects', project);
  }, []);

  const deleteProject = useCallback(async (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
    await deleteFromStore('projects', id);
  }, []);

  const saveCostEstimate = useCallback(async (estimate: CostEstimate) => {
    setCostEstimates((prev) => [estimate, ...prev.filter((c) => c.id !== estimate.id)]);
    await putInStore('costEstimates', estimate);
  }, []);

  const deleteCostEstimate = useCallback(async (id: string) => {
    setCostEstimates((prev) => prev.filter((c) => c.id !== id));
    await deleteFromStore('costEstimates', id);
  }, []);

  const saveCustomer = useCallback(async (customer: Customer) => {
    setCustomers((prev) => {
      const exists = prev.some((c) => c.id === customer.id);
      return exists ? prev.map((c) => (c.id === customer.id ? customer : c)) : [customer, ...prev];
    });
    await putInStore('customers', customer);
  }, []);

  const deleteCustomer = useCallback(async (id: string) => {
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    await deleteFromStore('customers', id);
  }, []);

  const saveInventoryItem = useCallback(async (item: InventoryItem) => {
    setInventory((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      return exists ? prev.map((i) => (i.id === item.id ? item : i)) : [item, ...prev];
    });
    await putInStore('inventory', item);
  }, []);

  const adjustInventoryQty = useCallback(
    async (id: string, delta: number) => {
      const target = inventory.find((i) => i.id === id);
      if (!target) return;
      const updated: InventoryItem = {
        ...target,
        quantity: Math.max(0, target.quantity + delta),
        updatedAt: new Date().toISOString(),
      };
      setInventory((prev) => prev.map((i) => (i.id === id ? updated : i)));
      await putInStore('inventory', updated);
    },
    [inventory]
  );

  const deleteInventoryItem = useCallback(async (id: string) => {
    setInventory((prev) => prev.filter((i) => i.id !== id));
    await deleteFromStore('inventory', id);
  }, []);

  const saveExpense = useCallback(async (expense: ExpenseRecord) => {
    setExpenses((prev) =>
      [expense, ...prev.filter((e) => e.id !== expense.id)].sort((a, b) =>
        b.date.localeCompare(a.date)
      )
    );
    await putInStore('expenses', expense);
  }, []);

  const deleteExpense = useCallback(async (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    await deleteFromStore('expenses', id);
  }, []);

  const saveMaterialEstimate = useCallback(async (record: MaterialEstimateRecord) => {
    setMaterialEstimates((prev) => [record, ...prev.filter((m) => m.id !== record.id)]);
    await putInStore('materialEstimates', record);
  }, []);

  const deleteMaterialEstimate = useCallback(async (id: string) => {
    setMaterialEstimates((prev) => prev.filter((m) => m.id !== id));
    await deleteFromStore('materialEstimates', id);
  }, []);

  const saveOffcut = useCallback(async (offcut: SavedOffcut) => {
    setSavedOffcuts((prev) => [offcut, ...prev.filter((o) => o.id !== offcut.id)]);
    await putInStore('offcuts', offcut);
  }, []);

  const deleteOffcut = useCallback(async (id: string) => {
    setSavedOffcuts((prev) => prev.filter((o) => o.id !== id));
    await deleteFromStore('offcuts', id);
  }, []);

  const saveDesignTemplate = useCallback(async (template: FurnitureDesignTemplate) => {
    setDesignTemplates((prev) => [template, ...prev.filter((tpl) => tpl.id !== template.id)]);
    await putInStore('designTemplates', template);
  }, []);

  const deleteDesignTemplate = useCallback(async (id: string) => {
    setDesignTemplates((prev) => prev.filter((tpl) => tpl.id !== id));
    await deleteFromStore('designTemplates', id);
  }, []);

  const saveSupplier = useCallback(async (supplier: SupplierRecord) => {
    setSuppliers((prev) =>
      [...prev.filter((s) => s.id !== supplier.id), supplier].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    );
    await putInStore('suppliers', supplier);
  }, []);

  const deleteSupplier = useCallback(async (id: string) => {
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    await deleteFromStore('suppliers', id);
  }, []);

  const savePurchaseOrder = useCallback(async (order: PurchaseOrderRecord) => {
    setPurchases((prev) =>
      [order, ...prev.filter((p) => p.id !== order.id)].sort((a, b) =>
        b.orderDate.localeCompare(a.orderDate)
      )
    );
    await putInStore('purchases', order);
  }, []);

  const deletePurchaseOrder = useCallback(async (id: string) => {
    setPurchases((prev) => prev.filter((p) => p.id !== id));
    await deleteFromStore('purchases', id);
  }, []);

  const saveJobSchedule = useCallback(async (job: JobScheduleItem) => {
    setJobSchedules((prev) =>
      [...prev.filter((j) => j.id !== job.id), job].sort((a, b) =>
        a.dueDate.localeCompare(b.dueDate)
      )
    );
    await putInStore('jobSchedules', job);
  }, []);

  const deleteJobSchedule = useCallback(async (id: string) => {
    setJobSchedules((prev) => prev.filter((j) => j.id !== id));
    await deleteFromStore('jobSchedules', id);
  }, []);

  const saveQualityInspection = useCallback(async (inspection: QualityInspection) => {
    setQualityInspections((prev) => [
      inspection,
      ...prev.filter((q) => q.id !== inspection.id),
    ]);
    await putInStore('qualityInspections', inspection);
  }, []);

  const deleteQualityInspection = useCallback(async (id: string) => {
    setQualityInspections((prev) => prev.filter((q) => q.id !== id));
    await deleteFromStore('qualityInspections', id);
  }, []);

  const saveQuotation = useCallback(async (quotation: QuotationRecord) => {
    setQuotations((prev) =>
      [quotation, ...prev.filter((q) => q.id !== quotation.id)].sort((a, b) =>
        b.issueDate.localeCompare(a.issueDate)
      )
    );
    await putInStore('quotations', quotation);
  }, []);

  const deleteQuotation = useCallback(async (id: string) => {
    setQuotations((prev) => prev.filter((q) => q.id !== id));
    await deleteFromStore('quotations', id);
  }, []);

  const saveInvoice = useCallback(async (invoice: InvoiceRecord) => {
    setInvoices((prev) =>
      [invoice, ...prev.filter((i) => i.id !== invoice.id)].sort((a, b) =>
        b.issueDate.localeCompare(a.issueDate)
      )
    );
    await putInStore('invoices', invoice);
  }, []);

  const deleteInvoice = useCallback(async (id: string) => {
    setInvoices((prev) => prev.filter((i) => i.id !== id));
    await deleteFromStore('invoices', id);
  }, []);

  const saveSupplierPrice = useCallback(async (price: SupplierPriceQuote) => {
    setSupplierPrices((prev) =>
      [...prev.filter((p) => p.id !== price.id), price].sort((a, b) =>
        a.itemName.localeCompare(b.itemName)
      )
    );
    await putInStore('supplierPrices', price);
  }, []);

  const deleteSupplierPrice = useCallback(async (id: string) => {
    setSupplierPrices((prev) => prev.filter((p) => p.id !== id));
    await deleteFromStore('supplierPrices', id);
  }, []);

  const saveWarranty = useCallback(async (warranty: WarrantyRecord) => {
    setWarranties((prev) =>
      [warranty, ...prev.filter((w) => w.id !== warranty.id)].sort((a, b) =>
        b.completionDate.localeCompare(a.completionDate)
      )
    );
    await putInStore('warranties', warranty);
  }, []);

  const deleteWarranty = useCallback(async (id: string) => {
    setWarranties((prev) => prev.filter((w) => w.id !== id));
    await deleteFromStore('warranties', id);
  }, []);

  const exportBackup = useCallback((): WorkshopBackupPayload => {
    return {
      version: 5,
      exportedAt: new Date().toISOString(),
      settings,
      materialPresets,
      customers,
      projects,
      measurements,
      cutLists,
      costEstimates,
      inventory,
      expenses,
      materialEstimates,
      offcuts: savedOffcuts,
      designTemplates,
      suppliers,
      purchases,
      jobSchedules,
      qualityInspections,
      quotations,
      invoices,
      supplierPrices,
      warranties,
    };
  }, [
    settings,
    materialPresets,
    customers,
    projects,
    measurements,
    cutLists,
    costEstimates,
    inventory,
    expenses,
    materialEstimates,
    savedOffcuts,
    designTemplates,
    suppliers,
    purchases,
    jobSchedules,
    qualityInspections,
    quotations,
    invoices,
    supplierPrices,
    warranties,
  ]);

  const importBackup = useCallback(
    async (payload: WorkshopBackupPayload) => {
      await importBackupPayload(payload);
      await reloadAll();
    },
    [reloadAll]
  );

  return {
    isLoaded,
    settings,
    materialPresets,
    customers,
    projects,
    measurements,
    cutLists,
    costEstimates,
    inventory,
    expenses,
    materialEstimates,
    savedOffcuts,
    designTemplates,
    suppliers,
    purchases,
    jobSchedules,
    qualityInspections,
    quotations,
    invoices,
    supplierPrices,
    warranties,
    updateSettings,
    saveMeasurement,
    deleteMeasurement,
    savePreset,
    deletePreset,
    saveCutList,
    deleteCutList,
    saveProject,
    deleteProject,
    saveCostEstimate,
    deleteCostEstimate,
    saveCustomer,
    deleteCustomer,
    saveInventoryItem,
    adjustInventoryQty,
    deleteInventoryItem,
    saveExpense,
    deleteExpense,
    saveMaterialEstimate,
    deleteMaterialEstimate,
    saveOffcut,
    deleteOffcut,
    saveDesignTemplate,
    deleteDesignTemplate,
    saveSupplier,
    deleteSupplier,
    savePurchaseOrder,
    deletePurchaseOrder,
    saveJobSchedule,
    deleteJobSchedule,
    saveQualityInspection,
    deleteQualityInspection,
    saveQuotation,
    deleteQuotation,
    saveInvoice,
    deleteInvoice,
    saveSupplierPrice,
    deleteSupplierPrice,
    saveWarranty,
    deleteWarranty,
    exportBackup,
    importBackup,
  };
}
