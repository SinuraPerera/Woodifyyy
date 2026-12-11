import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Box,
  Camera,
  ClipboardList,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Mic,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Wand2,
  WifiOff,
} from 'lucide-react';
import type {
  AiFurnitureComponent,
  AiFurnitureEstimate,
  AiInnovationSubTab,
  AppTab,
  CostEstimate,
  CutList,
  GrainLock,
  InventoryItem,
  LanguageCode,
  LengthUnit,
  MaterialCategory,
  MaterialPreset,
  Project,
  StudioSpec,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { createId } from '../hooks/useWorkshopStore';
import { NumericUnitInput } from '../components/NumericUnitInput';
import { SinhalaVoiceAssistantPanel } from '../components/innovation/SinhalaVoiceAssistantPanel';
import { AiDesignAssistantPanel } from '../components/innovation/AiDesignAssistantPanel';
import { ArFurniturePlacementPanel } from '../components/innovation/ArFurniturePlacementPanel';
import { WorkshopConsultantPanel } from '../components/innovation/WorkshopConsultantPanel';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_BYTES,
  convertAiComponentsToCutParts,
} from '../utils/furnitureEstimate';
import {
  LENGTH_UNITS,
  formatMeasure,
  fromMm,
  parseStrictPositiveNumber,
  toMm,
} from '../calculations/units';

interface AssistantPageProps {
  language: LanguageCode;
  defaultUnit: LengthUnit;
  defaultWastage: number;
  presets: MaterialPreset[];
  projects: Project[];
  cutLists: CutList[];
  inventory: InventoryItem[];
  costEstimates: CostEstimate[];
  initialSubTab?: AiInnovationSubTab | null;
  onClearInitialSubTab?: () => void;
  onImportToCutList: (cutList: CutList) => Promise<void>;
  onImportToOptimizer: (cutList: CutList) => void;
  onOpenInDesignStudio: (spec: StudioSpec) => void;
  onOpenTool: (tab: AppTab) => void;
}

const MATERIAL_CATEGORIES: MaterialCategory[] = [
  'plywood',
  'mdf',
  'melamine',
  'timber',
  'other',
];

