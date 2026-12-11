import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Users,
} from 'lucide-react';
import type {
  Customer,
  InvoiceRecord,
  JobScheduleItem,
  Project,
  QualityInspection,
  WarrantyRecord,
  WorkshopSettings,
} from '../../types/karumate';
import {
  addMonthsIso,
  buildCustomerPortalSnapshot,
  buildProjectUpdateWhatsAppMessage,
  buildWhatsAppShareUrl,
  encodePortalSnapshotToken,
} from '../../calculations/businessManagement';
import { createId } from '../../hooks/useWorkshopStore';
import { StandalonePortalView } from './StandalonePortalView';

interface CustomerPortalPanelProps {
  settings: WorkshopSettings;
  customers: Customer[];
  projects: Project[];
  jobSchedules: JobScheduleItem[];
  qualityInspections: QualityInspection[];
  invoices: InvoiceRecord[];
  warranties: WarrantyRecord[];
  onSaveWarranty: (warranty: WarrantyRecord) => Promise<void>;
}

export const CustomerPortalPanel: React.FC<CustomerPortalPanelProps> = ({
  settings,
  customers,
  projects,
  jobSchedules,
  qualityInspections,
  invoices,
  warranties,
  onSaveWarranty,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id ?? '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [fullScreenPreview, setFullScreenPreview] = useState(false);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? customers[0] ?? null,
    [customers, selectedCustomerId]
  );

  const snapshot = useMemo(() => {
    if (!selectedCustomer) return null;
    return buildCustomerPortalSnapshot({
      workshopName: settings.workshopName,
      workshopPhone: settings.workshopPhone,
      customer: selectedCustomer,
      projects,
      jobSchedules,
      qualityInspections,
      invoices,
      warranties,
    });
  }, [
    settings.workshopName,
    settings.workshopPhone,
    selectedCustomer,
    projects,
    jobSchedules,
    qualityInspections,
    invoices,
    warranties,
  ]);

  const portalUrl = useMemo(() => {
    if (!snapshot) return '';
    const token = encodePortalSnapshotToken(snapshot);
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://karumate.app';
    return `${origin}/?portal=${token}`;
  }, [snapshot]);

  const whatsAppPortalUrl = useMemo(() => {
    if (!snapshot || !selectedCustomer) return 'https://wa.me/';
    const primaryProject = projects.find((p) => p.customerId === selectedCustomer.id);
    const primaryJob = primaryProject
      ? jobSchedules.find((j) => j.projectId === primaryProject.id)
      : undefined;
    const totalBalance = snapshot.invoices.reduce((s, inv) => s + inv.balanceDueLkr, 0);
    const msg = buildProjectUpdateWhatsAppMessage({
      workshopName: settings.workshopName,
      customerName: selectedCustomer.name,
      projectName: primaryProject?.name ?? 'Furniture Order',
      stage: primaryJob?.stage ?? 'cutting',
      deliveryDate: primaryJob?.deliveryDate ?? '',
      balanceDueLkr: totalBalance,
      portalUrl,
    });
    return buildWhatsAppShareUrl(selectedCustomer.phone, msg);
  }, [
    snapshot,
    selectedCustomer,
    projects,
    jobSchedules,
    settings.workshopName,
    portalUrl,
  ]);

  const handleCopyPortalLink = async () => {
    if (!portalUrl) return;
    try {
      await navigator.clipboard.writeText(portalUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard blocked in restricted sandbox — input field remains selectable
    }
  };

  const handlePortalServiceSubmit = async (projectTitle: string, issueSummary: string) => {
    if (!selectedCustomer) return;
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();

    const existing =
      warranties.find(
        (w) =>
          w.customerId === selectedCustomer.id &&
          w.projectTitle.toLowerCase() === projectTitle.toLowerCase()
      ) ?? warranties.find((w) => w.customerId === selectedCustomer.id);

    const newTicket = {
      id: createId('sr'),
      reportedDate: todayIso,
      issueSummary,
      assignedTo: 'Workshop Lead',
      scheduledDate: '',
      status: 'open' as const,
      resolutionNotes: 'Submitted via Customer Portal',
    };

    if (existing) {
      await onSaveWarranty({
        ...existing,
        serviceRequests: [newTicket, ...existing.serviceRequests],
        updatedAt: nowIso,
      });
    } else {
      await onSaveWarranty({
        id: createId('war'),
        projectId: null,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.name,
        customerPhone: selectedCustomer.phone,
        projectTitle,
        completionDate: todayIso,
        warrantyMonths: 12,
        endDate: addMonthsIso(todayIso, 12),
        coverageTerms: '12-month standard joinery & hardware alignment warranty.',
        serviceRequests: [newTicket],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  };

  if (fullScreenPreview && snapshot) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-[#FAF7F2]">
        <StandalonePortalView
          snapshot={snapshot}
          onExit={() => setFullScreenPreview(false)}
          onSubmitServiceRequest={handlePortalServiceSubmit}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="portal-customer-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#5C524A]"
            >
              <Users className="h-3.5 w-3.5 text-[#B45309]" />
              <span>Select Client to Preview & Share Live Portal</span>
            </label>
            <select
              id="portal-customer-select"
              value={selectedCustomer?.id ?? ''}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="min-h-[44px] w-full max-w-md rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm font-medium text-[#231F1D]"
            >
              {customers.length === 0 ? (
                <option value="">No customers added yet</option>
              ) : (
                customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))
              )}
            </select>
          </div>

          {snapshot && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setFullScreenPreview(true)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-4 text-xs font-semibold text-white hover:bg-[#3A332E] whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Customer View</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyPortalLink()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-4 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
                    <span>Portal Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Shareable Link</span>
                  </>
                )}
              </button>
              <a
                href={whatsAppPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Send Portal on WhatsApp</span>
              </a>
            </div>
          )}
        </div>

        {portalUrl && (
          <div className="rounded-xl border border-[#EFE8DE] bg-[#FAF7F2] p-3">
            <label htmlFor="portal-share-url" className="block text-[11px] font-semibold text-[#5C524A]">
              Portable Client Portal URL (opens read-only client status without internal workshop costs)
            </label>
            <input
              id="portal-share-url"
              type="text"
              readOnly
              value={portalUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="font-mono-num mt-1 w-full rounded-lg border border-[#E5DDD2] bg-white px-3 py-1.5 text-xs text-[#231F1D]"
            />
          </div>
        )}
      </div>

      {/* Embedded Live Customer Portal Preview */}
      {!snapshot ? (
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-8 text-center text-sm text-[#5C524A]">
          Add a customer in Workshop or Projects to generate their Client Portal view.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border-2 border-[#D0C3B4] shadow-sm">
          <StandalonePortalView
            snapshot={snapshot}
            onSubmitServiceRequest={handlePortalServiceSubmit}
          />
        </div>
      )}
    </div>
  );
};
