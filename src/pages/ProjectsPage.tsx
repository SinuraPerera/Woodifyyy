import React, { useMemo, useState } from 'react';
import { FolderPlus, Pencil, Trash2, X } from 'lucide-react';
import type {
  CostEstimate,
  Customer,
  CutList,
  FurnitureType,
  MeasurementRecord,
  Project,
  ProjectStatus,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { formatCurrencyLkr, formatMeasure } from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface ProjectsPageProps {
  projects: Project[];
  customers: Customer[];
  measurements: MeasurementRecord[];
  cutLists: CutList[];
  costEstimates: CostEstimate[];
  selectedProjectId: string | null;
  openCreateModalOnMount?: boolean;
  onClearCreateModalFlag?: () => void;
  onSelectProject: (id: string | null) => void;
  onSaveProject: (project: Project) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onOpenCutList: (cutListId: string) => void;
  onOpenQuoteForProject: (projectId: string) => void;
}

const FURNITURE_TYPES: FurnitureType[] = ['wardrobe', 'bed', 'table', 'door', 'cupboard', 'custom'];
const PROJECT_STATUSES: ProjectStatus[] = ['inquiry', 'quoted', 'in_progress', 'completed'];

export const ProjectsPage: React.FC<ProjectsPageProps> = ({
  projects,
  customers,
  measurements,
  cutLists,
  costEstimates,
  selectedProjectId,
  openCreateModalOnMount,
  onClearCreateModalFlag,
  onSelectProject,
  onSaveProject,
  onDeleteProject,
  onOpenCutList,
  onOpenQuoteForProject,
}) => {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [showForm, setShowForm] = useState<boolean>(Boolean(openCreateModalOnMount));
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [furnitureType, setFurnitureType] = useState<FurnitureType>('wardrobe');
  const [status, setStatus] = useState<ProjectStatus>('inquiry');
  const [customerId, setCustomerId] = useState('');
  const [formError, setFormError] = useState('');

  React.useEffect(() => {
    if (openCreateModalOnMount) {
      openNewForm();
      onClearCreateModalFlag?.();
    }
  }, [openCreateModalOnMount, onClearCreateModalFlag]);

  const customerMap = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);

  const filteredProjects = useMemo(
    () =>
      statusFilter === 'all'
        ? projects
        : projects.filter((p) => p.status === statusFilter),
    [projects, statusFilter]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? filteredProjects[0] ?? null,
    [projects, selectedProjectId, filteredProjects]
  );

  const openNewForm = () => {
    setEditingProject(null);
    setName('');
    setDescription('');
    setFurnitureType('wardrobe');
    setStatus('inquiry');
    setCustomerId('');
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (p: Project) => {
    setEditingProject(p);
    setName(p.name);
    setDescription(p.description);
    setFurnitureType(p.furnitureType);
    setStatus(p.status);
    setCustomerId(p.customerId ?? '');
    setFormError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError(t('validation.requiredField'));
      return;
    }
    const now = new Date().toISOString();
    const record: Project = {
      id: editingProject?.id ?? createId('proj'),
      name: name.trim(),
      description: description.trim(),
      furnitureType,
      status,
      customerId: customerId || null,
      createdAt: editingProject?.createdAt ?? now,
      updatedAt: now,
    };
    await onSaveProject(record);
    onSelectProject(record.id);
    setShowForm(false);
  };

  const linkedMeasurements = activeProject
    ? measurements.filter((m) => m.projectId === activeProject.id)
    : [];
  const linkedCutLists = activeProject
    ? cutLists.filter((c) => c.projectId === activeProject.id)
    : [];
  const linkedQuotes = activeProject
    ? costEstimates.filter((q) => q.projectId === activeProject.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('projects.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('projects.subtitle')}</p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#D97706] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] self-start"
        >
          <FolderPlus className="h-4 w-4" />
          <span>{t('projects.new')}</span>
        </button>
      </div>

      {/* Status Filter Bar */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1 w-fit">
        {(['all', ...PROJECT_STATUSES] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              statusFilter === st
                ? 'bg-[#231F1D] text-white'
                : 'text-[#4A2E17] hover:text-[#231F1D]'
            }`}
          >
            {st === 'all' ? t('projects.filter.all') : t(`projects.status.${st}`)}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Project List */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-4 lg:col-span-5">
          {filteredProjects.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#5C524A]">{t('dashboard.emptyProjects')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#EFE8DE]">
              {filteredProjects.map((proj) => {
                const cust = proj.customerId ? customerMap.get(proj.customerId) : undefined;
                const isSelected = activeProject?.id === proj.id;
                return (
                  <li key={proj.id}>
                    <button
                      type="button"
                      onClick={() => onSelectProject(proj.id)}
                      className={`w-full rounded-xl p-3 text-left transition-colors ${
                        isSelected ? 'bg-[#FEF3C7]/60' : 'hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <p className="text-sm font-bold text-[#231F1D]">{proj.name}</p>
                      <p className="mt-0.5 text-xs text-[#5C524A]">
                        {t(`projects.furniture.${proj.furnitureType}`)}
                        {cust ? ` · ${cust.name}` : ''} · {t(`projects.status.${proj.status}`)}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Active Project Workspace Detail */}
        <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
          {!activeProject ? (
            <p className="py-10 text-center text-sm text-[#5C524A]">{t('dashboard.emptyProjects')}</p>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-[#B45309]">
                    {t(`projects.furniture.${activeProject.furnitureType}`)} ·{' '}
                    {t(`projects.status.${activeProject.status}`)}
                  </p>
                  <h3 className="font-display mt-1 text-xl font-bold text-[#231F1D]">
                    {activeProject.name}
                  </h3>
                  {activeProject.description && (
                    <p className="mt-1.5 text-sm text-[#5C524A]">{activeProject.description}</p>
                  )}
                  {activeProject.customerId && customerMap.get(activeProject.customerId) && (
                    <p className="mt-2 text-xs font-medium text-[#4A2E17]">
                      Customer: {customerMap.get(activeProject.customerId)?.name} (
                      {customerMap.get(activeProject.customerId)?.phone})
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditForm(activeProject)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D0C3B4] px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t('common.edit')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteProject(activeProject.id)}
                    aria-label={`${t('common.delete')} ${activeProject.name}`}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#E5DDD2] text-[#5C524A] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Linked Measurements */}
              <div>
                <h4 className="font-display text-sm font-bold text-[#231F1D] mb-2">
                  Linked Measurements ({linkedMeasurements.length})
                </h4>
                {linkedMeasurements.length === 0 ? (
                  <p className="text-xs text-[#5C524A]">
                    No measurements attached to this project yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {linkedMeasurements.map((m) => (
                      <li
                        key={m.id}
                        className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-[#231F1D]">{m.label}</span>
                        <span className="font-mono-num text-[#5C524A]">
                          {m.lengthInput !== null ? formatMeasure(m.lengthInput, 2) : '—'} ×{' '}
                          {m.widthInput !== null ? formatMeasure(m.widthInput, 2) : '—'}
                          {m.heightInput !== null ? ` × ${formatMeasure(m.heightInput, 2)}` : ''}{' '}
                          {m.inputUnit}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Linked Cut Lists */}
              <div>
                <h4 className="font-display text-sm font-bold text-[#231F1D] mb-2">
                  Linked Cut Lists ({linkedCutLists.length})
                </h4>
                {linkedCutLists.length === 0 ? (
                  <p className="text-xs text-[#5C524A]">No cut lists attached yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {linkedCutLists.map((list) => (
                      <li key={list.id}>
                        <button
                          type="button"
                          onClick={() => onOpenCutList(list.id)}
                          className="flex w-full items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs hover:bg-[#F3ECE2]"
                        >
                          <span className="font-semibold text-[#231F1D]">{list.title}</span>
                          <span className="font-mono-num font-semibold text-[#B45309]">
                            {list.parts.reduce((s, p) => s + p.quantity, 0)} parts →
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Linked Quotations */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-display text-sm font-bold text-[#231F1D]">
                    Saved LKR Quotations ({linkedQuotes.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => onOpenQuoteForProject(activeProject.id)}
                    className="text-xs font-semibold text-[#B45309] hover:underline"
                  >
                    + Create Quote
                  </button>
                </div>
                {linkedQuotes.length === 0 ? (
                  <p className="text-xs text-[#5C524A]">No quotations saved for this project yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {linkedQuotes.map((q) => (
                      <li
                        key={q.id}
                        className="flex items-center justify-between rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs"
                      >
                        <span className="font-semibold text-[#231F1D]">{q.title}</span>
                        <span className="font-mono-num font-bold text-[#4A2E17]">
                          {formatCurrencyLkr(q.finalQuotationLkr)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Create / Edit Project Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t('projects.new')}
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-[#E5DDD2] bg-white p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#231F1D]">
                {editingProject ? t('common.edit') : t('projects.new')}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-[#F3ECE2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="proj-name" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('projects.name')}
              </label>
              <input
                id="proj-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Teak Master Wardrobe"
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3.5 text-sm text-[#231F1D]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="proj-type" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('projects.furnitureType')}
                </label>
                <select
                  id="proj-type"
                  value={furnitureType}
                  onChange={(e) => setFurnitureType(e.target.value as FurnitureType)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
                >
                  {FURNITURE_TYPES.map((ft) => (
                    <option key={ft} value={ft}>
                      {t(`projects.furniture.${ft}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="proj-status" className="block text-sm font-medium text-[#231F1D] mb-1">
                  {t('projects.status')}
                </label>
                <select
                  id="proj-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
                >
                  {PROJECT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t(`projects.status.${st}`)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="proj-customer" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('projects.customer')}
              </label>
              <select
                id="proj-customer"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
              >
                <option value="">{t('projects.noCustomer')}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proj-desc" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('projects.description')}
              </label>
              <textarea
                id="proj-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[#D0C3B4] p-3 text-sm text-[#231F1D]"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[44px] rounded-xl border border-[#D0C3B4] px-4 text-sm font-semibold text-[#231F1D]"
              >
                {t('projects.cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#D97706] px-5 text-sm font-semibold text-white hover:bg-[#B45309]"
              >
                {t('projects.save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
