import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Minus,
  PackagePlus,
  Plus,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import type {
  ExpenseRecord,
  InventoryItem,
  MaterialCategory,
  PurchaseOrderRecord,
  SupplierRecord,
} from '../../types/karumate';
import { formatCurrencyLkr } from '../../calculations/units';
import {
  analyzeInventoryStock,
  applyReceivedPurchaseToInventory,
} from '../../calculations/workshopIntelligence';
import { createId } from '../../hooks/useWorkshopStore';
import { useI18n } from '../../i18n/I18nContext';

interface SmartInventoryPanelProps {
  inventory: InventoryItem[];
  suppliers: SupplierRecord[];
  purchases: PurchaseOrderRecord[];
  onSaveInventoryItem: (item: InventoryItem) => Promise<void>;
  onAdjustInventoryQty: (id: string, delta: number) => Promise<void>;
  onDeleteInventoryItem: (id: string) => Promise<void>;
  onSaveSupplier: (supplier: SupplierRecord) => Promise<void>;
  onDeleteSupplier: (id: string) => Promise<void>;
  onSavePurchaseOrder: (order: PurchaseOrderRecord) => Promise<void>;
  onDeletePurchaseOrder: (id: string) => Promise<void>;
  onSaveExpense: (expense: ExpenseRecord) => Promise<void>;
}

const CATEGORIES: MaterialCategory[] = [
  'plywood',
  'mdf',
  'melamine',
  'timber',
  'hardware',
  'other',
];