export const AssistantPage: React.FC<AssistantPageProps> = ({
  language,
  defaultUnit,
  defaultWastage,
  presets,
  projects,
  cutLists,
  inventory,
  costEstimates,
  initialSubTab,
  onClearInitialSubTab,
  onImportToCutList,
  onImportToOptimizer,
  onOpenInDesignStudio,
  onOpenTool,
}) => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSubTab, setActiveSubTab] = useState<AiInnovationSubTab>(
    initialSubTab ?? 'scanner'
  );
  const [arDraftSpec, setArDraftSpec] = useState<StudioSpec | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
      onClearInitialSubTab?.();
    }
  }, [initialSubTab, onClearInitialSubTab]);

  const [displayUnit, setDisplayUnit] = useState<LengthUnit>(defaultUnit);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string>('');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [imageMimeType, setImageMimeType] = useState<string>('');
  const [imageFileName, setImageFileName] = useState<string>('');

  const [knownLengthRaw, setKnownLengthRaw] = useState('');
  const [knownWidthRaw, setKnownWidthRaw] = useState('');
  const [knownHeightRaw, setKnownHeightRaw] = useState('');
  const [notes, setNotes] = useState('');

  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [estimate, setEstimate] = useState<AiFurnitureEstimate | null>(null);
  const [editableComponents, setEditableComponents] = useState<AiFurnitureComponent[]>([]);

  const handleFileSelected = (file: File | undefined) => {
    setErrorMsg('');
    if (!file) return;

    const normalizedType = file.type.toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      setErrorMsg(t('assistant.errorFormat'));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMsg(t('assistant.errorSize'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setErrorMsg(t('assistant.errorRead'));
        return;
      }
      setImagePreviewUrl(result);
      setImageBase64(result);
      setImageMimeType(normalizedType);
      setImageFileName(file.name);
      setEstimate(null);
      setEditableComponents([]);
    };
    reader.onerror = () => {
      setErrorMsg(t('assistant.errorRead'));
    };
    reader.readAsDataURL(file);
  };

  const handleResetPhoto = () => {
    setImagePreviewUrl('');
    setImageBase64('');
    setImageMimeType('');
    setImageFileName('');
    setEstimate(null);
    setEditableComponents([]);
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!imageBase64 || !imageMimeType) {
      setErrorMsg(t('assistant.errorNoPhoto'));
      return;
    }

    if (!isOnline) {
      setErrorMsg(t('assistant.offlineNotice'));
      return;
    }

    const lenParsed = knownLengthRaw.trim() ? parseStrictPositiveNumber(knownLengthRaw) : null;
    const widParsed = knownWidthRaw.trim() ? parseStrictPositiveNumber(knownWidthRaw) : null;
    const hgtParsed = knownHeightRaw.trim() ? parseStrictPositiveNumber(knownHeightRaw) : null;

    if (
      (knownLengthRaw.trim() && lenParsed === null) ||
      (knownWidthRaw.trim() && widParsed === null) ||
      (knownHeightRaw.trim() && hgtParsed === null)
    ) {
      setErrorMsg(t('validation.positiveLength'));
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/furniture-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64,
          mimeType: imageMimeType,
          notes: notes.trim(),
          preferredUnit: displayUnit,
          knownLengthMm: lenParsed !== null ? toMm(lenParsed, displayUnit) : null,
          knownWidthMm: widParsed !== null ? toMm(widParsed, displayUnit) : null,
          knownHeightMm: hgtParsed !== null ? toMm(hgtParsed, displayUnit) : null,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (AiFurnitureEstimate & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok || !data || !('components' in data)) {
        const message =
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : t('assistant.errorFailed');
        setErrorMsg(message);
        return;
      }

      setEstimate(data);
      setEditableComponents(data.components);
    } catch {
      setErrorMsg(t('assistant.errorNetwork'));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleComponentChange = (
    id: string,
    patch: Partial<AiFurnitureComponent>
  ) => {
    setEditableComponents((prev) =>
      prev.map((comp) => (comp.id === id ? { ...comp, ...patch } : comp))
    );
  };

  const handleAddBlankComponent = () => {
    setEditableComponents((prev) => [
      ...prev,
      {
        id: createId('ai-comp'),
        name: 'Custom Component',
        lengthMm: 600,
        widthMm: 400,
        thicknessMm: 18,
        quantity: 1,
        materialCategory: 'plywood',
        grainLock: 'none',
        notes: 'Added manually — verify dimensions',
      },
    ]);
  };

  const handleRemoveComponent = (id: string) => {
    setEditableComponents((prev) => prev.filter((c) => c.id !== id));
  };

  const buildDraftCutList = (sheetOnly = false): CutList => {
    const sourceComponents = sheetOnly
      ? editableComponents.filter((c) => c.materialCategory !== 'timber' && c.materialCategory !== 'hardware')
      : editableComponents;
    const finalComponents = sourceComponents.length > 0 ? sourceComponents : editableComponents;
    const now = new Date().toISOString();
    return {
      id: createId('cut'),
      projectId: null,
      title: `${estimate?.furnitureName ?? 'Furniture'} (AI Estimate — Verify)`,
      wastagePercent: defaultWastage,
      parts: convertAiComponentsToCutParts(finalComponents, displayUnit, presets, createId),
      createdAt: now,
      updatedAt: now,
    };
  };

  const totalEstimatedPieces = useMemo(
    () => editableComponents.reduce((sum, c) => sum + c.quantity, 0),
    [editableComponents]
  );

  const formatInDisplayUnit = (mm: number, decimals = 1) => {
    const val = fromMm(mm, displayUnit);
    const maxDec = displayUnit === 'mm' ? 1 : displayUnit === 'cm' ? 1 : Math.max(decimals, 2);
    return `${formatMeasure(val, maxDec)} ${displayUnit}`;
  };

  const parseUnitInputToMm = (raw: string): number | null => {
    const parsed = parseStrictPositiveNumber(raw);
    if (parsed === null) return null;
    return toMm(parsed, displayUnit);
  };

  const subTabs: Array<{ id: AiInnovationSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'scanner', label: t('innovation.tab.scanner'), icon: <Camera className="h-4 w-4" /> },
    { id: 'sinhala_voice', label: t('innovation.tab.sinhalaVoice'), icon: <Mic className="h-4 w-4" /> },
    { id: 'design_assistant', label: t('innovation.tab.designAi'), icon: <Wand2 className="h-4 w-4" /> },
    { id: 'ar_placement', label: t('innovation.tab.arRoom'), icon: <Box className="h-4 w-4" /> },
    { id: 'workshop_consultant', label: t('innovation.tab.consultant'), icon: <Bot className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
            {t('innovation.badge')}
          </p>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">
            {t('innovation.title')}
          </h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('innovation.subtitle')}</p>
        </div>

        {activeSubTab === 'scanner' && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="assistant-unit" className="text-xs font-semibold text-[#5C524A]">
              {t('assistant.displayUnit')}:
            </label>
            <select
              id="assistant-unit"
              value={displayUnit}
              onChange={(e) => setDisplayUnit(e.target.value as LengthUnit)}
              className="min-h-[42px] rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm font-semibold text-[#231F1D]"
            >
              {LENGTH_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* 5-Feature AI Innovation Tab Strip */}
      <div
        role="tablist"
        aria-label={t('innovation.title')}
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E5DDD2] bg-white p-1.5 sm:flex sm:flex-wrap sm:gap-2 sm:p-2"
      >
        {subTabs.map((tab, idx) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex min-h-[38px] sm:min-h-[42px] sm:flex-1 sm:basis-[165px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap ${
                idx === subTabs.length - 1 ? 'col-span-2 sm:col-span-1' : ''
              } ${
                active
                  ? 'bg-[#D97706] text-white shadow-xs'
                  : 'bg-[#FAF7F2] text-[#4A2E17] hover:bg-[#EFE8DE]'
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeSubTab === 'sinhala_voice' && (
        <SinhalaVoiceAssistantPanel
          defaultUnit={defaultUnit}
          defaultWastage={defaultWastage}
          presets={presets}
          onCreateCutList={onImportToCutList}
          createId={createId}
        />
      )}

      {activeSubTab === 'design_assistant' && (
        <AiDesignAssistantPanel
          defaultUnit={defaultUnit}
          defaultWastage={defaultWastage}
          presets={presets}
          onOpenInDesignStudio={onOpenInDesignStudio}
          onPreviewInAr={(spec) => {
            setArDraftSpec(spec);
            setActiveSubTab('ar_placement');
          }}
          onSendToCutList={onImportToCutList}
          onSendToOptimizer={onImportToOptimizer}
          createId={createId}
        />
      )}

      {activeSubTab === 'ar_placement' && (
        <ArFurniturePlacementPanel presets={presets} initialSpec={arDraftSpec} />
      )}

      {activeSubTab === 'workshop_consultant' && (
        <WorkshopConsultantPanel
          language={language}
          projects={projects}
          cutLists={cutLists}
          inventory={inventory}
          costEstimates={costEstimates}
          onOpenTool={onOpenTool}
          createId={createId}
        />
      )}

      {activeSubTab === 'scanner' && (
        <>
          {/* Prominent Estimate Disclaimer Banner */}
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <AlertTriangle className="h-5 w-5 shrink-0 text-[#B45309] mt-0.5" />
        <div className="space-y-1">
          <p className="font-display text-sm font-bold text-[#92400E]">
            {t('assistant.estimateNoticeTitle')}
          </p>
          <p className="text-xs leading-relaxed text-[#78350F]">
            {t('assistant.estimateNoticeBody')}
          </p>
        </div>
      </div>

      {!isOnline && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#D0C3B4] bg-[#F3ECE2] px-4 py-3 text-sm text-[#4A2E17]">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t('assistant.offlineNotice')}</span>
        </div>
      )}

      {/* Upload & Reference Context Form */}
      <form
        onSubmit={handleAnalyze}
        className="grid grid-cols-1 gap-6 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:grid-cols-12"
      >
        {/* Photo Upload / Preview Column */}
        <div className="space-y-3 lg:col-span-5">
          <label className="block text-sm font-semibold text-[#231F1D]">
            {t('assistant.uploadLabel')}
          </label>

          <input
            ref={fileInputRef}
            id="furniture-photo-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
            className="sr-only"
          />

          {!imagePreviewUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#D97706] bg-[#FEF3C7]/40'
                  : 'border-[#D0C3B4] bg-[#FAF7F2] hover:border-[#6B4423]'
              }`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3ECE2] text-[#6B4423]">
                <ImagePlus className="h-6 w-6" />
              </span>
              <p className="mt-3 font-display text-sm font-bold text-[#231F1D]">
                {t('assistant.dropPrompt')}
              </p>
              <p className="mt-1 text-xs text-[#5C524A]">{t('assistant.dropHint')}</p>
              <span className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#231F1D] px-4 py-2 text-xs font-semibold text-white">
                <Upload className="h-4 w-4" />
                <span>{t('assistant.choosePhoto')}</span>
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="overflow-hidden rounded-2xl border border-[#D0C3B4] bg-[#231F1D]">
                <img
                  src={imagePreviewUrl}
                  alt="Uploaded furniture reference"
                  className="max-h-[280px] w-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#5C524A]">
                <span className="truncate font-medium">{imageFileName}</span>
                <button
                  type="button"
                  onClick={handleResetPhoto}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D0C3B4] px-3 py-1 font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t('assistant.changePhoto')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Context & Reference Dimensions Column */}
        <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
          <div className="space-y-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                {t('assistant.contextHeading')}
              </h3>
              <p className="mt-0.5 text-xs text-[#5C524A]">{t('assistant.contextSubtext')}</p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <NumericUnitInput
                id="ref-length"
                label={t('assistant.refLength')}
                value={knownLengthRaw}
                onChange={setKnownLengthRaw}
                unitLabel={displayUnit}
                placeholder="e.g. 1200"
              />
              <NumericUnitInput
                id="ref-width"
                label={t('assistant.refDepth')}
                value={knownWidthRaw}
                onChange={setKnownWidthRaw}
                unitLabel={displayUnit}
                placeholder="e.g. 600"
              />
              <NumericUnitInput
                id="ref-height"
                label={t('assistant.refHeight')}
                value={knownHeightRaw}
                onChange={setKnownHeightRaw}
                unitLabel={displayUnit}
                placeholder="e.g. 2100"
              />
            </div>

            <div>
              <label htmlFor="assistant-notes" className="block text-sm font-medium text-[#231F1D] mb-1.5">
                {t('assistant.notesLabel')}
              </label>
              <textarea
                id="assistant-notes"
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('assistant.notesPlaceholder')}
                className="w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#9A8F84]"
              />
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#5C524A]">
              JPEG, PNG, WebP · Max 5 MB
            </p>
            <button
              type="submit"
              disabled={!imageBase64 || isAnalyzing || !isOnline}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#D97706] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#B45309] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('assistant.analyzing')}</span>
                </>
              ) : (
                <>
                  <Camera className="h-4 w-4" />
                  <span>{t('assistant.analyzeBtn')}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* AI Estimate Results Section */}
      {estimate && (
        <div className="space-y-6">
          {/* Estimate Header & Preliminary Overall Dimensions */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5">
            <div className="flex flex-col gap-3 border-b border-[#EFE8DE] pb-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  {t('assistant.preliminaryBadge')}
                </p>
                <h3 className="font-display text-xl font-bold text-[#231F1D]">
                  {estimate.furnitureName}
                </h3>
                <p className="text-sm text-[#5C524A]">{estimate.summary}</p>
              </div>
              <div className="shrink-0 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-[#92400E]">
                {t('assistant.verifyTag')}
              </div>
            </div>

            {/* Preliminary Overall Dimensions */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
                <p className="text-xs font-medium text-[#5C524A]">
                  {t('assistant.estLength')}
                </p>
                <p className="font-mono-num mt-1 text-xl font-bold text-[#231F1D]">
                  {formatInDisplayUnit(estimate.preliminaryOverallDimensions.lengthMm)}
                </p>
                <p className="font-mono-num text-xs text-[#6B4423]">
                  {displayUnit === 'mm'
                    ? `${formatMeasure(fromMm(estimate.preliminaryOverallDimensions.lengthMm, 'in'), 1)} in`
                    : `${formatMeasure(estimate.preliminaryOverallDimensions.lengthMm, 0)} mm`}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
                <p className="text-xs font-medium text-[#5C524A]">
                  {t('assistant.estDepth')}
                </p>
                <p className="font-mono-num mt-1 text-xl font-bold text-[#231F1D]">
                  {formatInDisplayUnit(estimate.preliminaryOverallDimensions.widthMm)}
                </p>
                <p className="font-mono-num text-xs text-[#6B4423]">
                  {displayUnit === 'mm'
                    ? `${formatMeasure(fromMm(estimate.preliminaryOverallDimensions.widthMm, 'in'), 1)} in`
                    : `${formatMeasure(estimate.preliminaryOverallDimensions.widthMm, 0)} mm`}
                </p>
              </div>
              <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-4">
                <p className="text-xs font-medium text-[#5C524A]">
                  {t('assistant.estHeight')}
                </p>
                <p className="font-mono-num mt-1 text-xl font-bold text-[#231F1D]">
                  {formatInDisplayUnit(estimate.preliminaryOverallDimensions.heightMm)}
                </p>
                <p className="font-mono-num text-xs text-[#6B4423]">
                  {displayUnit === 'mm'
                    ? `${formatMeasure(fromMm(estimate.preliminaryOverallDimensions.heightMm, 'in'), 1)} in`
                    : `${formatMeasure(estimate.preliminaryOverallDimensions.heightMm, 0)} mm`}
                </p>
              </div>
            </div>

            {/* Assumptions */}
            {estimate.assumptions.length > 0 && (
              <div className="rounded-xl border border-[#E5DDD2] bg-[#F3ECE2]/60 p-4 space-y-2">
                <p className="font-display text-xs font-bold uppercase tracking-wide text-[#4A2E17]">
                  {t('assistant.assumptionsHeading')}
                </p>
                <ul className="list-disc space-y-1 pl-5 text-xs text-[#4A2E17]">
                  {estimate.assumptions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Suggested Component List (Editable Before Importing) */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-[#231F1D]">
                  {t('assistant.componentsHeading')} ({totalEstimatedPieces} pcs)
                </h3>
                <p className="text-xs text-[#5C524A]">
                  {t('assistant.componentsSubtext')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddBlankComponent}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t('cutlist.addPart')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onImportToOptimizer(buildDraftCutList(true))}
                  disabled={editableComponents.length === 0}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3A332E] disabled:opacity-50"
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>{t('assistant.sendToOptimizer')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void onImportToCutList(buildDraftCutList(false))}
                  disabled={editableComponents.length === 0}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>{t('assistant.sendToCutList')}</span>
                </button>
              </div>
            </div>

            {editableComponents.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#5C524A]">
                All estimated components were removed. Add a row or re-analyze the photo.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5DDD2] text-xs font-semibold text-[#5C524A]">
                      <th className="py-2 pr-3">{t('cutlist.partName')}</th>
                      <th className="py-2 px-2 text-right">{t('measure.length')} ({displayUnit})</th>
                      <th className="py-2 px-2 text-right">{t('measure.width')} ({displayUnit})</th>
                      <th className="py-2 px-2 text-right">{t('cutlist.thickness')} ({displayUnit})</th>
                      <th className="py-2 px-2 text-right">{t('materials.quantity')}</th>
                      <th className="py-2 px-2">{t('cutlist.material')}</th>
                      <th className="py-2 px-2">{t('grain.label')}</th>
                      <th className="py-2 pl-2 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]">
                    {editableComponents.map((comp) => {
                      const displayVal = (mm: number) => {
                        const converted = fromMm(mm, displayUnit);
                        const decimals = displayUnit === 'mm' ? 1 : displayUnit === 'cm' ? 1 : 2;
                        return String(Number(converted.toFixed(decimals)));
                      };

                      return (
                        <tr key={comp.id} className="align-top">
                          <td className="py-2.5 pr-3 space-y-1">
                            <input
                              type="text"
                              aria-label="Component name"
                              value={comp.name}
                              onChange={(e) =>
                                handleComponentChange(comp.id, { name: e.target.value })
                              }
                              className="min-h-[38px] w-full rounded-lg border border-[#D0C3B4] px-2.5 text-sm font-medium text-[#231F1D]"
                            />
                            {comp.notes && (
                              <p className="text-[11px] text-[#6B4423]">{comp.notes}</p>
                            )}
                          </td>
                          <td className="py-2.5 px-2 w-28">
                            <input
                              type="number"
                              step="any"
                              aria-label={`${comp.name} length in ${displayUnit}`}
                              value={displayVal(comp.lengthMm)}
                              onChange={(e) => {
                                const mm = parseUnitInputToMm(e.target.value);
                                if (mm !== null) {
                                  handleComponentChange(comp.id, { lengthMm: mm });
                                }
                              }}
                              className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] px-2 text-right text-sm text-[#231F1D]"
                            />
                          </td>
                          <td className="py-2.5 px-2 w-28">
                            <input
                              type="number"
                              step="any"
                              aria-label={`${comp.name} width in ${displayUnit}`}
                              value={displayVal(comp.widthMm)}
                              onChange={(e) => {
                                const mm = parseUnitInputToMm(e.target.value);
                                if (mm !== null) {
                                  handleComponentChange(comp.id, { widthMm: mm });
                                }
                              }}
                              className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] px-2 text-right text-sm text-[#231F1D]"
                            />
                          </td>
                          <td className="py-2.5 px-2 w-24">
                            <input
                              type="number"
                              step="any"
                              aria-label={`${comp.name} thickness in ${displayUnit}`}
                              value={displayVal(comp.thicknessMm)}
                              onChange={(e) => {
                                const mm = parseUnitInputToMm(e.target.value);
                                if (mm !== null) {
                                  handleComponentChange(comp.id, { thicknessMm: mm });
                                }
                              }}
                              className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] px-2 text-right text-sm text-[#231F1D]"
                            />
                          </td>
                          <td className="py-2.5 px-2 w-20">
                            <input
                              type="number"
                              min={1}
                              step={1}
                              aria-label={`${comp.name} quantity`}
                              value={comp.quantity}
                              onChange={(e) => {
                                const q = parseStrictPositiveNumber(e.target.value);
                                if (q !== null && Number.isInteger(q)) {
                                  handleComponentChange(comp.id, { quantity: q });
                                }
                              }}
                              className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] px-2 text-right text-sm font-bold text-[#231F1D]"
                            />
                          </td>
                          <td className="py-2.5 px-2 w-32">
                            <select
                              aria-label={`${comp.name} material category`}
                              value={comp.materialCategory}
                              onChange={(e) =>
                                handleComponentChange(comp.id, {
                                  materialCategory: e.target.value as MaterialCategory,
                                })
                              }
                              className="min-h-[38px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs text-[#231F1D]"
                            >
                              {MATERIAL_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat.toUpperCase()}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-2 w-40">
                            <select
                              aria-label={`${comp.name} grain lock`}
                              value={comp.grainLock}
                              onChange={(e) =>
                                handleComponentChange(comp.id, {
                                  grainLock: e.target.value as GrainLock,
                                })
                              }
                              className="min-h-[38px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs text-[#231F1D]"
                            >
                              <option value="none">{t('grain.none')}</option>
                              <option value="length">{t('grain.length')}</option>
                              <option value="width">{t('grain.width')}</option>
                            </select>
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveComponent(comp.id)}
                              aria-label={`${t('common.delete')} ${comp.name}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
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
      )}
        </>
      )}
    </div>
  );
};
