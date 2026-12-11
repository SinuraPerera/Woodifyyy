import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  Customer,
  JobPriority,
  JobScheduleItem,
  ProductionStage,
  Project,
} from '../../types/karumate';
import {
  PRODUCTION_STAGE_ORDER,
  analyzeWorkshopSchedule,
} from '../../calculations/workshopIntelligence';
import { createId } from '../../hooks/useWorkshopStore';
import { useI18n } from '../../i18n/I18nContext';

interface JobSchedulingPanelProps {
  jobs: JobScheduleItem[];
  projects: Project[];
  customers: Customer[];
  onSaveJob: (job: JobScheduleItem) => Promise<void>;
  onDeleteJob: (id: string) => Promise<void>;
  onStartQcForJob: (job: JobScheduleItem) => void;
}

const STAGE_LABELS: Record<ProductionStage, string> = {
  design: 'Design & Cut List',
  cutting: 'Panel Cutting',
  joinery: 'Joinery & Milling',
  assembly: 'Carcass Assembly',
  finishing: 'Sanding & Finishing',
  qc_ready: 'QC & Ready',
  delivered: 'Delivered',
};

export const JobSchedulingPanel: React.FC<JobSchedulingPanelProps> = ({
  jobs,
  projects,
  customers,
  onSaveJob,
  onDeleteJob,
  onStartQcForJob,
}) => {
  const { t } = useI18n();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c.name])), [customers]);

  const [stageFilter, setStageFilter] = useState<'all' | 'active' | ProductionStage>('active');

  // Create job form state
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [assignedTo, setAssignedTo] = useState('Ruwan (Lead Joiner)');
  const [stage, setStage] = useState<ProductionStage>('design');
  const [priority, setPriority] = useState<JobPriority>('normal');
  const [startDate, setStartDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(() =>
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
  );
  const [deliveryDate, setDeliveryDate] = useState(() =>
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [estHoursRaw, setEstHoursRaw] = useState('16');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const summary = useMemo(
    () => analyzeWorkshopSchedule(jobs, todayIso),
    [jobs, todayIso]
  );

  const filteredJobs = useMemo(() => {
    return summary.jobs.filter((row) => {
      if (stageFilter === 'all') return true;
      if (stageFilter === 'active') return row.job.stage !== 'delivered';
      return row.job.stage === stageFilter;
    });
  }, [summary.jobs, stageFilter]);

  const handleLinkProject = (id: string) => {
    setProjectId(id);
    const proj = projects.find((p) => p.id === id);
    if (proj) {
      setTitle(proj.name);
      if (proj.customerId) {
        const custName = customerMap.get(proj.customerId) ?? '';
        setCustomerName(custName);
      }
    }
  };

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim()) {
      setFormError(t('validation.requiredField'));
      return;
    }
    const estHours = Math.max(1, Number(estHoursRaw) || 1);
    const now = new Date().toISOString();

    await onSaveJob({
      id: createId('job'),
      projectId: projectId || null,
      title: title.trim(),
      customerName: customerName.trim() || 'Workshop Order',
      stage,
      priority,
      assignedTo: assignedTo.trim() || 'Workshop Bench',
      startDate,
      dueDate,
      deliveryDate,
      estimatedHours: estHours,
      loggedHours: 0,
      notes: notes.trim(),
      createdAt: now,
      updatedAt: now,
    });

    setTitle('');
    setProjectId('');
    setCustomerName('');
    setNotes('');
  };

  const handleChangeStage = async (job: JobScheduleItem, nextStage: ProductionStage) => {
    await onSaveJob({
      ...job,
      stage: nextStage,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleLogHours = async (job: JobScheduleItem, addHours: number) => {
    await onSaveJob({
      ...job,
      loggedHours: Math.max(0, Math.round((job.loggedHours + addHours) * 10) / 10),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Team & Bench Workload Summary */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DE] pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Workshop Workload & Deadlines
            </h3>
            <p className="text-xs text-[#5C524A]">
              Active remaining build hours distributed across carpenters & benches.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono-num text-xs">
            <span className="text-[#231F1D]">
              Active: <strong>{summary.activeCount}</strong>
            </span>
            <span className={summary.overdueCount > 0 ? 'font-bold text-red-700' : 'text-[#5C524A]'}>
              Overdue: {summary.overdueCount}
            </span>
            <span className={summary.dueSoonCount > 0 ? 'font-bold text-[#B45309]' : 'text-[#5C524A]'}>
              Due ≤3d: {summary.dueSoonCount}
            </span>
            <span className="text-[#231F1D]">
              Backlog: <strong>{summary.totalRemainingHours} hrs</strong>
            </span>
          </div>
        </div>

        {summary.workloadByAssignee.length === 0 ? (
          <p className="text-xs text-[#5C524A]">No active workshop jobs scheduled.</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {summary.workloadByAssignee.map((w) => {
              const barPct =
                summary.totalRemainingHours > 0
                  ? Math.min(100, Math.round((w.remainingHoursTotal / summary.totalRemainingHours) * 100))
                  : 0;
              return (
                <div key={w.assignee} className="space-y-1.5 rounded-xl bg-[#FAF7F2] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#231F1D] truncate">{w.assignee}</span>
                    <span className="font-mono-num text-xs font-semibold text-[#6B4423] shrink-0">
                      {w.remainingHoursTotal} hrs left
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5DDD2]">
                    <div
                      className={`h-full rounded-full ${
                        w.overdueCount > 0 ? 'bg-[#DC2626]' : 'bg-[#D97706]'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <p className="font-mono-num text-[11px] text-[#5C524A]">
                    {w.activeJobCount} active job(s)
                    {w.overdueCount > 0 ? ` · ${w.overdueCount} overdue` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Schedule New Production Job */}
        <form
          onSubmit={handleAddJob}
          className="space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-4 self-start"
        >
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            Schedule Workshop Job
          </h3>

          <div>
            <label htmlFor="job-project" className="block text-xs font-medium text-[#231F1D] mb-1">
              Link Existing Project (Opt.)
            </label>
            <select
              id="job-project"
              value={projectId}
              onChange={(e) => handleLinkProject(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
            >
              <option value="">Standalone Workshop Job</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="job-title" className="block text-xs font-medium text-[#231F1D] mb-1">
              Job Title
            </label>
            <input
              id="job-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Teak Study Desk & Bookshelf"
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="job-customer" className="block text-xs font-medium text-[#231F1D] mb-1">
                Customer
              </label>
              <input
                id="job-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name"
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="job-assignee" className="block text-xs font-medium text-[#231F1D] mb-1">
                Assigned To
              </label>
              <input
                id="job-assignee"
                type="text"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="job-stage" className="block text-xs font-medium text-[#231F1D] mb-1">
                Stage
              </label>
              <select
                id="job-stage"
                value={stage}
                onChange={(e) => setStage(e.target.value as ProductionStage)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2 text-xs"
              >
                {PRODUCTION_STAGE_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="job-priority" className="block text-xs font-medium text-[#231F1D] mb-1">
                Priority
              </label>
              <select
                id="job-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as JobPriority)}
                className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2 text-xs"
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label htmlFor="job-hours" className="block text-xs font-medium text-[#231F1D] mb-1">
                Est. Hours
              </label>
              <input
                id="job-hours"
                type="number"
                inputMode="decimal"
                value={estHoursRaw}
                onChange={(e) => setEstHoursRaw(e.target.value)}
                className="font-mono-num min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="job-start" className="block text-xs font-medium text-[#231F1D] mb-1">
                Start Date
              </label>
              <input
                id="job-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="job-due" className="block text-xs font-medium text-[#231F1D] mb-1">
                Finish Due
              </label>
              <input
                id="job-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="job-delivery" className="block text-xs font-medium text-[#231F1D] mb-1">
                Delivery
              </label>
              <input
                id="job-delivery"
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="job-notes" className="block text-xs font-medium text-[#231F1D] mb-1">
              Production Notes
            </label>
            <input
              id="job-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Hardware pending, customer delivery timing..."
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] px-4 text-sm font-semibold text-white hover:bg-[#B45309]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Scheduled Job</span>
          </button>
        </form>

        {/* Right: Production Timeline & Stage Controls */}
        <section className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#EFE8DE] pb-3">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Production Schedule ({filteredJobs.length})
            </h3>
            <div className="flex flex-wrap gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
              {(
                [
                  { id: 'active', label: 'Active' },
                  { id: 'all', label: 'All' },
                  { id: 'cutting', label: 'Cutting' },
                  { id: 'assembly', label: 'Assembly' },
                  { id: 'finishing', label: 'Finishing' },
                  { id: 'qc_ready', label: 'QC Ready' },
                  { id: 'delivered', label: 'Delivered' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStageFilter(tab.id)}
                  className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    stageFilter === tab.id
                      ? 'bg-[#231F1D] text-white'
                      : 'text-[#4A2E17] hover:text-[#231F1D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredJobs.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5C524A]">
              No scheduled jobs match this stage filter.
            </p>
          ) : (
            <div className="divide-y divide-[#EFE8DE]">
              {filteredJobs.map(({ job, urgency, daysUntilDue, stageProgressPercent }) => {
                const currentIdx = PRODUCTION_STAGE_ORDER.indexOf(job.stage);
                const nextStage =
                  currentIdx >= 0 && currentIdx < PRODUCTION_STAGE_ORDER.length - 1
                    ? PRODUCTION_STAGE_ORDER[currentIdx + 1]
                    : null;

                return (
                  <div key={job.id} className="py-4 space-y-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-[#231F1D]">{job.title}</h4>
                          {urgency === 'overdue' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>Overdue {Math.abs(daysUntilDue)}d</span>
                            </span>
                          )}
                          {urgency === 'due_soon' && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B45309]">
                              <CalendarClock className="h-3.5 w-3.5" />
                              <span>
                                {daysUntilDue === 0 ? 'Due today' : `Due in ${daysUntilDue}d`}
                              </span>
                            </span>
                          )}
                          {urgency === 'on_track' && (
                            <span className="text-xs font-medium text-emerald-700">
                              On track ({daysUntilDue}d left)
                            </span>
                          )}
                          {urgency === 'delivered' && (
                            <span className="text-xs font-semibold text-emerald-700">
                              Delivered
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-[#5C524A]">
                          {job.customerName} · {job.assignedTo} · Priority:{' '}
                          <strong className="capitalize text-[#231F1D]">{job.priority}</strong>
                        </p>
                        <div className="font-mono-num mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C524A]">
                          <span className="whitespace-nowrap">Due {job.dueDate}</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">Delivery {job.deliveryDate}</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">
                            Hours: {job.loggedHours}/{job.estimatedHours}h
                          </span>
                        </div>
                        {job.notes && <p className="mt-1 text-xs text-[#6B4423]">{job.notes}</p>}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`Production stage for ${job.title}`}
                          value={job.stage}
                          onChange={(e) =>
                            void handleChangeStage(job, e.target.value as ProductionStage)
                          }
                          className="min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-2.5 text-xs font-semibold text-[#231F1D]"
                        >
                          {PRODUCTION_STAGE_ORDER.map((st) => (
                            <option key={st} value={st}>
                              {STAGE_LABELS[st]}
                            </option>
                          ))}
                        </select>

                        {nextStage && (
                          <button
                            type="button"
                            onClick={() => void handleChangeStage(job, nextStage)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#231F1D] px-2.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
                          >
                            <span>Next: {STAGE_LABELS[nextStage].split(' ')[0]}</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleLogHours(job, 2)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D0C3B4] px-2.5 text-xs font-semibold text-[#231F1D] hover:bg-[#FAF7F2]"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>+2h</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onStartQcForJob(job)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D97706] bg-[#FEF3C7]/40 px-2.5 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          <span>QC Check</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void onDeleteJob(job.id)}
                          aria-label={`${t('common.delete')} ${job.title}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Stage Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-[#5C524A]">
                        <span>Stage: {STAGE_LABELS[job.stage]}</span>
                        <span className="font-mono-num">{stageProgressPercent}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8DE]">
                        <div
                          className="h-full rounded-full bg-[#D97706] transition-all"
                          style={{ width: `${stageProgressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
