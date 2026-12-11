import React, { useState } from 'react';
import { AlertTriangle, Minus, Plus, Trash2 } from 'lucide-react';
import type {
  Customer,
  ExpenseRecord,
  InventoryItem,
  MaterialCategory,
  Project,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { formatCurrencyLkr } from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface WorkshopPageProps {
  inventory: InventoryItem[];
  expenses: ExpenseRecord[];
  customers: Customer[];
  projects: Project[];
  onSaveInventoryItem: (item: InventoryItem) => Promise<void>;
  onAdjustInventoryQty: (id: string, delta: number) => Promise<void>;
  onDeleteInventoryItem: (id: string) => Promise<void>;
  onSaveExpense: (expense: ExpenseRecord) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onSaveCustomer: (customer: Customer) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
}

export const WorkshopPage: React.FC<WorkshopPageProps> = ({
  inventory,
  expenses,
  customers,
  projects,
  onSaveInventoryItem,
  onAdjustInventoryQty,
  onDeleteInventoryItem,
  onSaveExpense,
  onDeleteExpense,
  onSaveCustomer,
  onDeleteCustomer,
}) => {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<'inventory' | 'expenses' | 'customers'>('inventory');

  // Inventory form
  const [invName, setInvName] = useState('');
  const [invCat, setInvCat] = useState<MaterialCategory>('plywood');
  const [invQty, setInvQty] = useState('1');
  const [invUnit, setInvUnit] = useState('sheets');
  const [invMin, setInvMin] = useState('2');
  const [invError, setInvError] = useState('');

  // Expense form
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expCat, setExpCat] = useState<ExpenseRecord['category']>('materials');
  const [expDesc, setExpDesc] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expProjectId, setExpProjectId] = useState('');
  const [expError, setExpError] = useState('');

  // Customer form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddr, setCustAddr] = useState('');
  const [custNotes, setCustNotes] = useState('');
  const [custError, setCustError] = useState('');

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    const qty = Number(invQty);
    const min = Number(invMin);
    if (!invName.trim()) {
      setInvError(t('validation.requiredField'));
      return;
    }
    if (!Number.isFinite(qty) || qty < 0 || !Number.isFinite(min) || min < 0) {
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
      unitCostLkr: null,
      materialPresetId: null,
      updatedAt: new Date().toISOString(),
    });
    setInvName('');
    setInvQty('1');
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setExpError('');
    const amount = Number(expAmount);
    if (!expDesc.trim()) {
      setExpError(t('validation.requiredField'));
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setExpError(t('validation.positiveLength'));
      return;
    }

    await onSaveExpense({
      id: createId('exp'),
      projectId: expProjectId || null,
      date: expDate,
      category: expCat,
      description: expDesc.trim(),
      amountLkr: amount,
      createdAt: new Date().toISOString(),
    });
    setExpDesc('');
    setExpAmount('');
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustError('');
    if (!custName.trim()) {
      setCustError(t('validation.requiredField'));
      return;
    }
    const now = new Date().toISOString();
    await onSaveCustomer({
      id: createId('cust'),
      name: custName.trim(),
      phone: custPhone.trim(),
      address: custAddr.trim(),
      notes: custNotes.trim(),
      createdAt: now,
      updatedAt: now,
    });
    setCustName('');
    setCustPhone('');
    setCustAddr('');
    setCustNotes('');
  };

  const totalExpensesLkr = expenses.reduce((s, e) => s + e.amountLkr, 0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('workshop.title')}</h2>
        <p className="mt-1 text-sm text-[#5C524A]">{t('workshop.subtitle')}</p>
      </div>

      <div role="tablist" className="inline-flex rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
        {(['inventory', 'expenses', 'customers'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={subTab === tab}
            onClick={() => setSubTab(tab)}
            className={`min-h-[42px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              subTab === tab ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17] hover:text-[#231F1D]'
            }`}
          >
            {t(`workshop.tab.${tab}`)}
          </button>
        ))}
      </div>

      {subTab === 'inventory' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddInventory}
            className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5 self-start"
          >
            <h3 className="font-display text-base font-bold text-[#231F1D]">Add Stock Item</h3>
            <div>
              <label htmlFor="inv-name" className="block text-sm font-medium text-[#231F1D] mb-1">
                Material Name
              </label>
              <input
                id="inv-name"
                type="text"
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="e.g. 18mm Marine Plywood"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-cat" className="block text-sm font-medium text-[#231F1D] mb-1">
                  Category
                </label>
                <select
                  id="inv-cat"
                  value={invCat}
                  onChange={(e) => setInvCat(e.target.value as MaterialCategory)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                >
                  <option value="plywood">Plywood</option>
                  <option value="mdf">MDF</option>
                  <option value="melamine">Melamine</option>
                  <option value="timber">Timber</option>
                  <option value="hardware">Hardware</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="inv-unit" className="block text-sm font-medium text-[#231F1D] mb-1">
                  Unit Label
                </label>
                <input
                  id="inv-unit"
                  type="text"
                  value={invUnit}
                  onChange={(e) => setInvUnit(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="inv-qty" className="block text-sm font-medium text-[#231F1D] mb-1">
                  Quantity on Hand
                </label>
                <input
                  id="inv-qty"
                  type="number"
                  inputMode="decimal"
                  value={invQty}
                  onChange={(e) => setInvQty(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="inv-min" className="block text-sm font-medium text-[#231F1D] mb-1">
                  Low Stock Alert At
                </label>
                <input
                  id="inv-min"
                  type="number"
                  inputMode="decimal"
                  value={invMin}
                  onChange={(e) => setInvMin(e.target.value)}
                  className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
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
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
            >
              <Plus className="h-4 w-4" />
              <span>Add to Inventory</span>
            </button>
          </form>

          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
            <h3 className="font-display text-base font-bold text-[#231F1D] mb-3">
              Current Stock ({inventory.length})
            </h3>
            {inventory.length === 0 ? (
              <p className="text-sm text-[#5C524A]">No inventory items tracked yet.</p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {inventory.map((item) => {
                  const isLow = item.quantity <= item.minThreshold;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#231F1D]">{item.name}</p>
                        <p className="text-xs text-[#5C524A]">
                          {item.category} · Alert below {item.minThreshold} {item.unitLabel}
                        </p>
                        {isLow && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Low Stock</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onAdjustInventoryQty(item.id, -1)}
                          aria-label={`Decrease ${item.name}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] hover:bg-[#F3ECE2]"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-mono-num min-w-[72px] text-center text-sm font-bold text-[#231F1D]">
                          {item.quantity} {item.unitLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => void onAdjustInventoryQty(item.id, 1)}
                          aria-label={`Increase ${item.name}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] hover:bg-[#F3ECE2]"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteInventoryItem(item.id)}
                          aria-label={`${t('common.delete')} ${item.name}`}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#5C524A] hover:bg-red-50 hover:text-red-700"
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

      {subTab === 'expenses' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddExpense}
            className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5 self-start"
          >
            <h3 className="font-display text-base font-bold text-[#231F1D]">Record Workshop Expense</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="exp-date" className="block text-sm font-medium text-[#231F1D] mb-1">
                  Date
                </label>
                <input
                  id="exp-date"
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="exp-cat" className="block text-sm font-medium text-[#231F1D] mb-1">
                  Category
                </label>
                <select
                  id="exp-cat"
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as ExpenseRecord['category'])}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
                >
                  <option value="materials">Materials</option>
                  <option value="labour">Labour</option>
                  <option value="transport">Transport</option>
                  <option value="tools">Tools & Blades</option>
                  <option value="utilities">Utilities</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="exp-desc" className="block text-sm font-medium text-[#231F1D] mb-1">
                Description
              </label>
              <input
                id="exp-desc"
                type="text"
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder="e.g. Wood glue & hinges"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="exp-amt" className="block text-sm font-medium text-[#231F1D] mb-1">
                Amount (LKR)
              </label>
              <input
                id="exp-amt"
                type="number"
                inputMode="decimal"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="0.00"
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="exp-proj" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('measure.projectLink')}
              </label>
              <select
                id="exp-proj"
                value={expProjectId}
                onChange={(e) => setExpProjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              >
                <option value="">General Workshop Expense</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {expError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {expError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
            >
              <Plus className="h-4 w-4" />
              <span>Save Expense</span>
            </button>
          </form>

          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#EFE8DE] pb-3 mb-3">
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Expense Records ({expenses.length})
              </h3>
              <span className="font-mono-num text-sm font-bold text-[#4A2E17]">
                {formatCurrencyLkr(totalExpensesLkr)}
              </span>
            </div>
            {expenses.length === 0 ? (
              <p className="text-sm text-[#5C524A]">No expenses recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {expenses.map((exp) => (
                  <div key={exp.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#231F1D]">{exp.description}</p>
                      <p className="text-xs text-[#5C524A]">
                        {exp.date} · {exp.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num text-sm font-bold text-[#231F1D]">
                        {formatCurrencyLkr(exp.amountLkr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void onDeleteExpense(exp.id)}
                        aria-label={`${t('common.delete')} ${exp.description}`}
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

      {subTab === 'customers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleAddCustomer}
            className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5 self-start"
          >
            <h3 className="font-display text-base font-bold text-[#231F1D]">Add Customer Record</h3>
            <div>
              <label htmlFor="cust-name" className="block text-sm font-medium text-[#231F1D] mb-1">
                Customer Name
              </label>
              <input
                id="cust-name"
                type="text"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="Full name"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cust-phone" className="block text-sm font-medium text-[#231F1D] mb-1">
                Phone Number
              </label>
              <input
                id="cust-phone"
                type="tel"
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="07X XXX XXXX"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cust-addr" className="block text-sm font-medium text-[#231F1D] mb-1">
                Address / Location
              </label>
              <input
                id="cust-addr"
                type="text"
                value={custAddr}
                onChange={(e) => setCustAddr(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="cust-notes" className="block text-sm font-medium text-[#231F1D] mb-1">
                Notes
              </label>
              <textarea
                id="cust-notes"
                rows={2}
                value={custNotes}
                onChange={(e) => setCustNotes(e.target.value)}
                className="w-full rounded-xl border border-[#D0C3B4] p-3 text-sm"
              />
            </div>
            {custError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {custError}
              </p>
            )}
            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
            >
              <Plus className="h-4 w-4" />
              <span>Save Customer</span>
            </button>
          </form>

          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
            <h3 className="font-display text-base font-bold text-[#231F1D] mb-3">
              Customer Directory ({customers.length})
            </h3>
            {customers.length === 0 ? (
              <p className="text-sm text-[#5C524A]">No customer records yet.</p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {customers.map((c) => {
                  const projCount = projects.filter((p) => p.customerId === c.id).length;
                  return (
                    <div key={c.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#231F1D]">{c.name}</p>
                        <p className="text-xs text-[#5C524A]">
                          {c.phone || 'No phone'}
                          {c.address ? ` · ${c.address}` : ''} · {projCount} project(s)
                        </p>
                        {c.notes && <p className="mt-1 text-xs text-[#6B4423]">{c.notes}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteCustomer(c.id)}
                        aria-label={`${t('common.delete')} ${c.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
