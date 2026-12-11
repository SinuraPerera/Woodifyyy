import React, { useMemo, useState } from 'react';
import { Award, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type {
  MaterialCategory,
  PurchaseOrderRecord,
  SupplierPriceQuote,
  SupplierRecord,
} from '../../types/karumate';
import { compareSupplierPrices } from '../../calculations/businessManagement';
import { formatCurrencyLkr } from '../../calculations/units';
import { createId } from '../../hooks/useWorkshopStore';

interface SupplierManagementPanelProps {
  suppliers: SupplierRecord[];
  purchases: PurchaseOrderRecord[];
  supplierPrices: SupplierPriceQuote[];
  onSaveSupplierPrice: (quote: SupplierPriceQuote) => Promise<void>;
  onDeleteSupplierPrice: (id: string) => Promise<void>;
}

const CATEGORIES: { value: MaterialCategory; label: string }[] = [
  { value: 'plywood', label: 'Plywood' },
  { value: 'mdf', label: 'MDF' },
  { value: 'melamine', label: 'Melamine' },
  { value: 'timber', label: 'Solid Timber' },
  { value: 'hardware', label: 'Hardware' },
  { value: 'other', label: 'Other / Finishing' },
];

export const SupplierManagementPanel: React.FC<SupplierManagementPanelProps> = ({
  suppliers,
  purchases,
  supplierPrices,
  onSaveSupplierPrice,
  onDeleteSupplierPrice,
}) => {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? '');
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('plywood');
  const [unitLabel, setUnitLabel] = useState('sheet');
  const [unitPriceRaw, setUnitPriceRaw] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [historySupplierFilter, setHistorySupplierFilter] = useState('all');

  const comparisons = useMemo(() => {
    const all = compareSupplierPrices(supplierPrices, suppliers);
    if (!searchTerm.trim()) return all;
    const q = searchTerm.trim().toLowerCase();
    return all.filter(
      (c) =>
        c.itemName.toLowerCase().includes(q) ||
        c.bestSupplierName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
    );
  }, [supplierPrices, suppliers, searchTerm]);

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers]
  );

  const filteredPurchases = useMemo(
    () =>
      historySupplierFilter === 'all'
        ? purchases
        : purchases.filter((p) => p.supplierId === historySupplierFilter),
    [purchases, historySupplierFilter]
  );

  const handleAddQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenSupplier = supplierId || suppliers[0]?.id || '';
    const price = Number(unitPriceRaw);
    if (!chosenSupplier) {
      setError('Add or select a supplier first.');
      return;
    }
    if (!itemName.trim()) {
      setError('Enter the material or hardware item name.');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a valid LKR unit price.');
      return;
    }
    setError('');
    await onSaveSupplierPrice({
      id: createId('sp'),
      supplierId: chosenSupplier,
      itemName: itemName.trim(),
      category,
      unitLabel: unitLabel.trim() || 'unit',
      unitPriceLkr: price,
      lastQuotedDate: todayIso,
      notes: notes.trim(),
    });
    setItemName('');
    setUnitPriceRaw('');
    setNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Add Supplier Price Quote Form */}
      <form
        onSubmit={handleAddQuote}
        className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-bold text-[#231F1D]">
            Log Supplier Unit Rate for Comparison
          </h2>
          <p className="mt-0.5 text-xs text-[#5C524A]">
            Record quotes with the exact same item name across suppliers to compare lowest LKR rates and lead times side-by-side.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label htmlFor="sp-supplier" className="block text-xs font-semibold text-[#5C524A]">
              Supplier
            </label>
            <select
              id="sp-supplier"
              value={supplierId || suppliers[0]?.id || ''}
              onChange={(e) => setSupplierId(e.target.value)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            >
              {suppliers.length === 0 ? (
                <option value="">No suppliers recorded</option>
              ) : (
                suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.leadTimeDays}d lead)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="sp-item" className="block text-xs font-semibold text-[#5C524A]">
              Item Name
            </label>
            <input
              id="sp-item"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="e.g., 18mm Plywood Sheet (8×4 ft)"
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            />
          </div>

          <div>
            <label htmlFor="sp-category" className="block text-xs font-semibold text-[#5C524A]">
              Category
            </label>
            <select
              id="sp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sp-price" className="block text-xs font-semibold text-[#5C524A]">
              Unit Price (LKR)
            </label>
            <input
              id="sp-price"
              type="number"
              min={1}
              value={unitPriceRaw}
              onChange={(e) => setUnitPriceRaw(e.target.value)}
              placeholder="9400"
              className="font-mono-num mt-1 min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="sp-unit" className="block text-xs font-semibold text-[#5C524A]">
              Unit Label
            </label>
            <input
              id="sp-unit"
              type="text"
              value={unitLabel}
              onChange={(e) => setUnitLabel(e.target.value)}
              placeholder="sheet / pair / cu.ft"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sp-notes" className="block text-xs font-semibold text-[#5C524A]">
              Rate Notes (MOQ, delivery terms)
            </label>
            <input
              id="sp-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Bulk rate for 5+ sheets"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            />
          </div>
        </div>

        {error && <p className="text-xs font-semibold text-[#B91C1C]">{error}</p>}

        <button
          type="submit"
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 text-xs font-semibold text-white hover:bg-[#B45309] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Save Supplier Price</span>
        </button>
      </form>

      {/* Price Comparison Matrix */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Supplier Price Comparison ({comparisons.length} items)
            </h3>
            <p className="text-xs text-[#5C524A]">
              Lowest unit price per item is highlighted automatically.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <label htmlFor="sp-search" className="sr-only">
              Filter price comparison
            </label>
            <input
              id="sp-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter material or supplier..."
              className="min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-xs text-[#231F1D]"
            />
          </div>
        </div>

        {comparisons.length === 0 ? (
          <p className="py-6 text-center text-sm text-[#5C524A]">
            No supplier price quotes match your filter.
          </p>
        ) : (
          <div className="space-y-4">
            {comparisons.map((comp) => (
              <div
                key={comp.itemKey}
                className="overflow-hidden rounded-xl border border-[#EFE8DE]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF7F2] px-4 py-2.5 border-b border-[#EFE8DE]">
                  <div>
                    <p className="text-sm font-bold text-[#231F1D]">{comp.itemName}</p>
                    <p className="text-[11px] text-[#5C524A]">
                      {comp.category} · Priced per {comp.unitLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                    <Award className="h-4 w-4" />
                    <span>
                      Best: {comp.bestSupplierName} (
                      <span className="font-mono-num">
                        {formatCurrencyLkr(comp.lowestPriceLkr)}
                      </span>
                      )
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#EFE8DE] text-[#5C524A]">
                      <tr>
                        <th className="px-4 py-2 font-semibold">Supplier</th>
                        <th className="px-4 py-2 font-semibold text-right">Unit Price</th>
                        <th className="px-4 py-2 font-semibold text-right">Difference</th>
                        <th className="px-4 py-2 font-semibold">Lead Time</th>
                        <th className="px-4 py-2 font-semibold">Quoted</th>
                        <th className="px-4 py-2 font-semibold">Notes</th>
                        <th className="px-4 py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DE]">
                      {comp.offers.map((offer) => (
                        <tr
                          key={offer.quote.id}
                          className={offer.isLowestPrice ? 'bg-[#ECFDF5]/60' : 'bg-white'}
                        >
                          <td className="px-4 py-2.5 font-semibold text-[#231F1D]">
                            {offer.supplierName}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-right font-bold text-[#231F1D]">
                            {formatCurrencyLkr(offer.quote.unitPriceLkr)}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-right">
                            {offer.isLowestPrice ? (
                              <span className="font-semibold text-[#15803D]">Lowest Rate</span>
                            ) : (
                              <span className="text-[#B45309]">
                                +{formatCurrencyLkr(offer.deltaFromLowestLkr)}
                              </span>
                            )}
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-[#5C524A]">
                            {offer.leadTimeDays} days
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-[#5C524A]">
                            {offer.quote.lastQuotedDate}
                          </td>
                          <td className="px-4 py-2.5 text-[#5C524A]">
                            {offer.quote.notes || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => void onDeleteSupplierPrice(offer.quote.id)}
                              aria-label={`Delete price quote from ${offer.supplierName}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#B91C1C] hover:bg-[#FEE2E2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Supplier Purchase History */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#B45309]" />
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Supplier Purchase History ({filteredPurchases.length})
            </h3>
          </div>
          <div>
            <label htmlFor="po-sup-filter" className="sr-only">
              Filter purchase history by supplier
            </label>
            <select
              id="po-sup-filter"
              value={historySupplierFilter}
              onChange={(e) => setHistorySupplierFilter(e.target.value)}
              className="min-h-[38px] rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-xs font-medium text-[#231F1D]"
            >
              <option value="all">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredPurchases.length === 0 ? (
          <p className="py-4 text-sm text-[#5C524A]">
            No purchase orders found. Add purchase orders in Workshop Intelligence → Smart Inventory.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EFE8DE] text-[#5C524A]">
                <tr>
                  <th className="py-2 pr-4 font-semibold">Date</th>
                  <th className="py-2 pr-4 font-semibold">Supplier</th>
                  <th className="py-2 pr-4 font-semibold">Items Ordered</th>
                  <th className="py-2 pr-4 font-semibold">Status</th>
                  <th className="py-2 text-right font-semibold">Total (LKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE8DE]">
                {filteredPurchases.map((po) => {
                  const supName =
                    (po.supplierId ? supplierMap.get(po.supplierId)?.name : undefined) ??
                    po.supplierName ??
                    'Supplier';
                  return (
                    <tr key={po.id}>
                      <td className="font-mono-num py-2.5 pr-4 text-[#5C524A]">
                        {po.orderDate}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-[#231F1D]">{supName}</td>
                      <td className="py-2.5 pr-4 text-[#231F1D]">
                        {po.itemName} × {po.quantity} {po.unitLabel}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold uppercase text-[#5C524A]">
                        {po.status}
                      </td>
                      <td className="font-mono-num py-2.5 text-right font-bold text-[#231F1D]">
                        {formatCurrencyLkr(po.totalCostLkr)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
