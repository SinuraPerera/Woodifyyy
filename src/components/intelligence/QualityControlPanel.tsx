import React, { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardCheck, Plus, Printer, Trash2, XCircle } from 'lucide-react';
import type {
  JobScheduleItem,
  Project,
  QcCategory,
  QcCheckStatus,
  QualityInspection,
} from '../../types/karumate';
import {
  QC_CATEGORIES,
  createDefaultQcChecklistItems,
  summarizeQualityInspection,
} from '../../calculations/workshopIntelligence';
import { createId } from '../../hooks/useWorkshopStore';
import { useI18n } from '../../i18n/I18nContext';

interface QualityControlPanelProps {
  inspections: QualityInspection[];
  projects: Project[];
  draftJob: JobScheduleItem | null;
  onClearDraftJob: () => void;
  onSaveInspection: (inspection: QualityInspection) => Promise<void>;
  onDeleteInspection: (id: string) => Promise<void>;
}

const QC_CAT_LABELS: Record<QcCategory, string> = {
  measurements: 'Measurements',
  assembly: 'Assembly',
  finishing: 'Finishing',
  installation: 'Installation',
};

export const QualityControlPanel: React.FC<QualityControlPanelProps> = ({
  inspections,
  projects,
  draftJob,
  onClearDraftJob,
  onSaveInspection,
  onDeleteInspection,
}) => {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<string>(inspections[0]?.id ?? '');
  const [categoryFilter, setCategoryFilter] = useState<'all' | QcCategory>('all');

  // New inspection form
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newProjectId, setNewProjectId] = useState('');
  const [newInspector, setNewInspector] = useState('Ruwan');
  const [formError, setFormError] = useState('');

  // Custom checklist row addition
  const [customLabel, setCustomLabel] = useState('');
  const [customCategory, setCustomCategory] = useState<QcCategory>('measurements');
  const [customTolerance, setCustomTolerance] = useState('Visual check');

  useEffect(() => {
    if (draftJob) {
      const existing = inspections.find(
        (q) =>
          (draftJob.projectId && q.projectId === draftJob.projectId) ||
          q.jobTitle.toLowerCase() === draftJob.title.toLowerCase()
      );
      if (existing) {
        setSelectedId(existing.id);
      } else {
        setNewJobTitle(draftJob.title);
        setNewProjectId(draftJob.projectId ?? '');
        setNewInspector(draftJob.assignedTo.split('(')[0].trim() || 'Inspector');
      }
      onClearDraftJob();
    }
  }, [draftJob, inspections, onClearDraftJob]);

  const activeInspection = useMemo(
    () => inspections.find((q) => q.id === selectedId) ?? inspections[0] ?? null,
    [inspections, selectedId]
  );

  const summary = useMemo(
    () => (activeInspection ? summarizeQualityInspection(activeInspection.items) : null),
    [activeInspection]
  );

  const visibleItems = useMemo(() => {
    if (!activeInspection) return [];
    return categoryFilter === 'all'
      ? activeInspection.items
      : activeInspection.items.filter((it) => it.category === categoryFilter);
  }, [activeInspection, categoryFilter]);

  const handleCreateInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!newJobTitle.trim()) {
      setFormError(t('validation.requiredField'));
      return;
    }
    const now = new Date().toISOString();
    const record: QualityInspection = {
      id: createId('qc'),
      projectId: newProjectId || null,
      jobTitle: newJobTitle.trim(),
      inspectorName: newInspector.trim() || 'Workshop Lead',
      inspectionDate: now.slice(0, 10),
      overallStatus: 'in_progress',
      signOffNote: '',
      items: createDefaultQcChecklistItems(),
      createdAt: now,
      updatedAt: now,
    };
    await onSaveInspection(record);
    setSelectedId(record.id);
    setNewJobTitle('');
    setNewProjectId('');
  };

  const handleUpdateItemStatus = async (itemId: string, status: QcCheckStatus) => {
    if (!activeInspection) return;
    const nextItems = activeInspection.items.map((it) =>
      it.id === itemId ? { ...it, status } : it
    );
    const nextSummary = summarizeQualityInspection(nextItems);
    await onSaveInspection({
      ...activeInspection,
      items: nextItems,
      overallStatus: nextSummary.recommendedStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateItemNote = async (itemId: string, measuredNote: string) => {
    if (!activeInspection) return;
    const nextItems = activeInspection.items.map((it) =>
      it.id === itemId ? { ...it, measuredNote } : it
    );
    await onSaveInspection({
      ...activeInspection,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateSignOffNote = async (signOffNote: string) => {
    if (!activeInspection) return;
    await onSaveInspection({
      ...activeInspection,
      signOffNote,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddCustomCheckItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInspection || !customLabel.trim()) return;
    const nextItems = [
      ...activeInspection.items,
      {
        id: createId('qcitem'),
        category: customCategory,
        label: customLabel.trim(),
        toleranceHint: customTolerance.trim() || 'Workshop standard',
        status: 'pending' as const,
        measuredNote: '',
      },
    ];
    const nextSummary = summarizeQualityInspection(nextItems);
    await onSaveInspection({
      ...activeInspection,
      items: nextItems,
      overallStatus: nextSummary.recommendedStatus,
      updatedAt: new Date().toISOString(),
    });
    setCustomLabel('');
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Start New Inspection + Saved Inspection List */}
      <div className="space-y-5 lg:col-span-4">
        <form
          onSubmit={handleCreateInspection}
          className="no-print space-y-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-5"
        >
          <h3 className="font-display text-base font-bold text-[#231F1D]">
            New QC Inspection Sheet
          </h3>

          <div>
            <label htmlFor="qc-proj" className="block text-xs font-medium text-[#231F1D] mb-1">
              Project (Optional)
            </label>
            <select
              id="qc-proj"
              value={newProjectId}
              onChange={(e) => {
                const pid = e.target.value;
                setNewProjectId(pid);
                const proj = projects.find((p) => p.id === pid);
                if (proj) setNewJobTitle(proj.name);
              }}
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
            >
              <option value="">Custom Inspection</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="qc-title" className="block text-xs font-medium text-[#231F1D] mb-1">
              Furniture Piece / Job Name
            </label>
            <input
              id="qc-title"
              type="text"
              value={newJobTitle}
              onChange={(e) => setNewJobTitle(e.target.value)}
              placeholder="e.g. Master Bedroom Wardrobe"
              className="min-h-[42px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm"
            />
          </div>

          <div>
            <label htmlFor="qc-inspector" className="block text-xs font-medium text-[#231F1D] mb-1">
              Inspector / Lead Carpenter
            </label>
            <input
              id="qc-inspector"
              type="text"
              value={newInspector}
              onChange={(e) => setNewInspector(e.target.value)}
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
            <ClipboardCheck className="h-4 w-4" />
            <span>Start 12-Point QC Checklist</span>
          </button>
        </form>

        <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-3">
          <h4 className="font-display text-sm font-bold text-[#231F1D]">
            Saved Inspections ({inspections.length})
          </h4>
          {inspections.length === 0 ? (
            <p className="text-xs text-[#5C524A]">No inspections created yet.</p>
          ) : (
            <ul className="divide-y divide-[#EFE8DE]">
              {inspections.map((qc) => {
                const qcSum = summarizeQualityInspection(qc.items);
                const selected = activeInspection?.id === qc.id;
                return (
                  <li key={qc.id} className="flex items-center justify-between gap-2 py-2">
                    <button
                      type="button"
                      onClick={() => setSelectedId(qc.id)}
                      className={`min-w-0 flex-1 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        selected ? 'bg-[#FEF3C7]/60' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <p className="text-sm font-bold text-[#231F1D] truncate">{qc.jobTitle}</p>
                      <p className="font-mono-num text-xs text-[#5C524A]">
                        {qc.inspectorName} · {qcSum.passCount}/{qcSum.totalApplicable} passed ·{' '}
                        <span
                          className={
                            qcSum.recommendedStatus === 'passed'
                              ? 'font-semibold text-emerald-700'
                              : qcSum.recommendedStatus === 'rework_needed'
                                ? 'font-semibold text-red-700'
                                : 'text-[#B45309]'
                          }
                        >
                          {qcSum.recommendedStatus === 'passed'
                            ? 'Passed'
                            : qcSum.recommendedStatus === 'rework_needed'
                              ? 'Rework Needed'
                              : 'In Progress'}
                        </span>
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteInspection(qc.id)}
                      aria-label={`${t('common.delete')} ${qc.jobTitle}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Right: Active Inspection Checklist */}
      <section className="space-y-5 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-8">
        {!activeInspection || !summary ? (
          <p className="py-12 text-center text-sm text-[#5C524A]">
            Create or select an inspection sheet to begin verifying measurements, assembly, finishing, and installation.
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-bold text-[#231F1D]">
                    {activeInspection.jobTitle}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      summary.recommendedStatus === 'passed'
                        ? 'text-emerald-700'
                        : summary.recommendedStatus === 'rework_needed'
                          ? 'text-red-700'
                          : 'text-[#B45309]'
                    }`}
                  >
                    {summary.recommendedStatus === 'passed' && <Check className="h-4 w-4" />}
                    {summary.recommendedStatus === 'rework_needed' && <XCircle className="h-4 w-4" />}
                    <span>
                      {summary.recommendedStatus === 'passed'
                        ? 'QC Passed'
                        : summary.recommendedStatus === 'rework_needed'
                          ? 'Rework Required'
                          : 'Inspection In Progress'}
                    </span>
                  </span>
                </div>
                <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
                  Inspector: {activeInspection.inspectorName} · Date:{' '}
                  {activeInspection.inspectionDate} · Completion: {summary.completionPercent}%
                </p>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="no-print inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#FAF7F2] self-start"
              >
                <Printer className="h-4 w-4" />
                <span>Print QC Sheet</span>
              </button>
            </div>

            {/* 4-Stage Summary Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {summary.byCategory.map((cat) => (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() =>
                    setCategoryFilter((prev) => (prev === cat.category ? 'all' : cat.category))
                  }
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    categoryFilter === cat.category
                      ? 'border-[#D97706] bg-[#FEF3C7]/40'
                      : 'border-[#EFE8DE] bg-[#FAF7F2] hover:border-[#D0C3B4]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#231F1D]">
                    {QC_CAT_LABELS[cat.category]}
                  </p>
                  <p className="font-mono-num mt-1 text-sm font-bold text-[#4A2E17]">
                    {cat.passCount}/{cat.total - cat.naCount} Pass
                  </p>
                  {cat.failCount > 0 && (
                    <p className="text-[11px] font-semibold text-red-700">{cat.failCount} Fail</p>
                  )}
                </button>
              ))}
            </div>

            {/* Stage Segmented Filter */}
            <div className="no-print flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
                {(['all', ...QC_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`min-h-[32px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                      categoryFilter === cat ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                    }`}
                  >
                    {cat === 'all' ? 'All Stages' : QC_CAT_LABELS[cat]}
                  </button>
                ))}
              </div>
              <span className="font-mono-num text-xs text-[#5C524A]">
                {summary.passCount} Pass · {summary.failCount} Fail · {summary.pendingCount} Pending
              </span>
            </div>

            {/* Checklist Items */}
            <div className="divide-y divide-[#EFE8DE]">
              {visibleItems.map((item) => (
                <div key={item.id} className="py-3.5 space-y-2">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#231F1D]">{item.label}</p>
                      <p className="text-xs text-[#5C524A]">
                        {QC_CAT_LABELS[item.category]} · Tolerance: {item.toleranceHint}
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-1 shrink-0">
                      {(
                        [
                          { id: 'pending', label: 'Pending' },
                          { id: 'pass', label: 'Pass' },
                          { id: 'fail', label: 'Fail' },
                          { id: 'na', label: 'N/A' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => void handleUpdateItemStatus(item.id, opt.id)}
                          className={`min-h-[32px] rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                            item.status === opt.id
                              ? opt.id === 'pass'
                                ? 'bg-emerald-700 text-white'
                                : opt.id === 'fail'
                                  ? 'bg-red-700 text-white'
                                  : opt.id === 'na'
                                    ? 'bg-[#5C524A] text-white'
                                    : 'bg-[#231F1D] text-white'
                              : 'text-[#5C524A] hover:text-[#231F1D]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="text"
                    aria-label={`Inspection note for ${item.label}`}
                    value={item.measuredNote}
                    onChange={(e) => void handleUpdateItemNote(item.id, e.target.value)}
                    placeholder="Add measured reading or rework note (e.g. diagonal delta 1.0 mm)..."
                    className="min-h-[36px] w-full rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] px-3 text-xs text-[#231F1D]"
                  />
                </div>
              ))}
            </div>

            {/* Add Custom Checklist Check */}
            <form
              onSubmit={handleAddCustomCheckItem}
              className="no-print grid grid-cols-1 gap-2 border-t border-[#EFE8DE] pt-4 sm:grid-cols-6"
            >
              <select
                aria-label="Custom check stage"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as QcCategory)}
                className="min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs sm:col-span-1"
              >
                {QC_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {QC_CAT_LABELS[c]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                aria-label="Custom checkpoint description"
                value={customLabel}
                onChange={(e) => setCustomLabel(e.target.value)}
                placeholder="Add custom workshop check item..."
                className="min-h-[40px] rounded-xl border border-[#D0C3B4] px-3 text-xs sm:col-span-3"
              />
              <input
                type="text"
                aria-label="Custom tolerance hint"
                value={customTolerance}
                onChange={(e) => setCustomTolerance(e.target.value)}
                placeholder="Tolerance"
                className="min-h-[40px] rounded-xl border border-[#D0C3B4] px-2.5 text-xs sm:col-span-1"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#231F1D] px-3 text-xs font-semibold text-white hover:bg-[#3A332E] sm:col-span-1"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>

            {/* Sign-off Note */}
            <div className="border-t border-[#EFE8DE] pt-4">
              <label htmlFor="qc-signoff" className="block text-xs font-semibold text-[#231F1D] mb-1">
                Final QC Sign-Off & Customer Handover Notes
              </label>
              <textarea
                id="qc-signoff"
                rows={2}
                value={activeInspection.signOffNote}
                onChange={(e) => void handleUpdateSignOffNote(e.target.value)}
                placeholder="Record final delivery readiness or customer walkthrough sign-off..."
                className="w-full rounded-xl border border-[#D0C3B4] p-3 text-xs text-[#231F1D]"
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
};
