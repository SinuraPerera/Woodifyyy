import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import type {
  Customer,
  Project,
  ServiceRequestStatus,
  WarrantyRecord,
} from '../../types/karumate';
import { addMonthsIso, getWarrantyStatus } from '../../calculations/businessManagement';
import { createId } from '../../hooks/useWorkshopStore';

interface WarrantyManagementPanelProps {
  warranties: WarrantyRecord[];
  customers: Customer[];
  projects: Project[];
  onSaveWarranty: (warranty: WarrantyRecord) => Promise<void>;
  onDeleteWarranty: (id: string) => Promise<void>;
}

const SERVICE_STATUS_LABEL: Record<ServiceRequestStatus, string> = {
  open: 'Open Ticket',
  scheduled: 'Scheduled Visit',
  resolved: 'Resolved',
};

export const WarrantyManagementPanel: React.FC<WarrantyManagementPanelProps> = ({
  warranties,
  customers,
  projects,
  onSaveWarranty,
  onDeleteWarranty,
}) => {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [selectedId, setSelectedId] = useState(warranties[0]?.id ?? '');

  // New warranty form
  const [customerId, setCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [projectId, setProjectId] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [completionDate, setCompletionDate] = useState(todayIso);
  const [warrantyMonthsRaw, setWarrantyMonthsRaw] = useState('24');
  const [coverageTerms, setCoverageTerms] = useState(
    'Structural joinery, concealed hinges & drawer runner alignment warranty.'
  );
  const [formError, setFormError] = useState('');

  // New service request form
  const [issueSummary, setIssueSummary] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [reqError, setReqError] = useState('');

  const activeWarranty = useMemo(
    () => warranties.find((w) => w.id === selectedId) ?? warranties[0] ?? null,
    [warranties, selectedId]
  );

  const handleSelectCustomer = (id: string) => {
    setCustomerId(id);
    const cust = customers.find((c) => c.id === id);
    if (cust) {
      setCustomerName(cust.name);
      setCustomerPhone(cust.phone);
    }
  };

  const handleSelectProject = (id: string) => {
    setProjectId(id);
    const proj = projects.find((p) => p.id === id);
    if (proj) {
      setProjectTitle(proj.name);
      if (proj.customerId) {
        handleSelectCustomer(proj.customerId);
      }
    }
  };

  const handleCreateWarranty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setFormError('Customer name is required.');
      return;
    }
    if (!projectTitle.trim()) {
      setFormError('Completed project title is required.');
      return;
    }
    setFormError('');
    const months = Math.max(1, Number(warrantyMonthsRaw) || 12);
    const endDate = addMonthsIso(completionDate || todayIso, months);
    const nowIso = new Date().toISOString();

    const record: WarrantyRecord = {
      id: createId('war'),
      projectId: projectId || null,
      customerId: customerId || null,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      projectTitle: projectTitle.trim(),
      completionDate: completionDate || todayIso,
      warrantyMonths: months,
      endDate,
      coverageTerms: coverageTerms.trim(),
      serviceRequests: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await onSaveWarranty(record);
    setSelectedId(record.id);
    setProjectTitle('');
  };

  const handleAddServiceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWarranty) return;
    if (!issueSummary.trim()) {
      setReqError('Describe the reported issue or adjustment.');
      return;
    }
    setReqError('');
    const updated: WarrantyRecord = {
      ...activeWarranty,
      serviceRequests: [
        {
          id: createId('sr'),
          reportedDate: todayIso,
          issueSummary: issueSummary.trim(),
          assignedTo: assignedTo.trim() || 'Workshop Lead',
          scheduledDate,
          status: scheduledDate ? 'scheduled' : 'open',
          resolutionNotes: '',
        },
        ...activeWarranty.serviceRequests,
      ],
      updatedAt: new Date().toISOString(),
    };
    await onSaveWarranty(updated);
    setIssueSummary('');
    setAssignedTo('');
    setScheduledDate('');
  };

  const handleUpdateRequestStatus = async (
    requestId: string,
    status: ServiceRequestStatus
  ) => {
    if (!activeWarranty) return;
    const updated: WarrantyRecord = {
      ...activeWarranty,
      serviceRequests: activeWarranty.serviceRequests.map((req) =>
        req.id === requestId ? { ...req, status } : req
      ),
      updatedAt: new Date().toISOString(),
    };
    await onSaveWarranty(updated);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Register Completed Project + Warranty List */}
      <div className="space-y-5 lg:col-span-5">
        <form
          onSubmit={handleCreateWarranty}
          className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#15803D]" />
            <h2 className="font-display text-base font-bold text-[#231F1D]">
              Register Completed Project Warranty
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="war-proj-select" className="block text-xs font-semibold text-[#5C524A]">
                Link Project (optional)
              </label>
              <select
                id="war-proj-select"
                value={projectId}
                onChange={(e) => handleSelectProject(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              >
                <option value="">Custom Completed Build</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="war-cust-select" className="block text-xs font-semibold text-[#5C524A]">
                Client Preset
              </label>
              <select
                id="war-cust-select"
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              >
                <option value="">Select Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="war-cust-name" className="block text-xs font-semibold text-[#5C524A]">
                Client Name *
              </label>
              <input
                id="war-cust-name"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nimal Perera"
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              />
            </div>
            <div>
              <label htmlFor="war-cust-phone" className="block text-xs font-semibold text-[#5C524A]">
                Client Phone
              </label>
              <input
                id="war-cust-phone"
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="077 412 8930"
                className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="war-title" className="block text-xs font-semibold text-[#5C524A]">
              Delivered Furniture / Project Title *
            </label>
            <input
              id="war-title"
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g., Master Bedroom Teak Wardrobe"
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="war-date" className="block text-xs font-semibold text-[#5C524A]">
                Completion Date
              </label>
              <input
                id="war-date"
                type="date"
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
                className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              />
            </div>
            <div>
              <label htmlFor="war-months" className="block text-xs font-semibold text-[#5C524A]">
                Warranty (Months)
              </label>
              <input
                id="war-months"
                type="number"
                min={1}
                max={120}
                value={warrantyMonthsRaw}
                onChange={(e) => setWarrantyMonthsRaw(e.target.value)}
                className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="war-terms" className="block text-xs font-semibold text-[#5C524A]">
              Coverage Terms
            </label>
            <textarea
              id="war-terms"
              rows={2}
              value={coverageTerms}
              onChange={(e) => setCoverageTerms(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] p-2.5 text-xs text-[#231F1D]"
            />
          </div>

          {formError && <p className="text-xs font-semibold text-[#B91C1C]">{formError}</p>}

          <button
            type="submit"
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#D97706] px-4 text-xs font-semibold text-white hover:bg-[#B45309]"
          >
            <Plus className="h-4 w-4" />
            <span>Save Warranty Record</span>
          </button>
        </form>

        {/* Warranty Records Directory */}
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-2.5">
          <h3 className="font-display text-sm font-bold text-[#231F1D]">
            Completed Projects Under Warranty ({warranties.length})
          </h3>
          {warranties.length === 0 ? (
            <p className="py-4 text-center text-xs text-[#5C524A]">No warranty records yet.</p>
          ) : (
            <ul className="space-y-2">
              {warranties.map((w) => {
                const info = getWarrantyStatus(w, todayIso);
                const selected = activeWarranty?.id === w.id;
                const statusColor =
                  info.status === 'active'
                    ? 'text-[#15803D]'
                    : info.status === 'expiring_soon'
                      ? 'text-[#B45309]'
                      : 'text-[#B91C1C]';
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(w.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-[#D97706] bg-[#FEF3C7]/45'
                          : 'border-[#EFE8DE] bg-[#FAF7F2] hover:border-[#D0C3B4]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#231F1D] truncate">
                            {w.projectTitle}
                          </p>
                          <p className="text-[11px] text-[#5C524A]">
                            {w.customerName} · {w.warrantyMonths} mos
                          </p>
                        </div>
                        <span className={`font-mono-num text-[11px] font-bold ${statusColor}`}>
                          {info.status === 'expired'
                            ? 'Expired'
                            : `${info.daysRemaining}d left`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#5C524A]">
                        Ends <span className="font-mono-num">{w.endDate}</span> ·{' '}
                        {info.openServiceCount} open ticket(s)
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Right: Selected Warranty Details & Service Requests */}
      <div className="lg:col-span-7">
        {!activeWarranty ? (
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-8 text-center text-sm text-[#5C524A]">
            Select a warranty record to manage after-sales service requests.
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFE8DE] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#B45309]">
                  {activeWarranty.customerName}
                  {activeWarranty.customerPhone ? ` · ${activeWarranty.customerPhone}` : ''}
                </p>
                <h3 className="font-display text-lg font-bold text-[#231F1D]">
                  {activeWarranty.projectTitle}
                </h3>
                <p className="mt-1 text-xs text-[#5C524A]">{activeWarranty.coverageTerms}</p>
                <p className="font-mono-num mt-1.5 text-xs font-semibold text-[#231F1D]">
                  Delivered: {activeWarranty.completionDate} · Coverage Ends:{' '}
                  {activeWarranty.endDate} ({activeWarranty.warrantyMonths} months)
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onDeleteWarranty(activeWarranty.id)}
                aria-label={`Delete warranty for ${activeWarranty.projectTitle}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#FCA5A5] bg-white px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            </div>

            {/* Log Service Request */}
            <form
              onSubmit={handleAddServiceRequest}
              className="rounded-xl border border-[#EFE8DE] bg-[#FAF7F2] p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#B45309]" />
                <h4 className="font-display text-sm font-bold text-[#231F1D]">
                  Log Service / Adjustment Request
                </h4>
              </div>

              <div>
                <label htmlFor="sr-issue" className="block text-xs font-semibold text-[#5C524A]">
                  Issue Summary *
                </label>
                <input
                  id="sr-issue"
                  type="text"
                  value={issueSummary}
                  onChange={(e) => setIssueSummary(e.target.value)}
                  placeholder="e.g., Hinge tension or sliding door alignment check"
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sr-tech" className="block text-xs font-semibold text-[#5C524A]">
                    Assigned Carpenter / Technician
                  </label>
                  <input
                    id="sr-tech"
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="e.g., Ruwan"
                    className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                  />
                </div>
                <div>
                  <label htmlFor="sr-date" className="block text-xs font-semibold text-[#5C524A]">
                    Scheduled Site Visit Date
                  </label>
                  <input
                    id="sr-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
                  />
                </div>
              </div>

              {reqError && <p className="text-xs font-semibold text-[#B91C1C]">{reqError}</p>}

              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-4 text-xs font-semibold text-white hover:bg-[#3A332E]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Service Ticket</span>
              </button>
            </form>

            {/* Service Request Queue */}
            <div className="space-y-2.5">
              <h4 className="font-display text-sm font-bold text-[#231F1D]">
                Service History ({activeWarranty.serviceRequests.length})
              </h4>
              {activeWarranty.serviceRequests.length === 0 ? (
                <p className="text-xs text-[#5C524A]">
                  No service tickets logged for this completed furniture piece.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {activeWarranty.serviceRequests.map((req) => (
                    <li
                      key={req.id}
                      className="rounded-xl border border-[#EFE8DE] bg-white p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#231F1D]">
                            {req.issueSummary}
                          </p>
                          <p className="text-[11px] text-[#5C524A]">
                            Reported <span className="font-mono-num">{req.reportedDate}</span> ·{' '}
                            Tech: {req.assignedTo || 'Unassigned'}
                            {req.scheduledDate ? ` · Visit ${req.scheduledDate}` : ''}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold ${
                            req.status === 'resolved'
                              ? 'text-[#15803D]'
                              : req.status === 'scheduled'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                          }`}
                        >
                          {req.status === 'resolved' && <CheckCircle2 className="h-3.5 w-3.5" />}
                          {SERVICE_STATUS_LABEL[req.status]}
                        </span>
                      </div>

                      {req.resolutionNotes && (
                        <p className="text-xs text-[#5C524A]">{req.resolutionNotes}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {(['open', 'scheduled', 'resolved'] as ServiceRequestStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void handleUpdateRequestStatus(req.id, st)}
                              className={`min-h-[30px] rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                                req.status === st
                                  ? 'border-[#231F1D] bg-[#231F1D] text-white'
                                  : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#5C524A] hover:border-[#D97706]'
                              }`}
                            >
                              {SERVICE_STATUS_LABEL[st]}
                            </button>
                          )
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
