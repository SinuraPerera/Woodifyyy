import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  MessageCircle,
  Phone,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { CustomerPortalSnapshot, InvoiceStatus } from '../../types/karumate';
import { buildWhatsAppShareUrl } from '../../calculations/businessManagement';
import { formatCurrencyLkr } from '../../calculations/units';

interface StandalonePortalViewProps {
  snapshot: CustomerPortalSnapshot;
  isStandaloneUrl?: boolean;
  onExit?: () => void;
  onSubmitServiceRequest?: (projectTitle: string, issueSummary: string) => Promise<void>;
}

const PORTAL_INV_STATUS_LABEL: Record<InvoiceStatus, string> = {
  unpaid: 'Unpaid',
  deposit_paid: 'Deposit Paid',
  partial: 'Instalment Paid',
  paid: 'Settled in Full',
  overdue: 'Overdue',
};

const PORTAL_INV_STATUS_COLOR: Record<InvoiceStatus, string> = {
  unpaid: 'text-[#6B4423]',
  deposit_paid: 'text-[#1D4ED8]',
  partial: 'text-[#B45309]',
  paid: 'text-[#15803D]',
  overdue: 'text-[#B91C1C]',
};

export const StandalonePortalView: React.FC<StandalonePortalViewProps> = ({
  snapshot,
  isStandaloneUrl = false,
  onExit,
  onSubmitServiceRequest,
}) => {
  const [issueProject, setIssueProject] = useState(
    snapshot.warranties[0]?.projectTitle ?? snapshot.projects[0]?.name ?? 'Completed Furniture'
  );
  const [issueText, setIssueText] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState('');
  const [issueError, setIssueError] = useState('');

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueText.trim()) {
      setIssueError('Please describe the adjustment or service needed.');
      return;
    }
    setIssueError('');
    if (onSubmitServiceRequest) {
      await onSubmitServiceRequest(issueProject, issueText.trim());
      setIssueText('');
      setSubmittedNotice('Service request logged to workshop warranty queue.');
    } else {
      setSubmittedNotice('Message ready — tap Send via WhatsApp below to notify the workshop.');
    }
  };

  const serviceWaUrl = buildWhatsAppShareUrl(
    snapshot.workshopPhone,
    `Hello ${snapshot.workshopName},\nCustomer: ${snapshot.customerName}\nService Request for *${issueProject}*:\n${
      issueText.trim() || 'Requesting scheduled inspection / adjustment.'
    }`
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#231F1D]">
      <header className="border-b border-[#E5DDD2] bg-[#231F1D] text-[#FAF7F2]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D97706] font-display text-lg font-extrabold text-white">
              K
            </div>
            <div>
              <p className="font-display text-base font-bold text-white">
                {snapshot.workshopName}
              </p>
              <p className="text-xs text-[#C4B7A6]">
                Customer Project Portal · Updated {snapshot.generatedAt}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {snapshot.workshopPhone && (
              <a
                href={`tel:${snapshot.workshopPhone.replace(/\s+/g, '')}`}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#4D443D] bg-[#2E2825] px-3 text-xs font-semibold text-[#FAF7F2] hover:bg-[#3A332E] whitespace-nowrap"
              >
                <Phone className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span className="font-mono-num">{snapshot.workshopPhone}</span>
              </a>
            )}
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#D97706] px-3.5 text-xs font-semibold text-white hover:bg-[#B45309] whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>{isStandaloneUrl ? 'Open Workshop App' : 'Back to Workshop'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Customer greeting banner */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#B45309]">
            Client Status Summary
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold text-[#231F1D]">
            Welcome, {snapshot.customerName}
          </h1>
          <p className="mt-1 text-sm text-[#5C524A]">
            Track your active furniture builds, delivery dates, payment balances, and warranty coverage in one view.
          </p>
        </section>

        {/* Active Projects & Production Stage Progress */}
        <section className="space-y-3" aria-labelledby="portal-projects-heading">
          <h2 id="portal-projects-heading" className="font-display text-base font-bold text-[#231F1D]">
            Project Build Progress ({snapshot.projects.length})
          </h2>
          {snapshot.projects.length === 0 ? (
            <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 text-sm text-[#5C524A]">
              No active workshop builds assigned yet.
            </div>
          ) : (
            <div className="space-y-3">
              {snapshot.projects.map((proj, idx) => (
                <article
                  key={`${proj.name}-${idx}`}
                  className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#231F1D]">
                        {proj.name}
                      </h3>
                      <p className="text-xs font-semibold text-[#B45309]">
                        Current Stage: {proj.stageLabel}
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-[#231F1D]">
                      {proj.progressPercent}% Complete
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EFE8DE]">
                    <div
                      className="h-full rounded-full bg-[#D97706] transition-all"
                      style={{ width: `${Math.min(100, Math.max(5, proj.progressPercent))}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-[#5C524A]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#8A7D70]" />
                      Estimated Delivery:{' '}
                      <strong className="font-mono-num text-[#231F1D]">{proj.deliveryDate}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                      Quality Control:{' '}
                      <strong className="text-[#231F1D]">{proj.qcStatusLabel}</strong>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Invoices & Payment Summary */}
        <section className="space-y-3" aria-labelledby="portal-invoices-heading">
          <h2 id="portal-invoices-heading" className="font-display text-base font-bold text-[#231F1D]">
            Invoices & Payments ({snapshot.invoices.length})
          </h2>
          {snapshot.invoices.length === 0 ? (
            <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 text-sm text-[#5C524A]">
              No invoices issued yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {snapshot.invoices.map((inv) => (
                <article
                  key={inv.invoiceNumber}
                  className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono-num text-xs font-semibold text-[#5C524A]">
                        {inv.invoiceNumber}
                      </p>
                      <h3 className="font-display text-sm font-bold text-[#231F1D]">
                        {inv.title}
                      </h3>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-bold ${
                        PORTAL_INV_STATUS_COLOR[inv.status]
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {PORTAL_INV_STATUS_LABEL[inv.status]}
                    </span>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 border-t border-[#EFE8DE] pt-3 text-xs">
                    <div>
                      <dt className="text-[#5C524A]">Total</dt>
                      <dd className="font-mono-num font-bold text-[#231F1D]">
                        {formatCurrencyLkr(inv.totalLkr)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#5C524A]">Paid</dt>
                      <dd className="font-mono-num font-bold text-[#15803D]">
                        {formatCurrencyLkr(inv.paidLkr)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#5C524A]">Balance</dt>
                      <dd className="font-mono-num font-bold text-[#B45309]">
                        {formatCurrencyLkr(inv.balanceDueLkr)}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Warranty & Service Requests */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#15803D]" />
              <h2 className="font-display text-base font-bold text-[#231F1D]">
                Warranty Coverage ({snapshot.warranties.length})
              </h2>
            </div>
            {snapshot.warranties.length === 0 ? (
              <p className="text-sm text-[#5C524A]">
                Warranty certificates appear here once a furniture project is completed.
              </p>
            ) : (
              <div className="space-y-3">
                {snapshot.warranties.map((w, i) => (
                  <div
                    key={`${w.projectTitle}-${i}`}
                    className="rounded-xl border border-[#EFE8DE] bg-[#FAF7F2] p-3.5 space-y-1"
                  >
                    <p className="text-sm font-bold text-[#231F1D]">{w.projectTitle}</p>
                    <p className="text-xs text-[#5C524A]">{w.coverageTerms}</p>
                    <p className="font-mono-num text-xs font-semibold text-[#15803D]">
                      Valid until {w.endDate} · {w.openRequests} open service ticket(s)
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleRequestSubmit}
            className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-[#B45309]" />
              <h2 className="font-display text-base font-bold text-[#231F1D]">
                Request After-Sales Service
              </h2>
            </div>

            <div>
              <label
                htmlFor="portal-service-project"
                className="block text-xs font-semibold text-[#5C524A]"
              >
                Furniture Piece / Project
              </label>
              <input
                id="portal-service-project"
                type="text"
                value={issueProject}
                onChange={(e) => setIssueProject(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-sm text-[#231F1D]"
              />
            </div>

            <div>
              <label
                htmlFor="portal-service-issue"
                className="block text-xs font-semibold text-[#5C524A]"
              >
                Describe Adjustment or Issue
              </label>
              <textarea
                id="portal-service-issue"
                rows={3}
                value={issueText}
                onChange={(e) => setIssueText(e.target.value)}
                placeholder="e.g., Soft-close hinge alignment on left door..."
                className="mt-1 w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] p-3 text-sm text-[#231F1D]"
              />
            </div>

            {issueError && <p className="text-xs font-semibold text-[#B91C1C]">{issueError}</p>}
            {submittedNotice && (
              <p className="text-xs font-semibold text-[#15803D]">{submittedNotice}</p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#D97706] px-4 text-xs font-semibold text-white hover:bg-[#B45309] whitespace-nowrap"
              >
                Submit Service Request
              </button>
              <a
                href={serviceWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#15803D] bg-[#ECFDF5] px-4 text-xs font-semibold text-[#15803D] hover:bg-[#D1FAE5] whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Send via WhatsApp</span>
              </a>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
};