export const SmartInventoryPanel: React.FC<SmartInventoryPanelProps> = ({
  inventory,
  suppliers,
  purchases,
  onSaveInventoryItem,
  onAdjustInventoryQty,
  onDeleteInventoryItem,
  onSaveSupplier,
  onDeleteSupplier,
  onSavePurchaseOrder,
  onDeletePurchaseOrder,
  onSaveExpense,
}) => {
  const { t } = useI18n();
  const [view, setView] = useState<'stock' | 'purchases' | 'suppliers'>('stock');
  const [stockFilter, setStockFilter] = useState<'all' | 'alerts'>('all');
  const [stockSearch, setStockSearch] = useState('');

  // Stock item form
  const [invName, setInvName] = useState('');
  const [invCat, setInvCat] = useState<MaterialCategory>('plywood');
  const [invQty, setInvQty] = useState('4');
  const [invUnit, setInvUnit] = useState('sheets');
  const [invMin, setInvMin] = useState('3');
  const [invCostRaw, setInvCostRaw] = useState('');
  const [invLocation, setInvLocation] = useState('');
  const [invSupplierId, setInvSupplierId] = useState('');
  const [invError, setInvError] = useState('');

  // Purchase Order form
  const [poSupplierId, setPoSupplierId] = useState(suppliers[0]?.id ?? '');
  const [poItemId, setPoItemId] = useState(inventory[0]?.id ?? 'custom');
  const [poItemName, setPoItemName] = useState('');
  const [poQty, setPoQty] = useState('5');
  const [poUnit, setPoUnit] = useState('sheets');
  const [poUnitCost, setPoUnitCost] = useState('9500');
  const [poExpected, setPoExpected] = useState(() => {
    const d = new Date(Date.now() + 2 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [poNotes, setPoNotes] = useState('');
  const [poError, setPoError] = useState('');
  const [logExpenseOnReceive, setLogExpenseOnReceive] = useState(true);

  // Supplier form
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supSpecialties, setSupSpecialties] = useState('');
  const [supLeadDays, setSupLeadDays] = useState('2');
  const [supNotes, setSupNotes] = useState('');
  const [supError, setSupError] = useState('');

  const analysis = useMemo(() => analyzeInventoryStock(inventory), [inventory]);
  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);

  const filteredRows = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return analysis.rows.filter((r) => {
      if (stockFilter === 'alerts' && r.status === 'healthy') return false;
      if (q && !r.item.name.toLowerCase().includes(q) && !r.item.category.includes(q)) {
        return false;
      }
      return true;
    });
  }, [analysis.rows, stockFilter, stockSearch]);

  const openOrdersCount = purchases.filter((p) => p.status === 'ordered').length;

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    const qty = Number(invQty);
    const min = Number(invMin);
    const cost = invCostRaw.trim() === '' ? null : Number(invCostRaw);

    if (!invName.trim()) {
      setInvError(t('validation.requiredField'));
      return;
    }
    if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(min) || min < 0) {
      setInvError(t('validation.nonNegativeAmount'));
      return;
    }
    if (cost !== null && (!Number.isFinite(cost) || cost < 0)) {
      setInvError(t('validation.nonNegativeAmount'));
      return;
    }

    await onSaveInventoryItem({
      id: createId('inv'),
      name: invName.trim(),
      category: invCat,
      quantity: qty,
      unitLabel: invUnit.trim() || 'pcs',
      minThreshold: min,
      unitCostLkr: cost,
      materialPresetId: null,
      supplierId: invSupplierId || null,
      location: invLocation.trim(),
      updatedAt: new Date().toISOString(),
    });
    setInvName('');
    setInvQty('1');
    setInvCostRaw('');
    setInvLocation('');
  };

  const handleQuickReorder = (item: InventoryItem, suggestedQty: number) => {
    setPoItemId(item.id);
    setPoItemName(item.name);
    setPoUnit(item.unitLabel);
    setPoQty(String(Math.max(1, suggestedQty)));
    setPoUnitCost(item.unitCostLkr !== null ? String(item.unitCostLkr) : '0');
    if (item.supplierId) setPoSupplierId(item.supplierId);
    setView('purchases');
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPoError('');
    const qty = Number(poQty);
    const unitCost = Number(poUnitCost);
    const linkedItem = inventory.find((i) => i.id === poItemId) ?? null;
    const itemNameResolved = linkedItem ? linkedItem.name : poItemName.trim();
    const supplier = suppliers.find((s) => s.id === poSupplierId) ?? null;

    if (!itemNameResolved) {
      setPoError(t('validation.requiredField'));
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setPoError(t('validation.positiveLength'));
      return;
    }
    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setPoError(t('validation.nonNegativeAmount'));
      return;
    }

    const now = new Date().toISOString();
    await onSavePurchaseOrder({
      id: createId('po'),
      supplierId: supplier?.id ?? null,
      supplierName: supplier?.name ?? 'Direct Purchase',
      inventoryItemId: linkedItem?.id ?? null,
      itemName: itemNameResolved,
      quantity: qty,
      unitLabel: linkedItem?.unitLabel ?? (poUnit.trim() || 'pcs'),
      unitCostLkr: unitCost,
      totalCostLkr: Math.round(qty * unitCost * 100) / 100,
      status: 'ordered',
      orderDate: now.slice(0, 10),
      expectedDate: poExpected,
      receivedDate: null,
      notes: poNotes.trim(),
      createdAt: now,
    });
    setPoNotes('');
    if (poItemId === 'custom') setPoItemName('');
  };

  const handleMarkReceived = async (order: PurchaseOrderRecord) => {
    const today = new Date().toISOString().slice(0, 10);
    const { updatedOrder, updatedInventoryItem } = applyReceivedPurchaseToInventory(
      order,
      inventory,
      today
    );
    await onSavePurchaseOrder(updatedOrder);
    if (updatedInventoryItem) {
      await onSaveInventoryItem(updatedInventoryItem);
    }
    if (logExpenseOnReceive && order.totalCostLkr > 0) {
      await onSaveExpense({
        id: createId('exp'),
        projectId: null,
        date: today,
        category: 'materials',
        description: `Stock Purchase: ${order.itemName} (${order.quantity} ${order.unitLabel}) — ${order.supplierName}`,
        amountLkr: order.totalCostLkr,
        createdAt: new Date().toISOString(),
      });
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupError('');
    if (!supName.trim()) {
      setSupError(t('validation.requiredField'));
      return;
    }
    const leadDays = Math.max(0, Number(supLeadDays) || 0);
    const now = new Date().toISOString();
    await onSaveSupplier({
      id: createId('sup'),
      name: supName.trim(),
      contactPerson: supContact.trim(),
      phone: supPhone.trim(),
      address: supAddress.trim(),
      specialties: supSpecialties.trim(),
      leadTimeDays: leadDays,
      notes: supNotes.trim(),
      createdAt: now,
      updatedAt: now,
    });
    setSupName('');
    setSupContact('');
    setSupPhone('');
    setSupAddress('');
    setSupSpecialties('');
    setSupNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation & Summary Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" className="inline-flex flex-wrap max-w-full gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1 self-start">
          {(
            [
              { id: 'stock', label: `Stock & Alerts (${analysis.alertCount})` },
              { id: 'purchases', label: `Purchases (${openOrdersCount} open)` },
              { id: 'suppliers', label: `Suppliers (${suppliers.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              onClick={() => setView(tab.id)}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                view === tab.id ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17] hover:text-[#231F1D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="font-mono-num text-xs text-[#5C524A]">
          Stock Valuation:{' '}
          <strong className="text-[#231F1D]">{formatCurrencyLkr(analysis.totalValuationLkr)}</strong>
        </p>
      </div>

      {/* VIEW 1: STOCK LEVELS & ALERTS */}
      {view === 'stock' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddStock}
            className="space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-4 self-start"
          >
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Add Inventory Item
            </h3>
            <div>
              <label htmlFor="smart-inv-name" className="block text-xs font-medium text-[#231F1D] mb-1">
                Material / Hardware Name
              </label>
              <input
                id="smart-inv-name"
                type="text"
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="e.g. Soft-Close Concealed Hinges"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="smart-inv-cat" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Category
                </label>
                <select
                  id="smart-inv-cat"
                  value={invCat}
                  onChange={(e) => setInvCat(e.target.value as MaterialCategory)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c.charAt(0).toUpperCase() + c.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="smart-inv-unit" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Unit Label
                </label>
                <input
                  id="smart-inv-unit"
                  type="text"
                  value={invUnit}
                  onChange={(e) => setInvUnit(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="smart-inv-qty" className="block text-xs font-medium text-[#231F1D] mb-1">
                  On Hand
                </label>
                <input
                  id="smart-inv-qty"
                  type="number"
                  inputMode="decimal"
                  value={invQty}
                  onChange={(e) => setInvQty(e.target.value)}
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="smart-inv-min" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Min Alert
                </label>
                <input
                  id="smart-inv-min"
                  type="number"
                  inputMode="decimal"
                  value={invMin}
                  onChange={(e) => setInvMin(e.target.value)}
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="smart-inv-cost" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Cost (LKR)
                </label>
                <input
                  id="smart-inv-cost"
                  type="number"
                  inputMode="decimal"
                  value={invCostRaw}
                  onChange={(e) => setInvCostRaw(e.target.value)}
                  placeholder="Opt."
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="smart-inv-sup" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Preferred Supplier
                </label>
                <select
                  id="smart-inv-sup"
                  value={invSupplierId}
                  onChange={(e) => setInvSupplierId(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-sm"
                >
                  <option value="">None</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="smart-inv-loc" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Bin / Rack
                </label>
                <input
                  id="smart-inv-loc"
                  type="text"
                  value={invLocation}
                  onChange={(e) => setInvLocation(e.target.value)}
                  placeholder="e.g. Bay 2"
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
            </div>

            {invError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {invError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
            >
              <PackagePlus className="h-4 w-4" />
              <span>Save Stock Item</span>
            </button>
          </form>

          <section className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#EFE8DE] pb-3">
              <div className="flex items-center gap-2">
                <input
                  type="search"
                  aria-label="Search inventory items"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  placeholder="Filter material or category..."
                  className="min-h-[38px] rounded-xl border border-[#D0C3B4] px-3 text-xs sm:w-56"
                />
              </div>
              <div className="inline-flex flex-wrap max-w-full gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1 self-start">
                <button
                  type="button"
                  onClick={() => setStockFilter('all')}
                  className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold ${
                    stockFilter === 'all' ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                  }`}
                >
                  All ({analysis.totalItems})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('alerts')}
                  className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold ${
                    stockFilter === 'alerts' ? 'bg-[#B45309] text-white' : 'text-[#4A2E17]'
                  }`}
                >
                  Low / Out Alerts ({analysis.alertCount})
                </button>
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#5C524A]">
                No inventory items match the current filter.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {filteredRows.map(({ item, status, suggestedReorderQty, stockValueLkr }) => {
                  const sup = item.supplierId ? supplierMap.get(item.supplierId) : null;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#231F1D]">{item.name}</p>
                          {status !== 'healthy' && (
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                status === 'out' ? 'text-red-700' : 'text-[#B45309]'
                              }`}
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>
                                {status === 'out' ? 'Out of Stock' : 'Low Stock'} · Reorder{' '}
                                {suggestedReorderQty} {item.unitLabel}
                              </span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C524A]">
                          {item.category} · Min alert: {item.minThreshold} {item.unitLabel}
                          {sup ? ` · Supplier: ${sup.name}` : ''}
                          {item.location ? ` · ${item.location}` : ''}
                          {stockValueLkr !== null
                            ? ` · Value: ${formatCurrencyLkr(stockValueLkr)}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {status !== 'healthy' && (
                          <button
                            type="button"
                            onClick={() => handleQuickReorder(item, suggestedReorderQty)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#FEF3C7] px-2.5 text-xs font-semibold text-[#92400E] hover:bg-[#FDE68A]"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>Reorder</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onAdjustInventoryQty(item.id, -1)}
                          aria-label={`Decrease ${item.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] hover:bg-[#F3ECE2]"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-mono-num min-w-[74px] text-center text-sm font-bold text-[#231F1D]">
                          {item.quantity} {item.unitLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onAdjustInventoryQty(item.id, 1)}
                          aria-label={`Increase ${item.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] hover:bg-[#F3ECE2]"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteInventoryItem(item.id)}
                          aria-label={`${t('common.delete')} ${item.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* VIEW 2: PURCHASE ORDERS */}
      {view === 'purchases' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreatePo}
            className="space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5 self-start"
          >
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Record Material Purchase Order
            </h3>
            <div>
              <label htmlFor="po-supplier" className="block text-xs font-medium text-[#231F1D] mb-1">
                Supplier
              </label>
              <select
                id="po-supplier"
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
              >
                <option value="">Walk-in / Direct Cash Purchase</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.leadTimeDays}d lead)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="po-item" className="block text-xs font-medium text-[#231F1D] mb-1">
                Stock Item to Replenish
              </label>
              <select
                id="po-item"
                value={poItemId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPoItemId(id);
                  const found = inventory.find((i) => i.id === id);
                  if (found) {
                    setPoItemName(found.name);
                    setPoUnit(found.unitLabel);
                    if (found.unitCostLkr !== null) setPoUnitCost(String(found.unitCostLkr));
                  }
                }}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.quantity} {i.unitLabel} on hand)
                  </option>
                ))}
                <option value="custom">Custom / Unlisted Purchase</option>
              </select>
            </div>

            {poItemId === 'custom' && (
              <div>
                <label htmlFor="po-custom-name" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Item Description
                </label>
                <input
                  id="po-custom-name"
                  type="text"
                  value={poItemName}
                  onChange={(e) => setPoItemName(e.target.value)}
                  placeholder="e.g. 22mm Teak Edge Banding Roll"
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="po-qty" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Order Qty
                </label>
                <input
                  id="po-qty"
                  type="number"
                  inputMode="decimal"
                  value={poQty}
                  onChange={(e) => setPoQty(e.target.value)}
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="po-unit-cost" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Unit Cost (LKR)
                </label>
                <input
                  id="po-unit-cost"
                  type="number"
                  inputMode="decimal"
                  value={poUnitCost}
                  onChange={(e) => setPoUnitCost(e.target.value)}
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="po-expected" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Expected Date
                </label>
                <input
                  id="po-expected"
                  type="date"
                  value={poExpected}
                  onChange={(e) => setPoExpected(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label htmlFor="po-notes" className="block text-xs font-medium text-[#231F1D] mb-1">
                Order Notes
              </label>
              <input
                id="po-notes"
                type="text"
                value={poNotes}
                onChange={(e) => setPoNotes(e.target.value)}
                placeholder="Invoice ref or lorry delivery instructions"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>

            <div className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs flex items-center justify-between">
              <span className="text-[#5C524A]">Order Total</span>
              <span className="font-mono-num font-bold text-[#231F1D]">
                {formatCurrencyLkr((Number(poQty) || 0) * (Number(poUnitCost) || 0))}
              </span>
            </div>

            {poError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {poError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Create Purchase Order</span>
            </button>
          </form>

          <section className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#EFE8DE] pb-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Purchase Orders & Receipts ({purchases.length})
              </h3>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#231F1D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={logExpenseOnReceive}
                  onChange={(e) => setLogExpenseOnReceive(e.target.checked)}
                  className="h-4 w-4 accent-[#D97706]"
                />
                <span>Also log Expense when received</span>
              </label>
            </div>

            {purchases.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#5C524A]">
                No purchase orders recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {purchases.map((po) => (
                  <div
                    key={po.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#231F1D]">
                        {po.itemName} · {po.quantity} {po.unitLabel}
                      </p>
                      <p className="text-xs text-[#5C524A]">
                        {po.supplierName} · Ordered {po.orderDate}
                        {po.status === 'received' && po.receivedDate
                          ? ` · Received ${po.receivedDate}`
                          : ` · Expected ${po.expectedDate}`}
                      </p>
                      {po.notes && <p className="mt-0.5 text-xs text-[#6B4423]">{po.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono-num text-sm font-bold text-[#231F1D]">
                        {formatCurrencyLkr(po.totalCostLkr)}
                      </span>
                      {po.status === 'ordered' ? (
                        <button
                          type="button"
                          onClick={() => void handleMarkReceived(po)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Received</span>
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-emerald-700">
                          Received
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => void onDeletePurchaseOrder(po.id)}
                        aria-label={`Delete purchase ${po.itemName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* VIEW 3: SUPPLIER DIRECTORY */}
      {view === 'suppliers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddSupplier}
            className="space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5 self-start"
          >
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Add Timber & Hardware Supplier
            </h3>
            <div>
              <label htmlFor="sup-name" className="block text-xs font-medium text-[#231F1D] mb-1">
                Supplier / Company Name
              </label>
              <input
                id="sup-name"
                type="text"
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder="e.g. Gampaha Plywood Center"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sup-contact" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Contact Person
                </label>
                <input
                  id="sup-contact"
                  type="text"
                  value={supContact}
                  onChange={(e) => setSupContact(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sup-phone" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Phone Number
                </label>
                <input
                  id="sup-phone"
                  type="tel"
                  value={supPhone}
                  onChange={(e) => setSupPhone(e.target.value)}
                  placeholder="07X XXX XXXX"
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label htmlFor="sup-addr" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Address / Town
                </label>
                <input
                  id="sup-addr"
                  type="text"
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="sup-lead" className="block text-xs font-medium text-[#231F1D] mb-1">
                  Lead Days
                </label>
                <input
                  id="sup-lead"
                  type="number"
                  inputMode="numeric"
                  value={supLeadDays}
                  onChange={(e) => setSupLeadDays(e.target.value)}
                  className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sup-spec" className="block text-xs font-medium text-[#231F1D] mb-1">
                Materials Supplied
              </label>
              <input
                id="sup-spec"
                type="text"
                value={supSpecialties}
                onChange={(e) => setSupSpecialties(e.target.value)}
                placeholder="e.g. Teak beams, Melamine, Drawer slides"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="sup-notes" className="block text-xs font-medium text-[#231F1D] mb-1">
                Terms / Delivery Notes
              </label>
              <input
                id="sup-notes"
                type="text"
                value={supNotes}
                onChange={(e) => setSupNotes(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>

            {supError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {supError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
            >
              <Truck className="h-4 w-4" />
              <span>Save Supplier</span>
            </button>
          </form>

          <section className="space-y-3 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
            <h3 className="font-display text-base font-bold text-[#231F1D] border-b border-[#EFE8DE] pb-3">
              Supplier Directory ({suppliers.length})
            </h3>
            {suppliers.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#5C524A]">No supplier records yet.</p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {suppliers.map((s) => (
                  <div key={s.id} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#231F1D]">{s.name}</p>
                      <p className="text-xs text-[#5C524A]">
                        {s.contactPerson ? `${s.contactPerson} · ` : ''}
                        {s.phone || 'No phone'}
                        {s.address ? ` · ${s.address}` : ''} · {s.leadTimeDays}d delivery
                      </p>
                      {s.specialties && (
                        <p className="mt-1 text-xs font-medium text-[#4A2E17]">{s.specialties}</p>
                      )}
                      {s.notes && <p className="mt-0.5 text-xs text-[#5C524A]">{s.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteSupplier(s.id)}
                      aria-label={`${t('common.delete')} ${s.name}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
