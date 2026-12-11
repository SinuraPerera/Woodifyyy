import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Box,
  Calculator,
  ClipboardList,
  Copy,
  DraftingCompass,
  FolderOpen,
  Layers,
  LayoutGrid,
  Printer,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  applyTemplateToStudioSpec,
  buildFurnitureStudioPlan,
  convertStudioSpecUnit,
  createDefaultStudioSpec,
  studioPlanToCostLineItems,
} from '../calculations/furnitureStudio';
import { DEFAULT_HARDWARE_PRICES, type HardwarePricesLkr } from '../calculations/hardware';
import { formatCurrencyLkr, formatMeasure, fromMm } from '../calculations/units';
import { Furniture3DPreview } from '../components/Furniture3DPreview';
import {
  StudioOrthographicSheetSvg,
  type OrthoViewMode,
} from '../components/StudioOrthographicSheetSvg';
import { createId } from '../hooks/useWorkshopStore';
import { useI18n } from '../i18n/I18nContext';
import type {
  CostLineItem,
  CutList,
  FurnitureDesignTemplate,
  LengthUnit,
  MaterialPreset,
  Project,
  StudioBaseStyle,
  StudioBackMethod,
  StudioDoorStyle,
  StudioFurnitureType,
  StudioJoineryConstruction,
  StudioSpec,
  WorkshopSettings,
} from '../types/karumate';

interface DesignStudioPageProps {
  settings: WorkshopSettings;
  presets: MaterialPreset[];
  projects: Project[];
  designTemplates: FurnitureDesignTemplate[];
  initialSpecDraft?: StudioSpec | null;
  onClearInitialSpecDraft?: () => void;
  onSaveDesignTemplate: (template: FurnitureDesignTemplate) => Promise<void>;
  onDeleteDesignTemplate: (id: string) => Promise<void>;
  onSendToCutList: (cutList: CutList) => Promise<void>;
  onSendToOptimizer: (cutList: CutList) => void;
  onSendToCostCalculator: (title: string, projectId: string | null, items: CostLineItem[]) => void;
}

const FURNITURE_TYPES: StudioFurnitureType[] = [
  'wardrobe',
  'kitchen_cupboard',
  'office_table',
  'bed',
  'bookshelf',
  'shoe_rack',
  'drawer_chest',
  'tv_cabinet',
  'custom',
];

const UNITS: LengthUnit[] = ['mm', 'cm', 'm', 'in', 'ft'];

type VisualStageMode = 'both' | '2d' | '3d';
type OutputTab = 'components' | 'materials' | 'hardware' | 'cost';

export const DesignStudioPage: React.FC<DesignStudioPageProps> = ({
  settings,
  presets,
  designTemplates,
  initialSpecDraft,
  onClearInitialSpecDraft,
  onSaveDesignTemplate,
  onDeleteDesignTemplate,
  onSendToCutList,
  onSendToOptimizer,
  onSendToCostCalculator,
}) => {
  const { t } = useI18n();

  const sheetPresets = useMemo(
    () => presets.filter((p) => p.unitType === 'sheet'),
    [presets]
  );
  const defaultMainPreset =
    sheetPresets.find((p) => p.thicknessMm === 18)?.id ??
    sheetPresets[0]?.id ??
    presets[0]?.id ??
    '';
  const defaultBackPreset =
    sheetPresets.find((p) => p.thicknessMm <= 12)?.id ??
    defaultMainPreset;

  const [spec, setSpec] = useState<StudioSpec>(() =>
    initialSpecDraft
      ? { ...initialSpecDraft }
      : createDefaultStudioSpec(
          'wardrobe',
          'cm',
          defaultMainPreset,
          defaultBackPreset,
          settings.defaultWastagePercent
        )
  );

  useEffect(() => {
    if (initialSpecDraft) {
      setSpec({ ...initialSpecDraft });
      onClearInitialSpecDraft?.();
    }
  }, [initialSpecDraft, onClearInitialSpecDraft]);

  const [visualMode, setVisualMode] = useState<VisualStageMode>('both');
  const [orthoViewMode, setOrthoViewMode] = useState<OrthoViewMode>('all');
  const [showInternalDash, setShowInternalDash] = useState(true);
  const [outputTab, setOutputTab] = useState<OutputTab>('components');

  // Local editable pricing overrides for immediate studio LKR estimating
  const [materialPriceOverrides, setMaterialPriceOverrides] = useState<Record<string, string>>({});
  const [hardwarePrices, setHardwarePrices] = useState<HardwarePricesLkr>(DEFAULT_HARDWARE_PRICES);
  const [edgeBandPriceRaw, setEdgeBandPriceRaw] = useState<string>('');

  // Parametric template saving state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl-scandi-wardrobe-100');
  const [templateDesc, setTemplateDesc] = useState<string>('');
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const effectivePresets = useMemo(() => {
    return presets.map((p) => {
      const overrideRaw = materialPriceOverrides[p.id];
      if (overrideRaw !== undefined && overrideRaw.trim() !== '') {
        const parsed = Number.parseFloat(overrideRaw);
        if (Number.isFinite(parsed) && parsed >= 0) {
          return { ...p, unitPriceLkr: parsed };
        }
      }
      return p;
    });
  }, [presets, materialPriceOverrides]);

  const edgeBandPriceLkr = useMemo(() => {
    const parsed = Number.parseFloat(edgeBandPriceRaw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }, [edgeBandPriceRaw]);

  const plan = useMemo(
    () =>
      buildFurnitureStudioPlan(spec, {
        presets: effectivePresets,
        hardwarePrices,
        edgeBandPricePerRollLkr: edgeBandPriceLkr,
      }),
    [spec, effectivePresets, hardwarePrices, edgeBandPriceLkr]
  );

  const handleTypeSelect = (type: StudioFurnitureType) => {
    setSpec((prev) =>
      createDefaultStudioSpec(
        type,
        type === 'wardrobe' ? 'cm' : prev.unit,
        prev.materialPresetId || defaultMainPreset,
        prev.backPresetId || defaultBackPreset,
        prev.wastagePercent
      )
    );
    setBannerMessage(null);
  };

  const handleLoadTemplate = (tpl: FurnitureDesignTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTemplateDesc(tpl.description);
    setSpec(
      applyTemplateToStudioSpec(
        tpl,
        spec.materialPresetId || defaultMainPreset,
        spec.backPresetId || defaultBackPreset,
        spec.wastagePercent
      )
    );
    setBannerMessage(t('studio.msg.templateLoaded'));
  };

  const handleSaveAsNewTemplate = async () => {
    const now = new Date().toISOString();
    const tpl: FurnitureDesignTemplate = {
      id: createId('tpl'),
      name: spec.name.trim() || `${t(`studio.type.${spec.furnitureType}`)} Template`,
      description:
        templateDesc.trim() ||
        `${formatMeasure(spec.width, 1)}×${formatMeasure(spec.height, 1)}×${formatMeasure(spec.depth, 1)} ${spec.unit} (${spec.rules.joineryConstruction})`,
      furnitureType: spec.furnitureType,
      unit: spec.unit,
      width: spec.width,
      height: spec.height,
      depth: spec.depth,
      boardThickness: spec.boardThickness,
      baseHeight: spec.baseHeight,
      doorCount: spec.doorCount,
      drawerCount: spec.drawerCount,
      shelfCount: spec.shelfCount,
      verticalDividers: spec.verticalDividers,
      hasHangingRod: spec.hasHangingRod,
      finishId: spec.finishId,
      rules: { ...spec.rules },
      isBuiltIn: false,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveDesignTemplate(tpl);
    setSelectedTemplateId(tpl.id);
    setBannerMessage(t('studio.msg.templateSaved'));
  };

  const handleUpdateSelectedTemplate = async () => {
    const existing = designTemplates.find((d) => d.id === selectedTemplateId);
    if (!existing) {
      await handleSaveAsNewTemplate();
      return;
    }
    const now = new Date().toISOString();
    const updated: FurnitureDesignTemplate = {
      ...existing,
      name: spec.name.trim() || existing.name,
      description: templateDesc.trim() || existing.description,
      furnitureType: spec.furnitureType,
      unit: spec.unit,
      width: spec.width,
      height: spec.height,
      depth: spec.depth,
      boardThickness: spec.boardThickness,
      baseHeight: spec.baseHeight,
      doorCount: spec.doorCount,
      drawerCount: spec.drawerCount,
      shelfCount: spec.shelfCount,
      verticalDividers: spec.verticalDividers,
      hasHangingRod: spec.hasHangingRod,
      finishId: spec.finishId,
      rules: { ...spec.rules },
      updatedAt: now,
    };
    await onSaveDesignTemplate(updated);
    setBannerMessage(t('studio.msg.templateSaved'));
  };

  const buildCutListRecord = (): CutList => {
    const now = new Date().toISOString();
    return {
      id: createId('cut'),
      projectId: null,
      title: `${spec.name || t(`studio.type.${spec.furnitureType}`)} (${formatMeasure(spec.width, 1)}×${formatMeasure(spec.height, 1)}×${formatMeasure(spec.depth, 1)} ${spec.unit})`,
      wastagePercent: spec.wastagePercent,
      parts: plan.cutParts.map((p) => ({ ...p, id: createId('part') })),
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSendCutList = async () => {
    if (!plan.valid) return;
    await onSendToCutList(buildCutListRecord());
  };

  const handleSendOptimizer = () => {
    if (!plan.valid) return;
    onSendToOptimizer(buildCutListRecord());
  };

  const handleSendCost = () => {
    if (!plan.valid) return;
    const items = studioPlanToCostLineItems(plan, effectivePresets, edgeBandPriceLkr);
    onSendToCostCalculator(
      `${spec.name || t(`studio.type.${spec.furnitureType}`)} Estimate`,
      null,
      items
    );
  };

  const unitDec = spec.unit === 'mm' ? 0 : spec.unit === 'cm' ? 1 : 2;
  const fmtDim = (mm: number) => formatMeasure(fromMm(mm, spec.unit), unitDec);

  return (
    <div className="space-y-6">
      {/* Screen Header & Top Workflow Actions (hidden on print) */}
      <div className="no-print flex flex-col gap-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#231F1D]">{t('studio.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('studio.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!plan.valid}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
          >
            <Printer className="h-4 w-4 text-[#6B4423]" />
            <span>{t('studio.printDrawing')}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSendCutList()}
            disabled={!plan.valid}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
          >
            <ClipboardList className="h-4 w-4 text-[#6B4423]" />
            <span>{t('studio.sendCutList')}</span>
          </button>

          <button
            type="button"
            onClick={handleSendOptimizer}
            disabled={!plan.valid}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50"
          >
            <LayoutGrid className="h-4 w-4 text-[#6B4423]" />
            <span>{t('studio.optimiseSheets')}</span>
          </button>

          <button
            type="button"
            onClick={handleSendCost}
            disabled={!plan.valid}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
          >
            <Calculator className="h-4 w-4" />
            <span>{t('studio.sendCosting')}</span>
          </button>
        </div>
      </div>

      {bannerMessage && (
        <div
          role="status"
          className="no-print flex items-center justify-between rounded-xl border border-[#D97706] bg-[#FEF3C7] px-4 py-2.5 text-xs font-semibold text-[#92400E]"
        >
          <span>{bannerMessage}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="underline hover:text-[#231F1D]"
          >
            {t('nav.close')}
          </button>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT CONFIGURATOR PANEL */}
        <aside className="space-y-5 lg:col-span-4">
          {/* 1. Furniture Type Selection (9 types) */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#231F1D]">
              {t('studio.furnitureType')}
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {FURNITURE_TYPES.map((ft) => {
                const active = spec.furnitureType === ft;
                return (
                  <button
                    key={ft}
                    type="button"
                    onClick={() => handleTypeSelect(ft)}
                    aria-pressed={active}
                    className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-center text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#D97706] bg-[#231F1D] text-white'
                        : 'border-[#E5DDD2] bg-[#FAF7F2] text-[#231F1D] hover:border-[#D97706]'
                    }`}
                  >
                    {t(`studio.type.${ft}`)}
                  </button>
                );
              })}
            </div>

            <div className="pt-1">
              <label className="block text-xs font-semibold text-[#5C524A]">
                {t('studio.designName')}
              </label>
              <input
                type="text"
                value={spec.name}
                onChange={(e) => setSpec((s) => ({ ...s, name: e.target.value }))}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D] focus:border-[#D97706] focus:outline-none"
              />
            </div>
          </section>

          {/* 2. Overall Parametric Dimensions & Board Thickness */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#231F1D]">
                {t('studio.dimensions')}
              </h3>
              <div className="flex rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] p-0.5">
                {UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setSpec((s) => convertStudioSpecUnit(s, u))}
                    className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
                      spec.unit === u
                        ? 'bg-[#231F1D] text-white'
                        : 'text-[#5C524A] hover:text-[#231F1D]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.width')} ({spec.unit})
                </span>
                <input
                  type="number"
                  step="any"
                  value={spec.width}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, width: Number.parseFloat(e.target.value) || 0 }))
                  }
                  className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D] focus:border-[#D97706] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.height')} ({spec.unit})
                </span>
                <input
                  type="number"
                  step="any"
                  value={spec.height}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, height: Number.parseFloat(e.target.value) || 0 }))
                  }
                  className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D] focus:border-[#D97706] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.depth')} ({spec.unit})
                </span>
                <input
                  type="number"
                  step="any"
                  value={spec.depth}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, depth: Number.parseFloat(e.target.value) || 0 }))
                  }
                  className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D] focus:border-[#D97706] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.boardThickness')} ({spec.unit})
                </span>
                <input
                  type="number"
                  step="any"
                  value={spec.boardThickness}
                  onChange={(e) =>
                    setSpec((s) => ({
                      ...s,
                      boardThickness: Number.parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="font-mono-num mt-1 min-h-[40px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D] focus:border-[#D97706] focus:outline-none"
                />
              </label>
            </div>

            {/* Interior & Front Configuration */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#EFE8DE] pt-3">
              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">{t('studio.doors')}</span>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={spec.doorCount}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, doorCount: Math.max(0, Number.parseInt(e.target.value, 10) || 0) }))
                  }
                  className="font-mono-num mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">{t('studio.drawers')}</span>
                <input
                  type="number"
                  min={0}
                  max={8}
                  value={spec.drawerCount}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, drawerCount: Math.max(0, Number.parseInt(e.target.value, 10) || 0) }))
                  }
                  className="font-mono-num mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">{t('studio.shelves')}</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={spec.shelfCount}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, shelfCount: Math.max(0, Number.parseInt(e.target.value, 10) || 0) }))
                  }
                  className="font-mono-num mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">{t('studio.dividers')}</span>
                <input
                  type="number"
                  min={0}
                  max={4}
                  value={spec.verticalDividers}
                  onChange={(e) =>
                    setSpec((s) => ({
                      ...s,
                      verticalDividers: Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                    }))
                  }
                  className="font-mono-num mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.baseHeight')} ({spec.unit})
                </span>
                <input
                  type="number"
                  step="any"
                  min={0}
                  disabled={spec.rules.baseStyle === 'flush'}
                  value={spec.baseHeight}
                  onChange={(e) =>
                    setSpec((s) => ({ ...s, baseHeight: Number.parseFloat(e.target.value) || 0 }))
                  }
                  className="font-mono-num mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm font-semibold text-[#231F1D] disabled:bg-[#F3ECE2]"
                />
              </label>

              <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-[#231F1D]">
                <input
                  type="checkbox"
                  checked={spec.hasHangingRod}
                  onChange={(e) => setSpec((s) => ({ ...s, hasHangingRod: e.target.checked }))}
                  className="h-4 w-4 accent-[#D97706]"
                />
                <span>{t('studio.hangingRod')}</span>
              </label>
            </div>
          </section>

          {/* 3. Parametric Construction Rules (07) */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#231F1D]">
              {t('studio.constructionRules')}
            </h3>

            <label className="block">
              <span className="text-xs font-semibold text-[#5C524A]">
                {t('studio.rule.joineryConstruction')}
              </span>
              <select
                value={spec.rules.joineryConstruction}
                onChange={(e) =>
                  setSpec((s) => ({
                    ...s,
                    rules: {
                      ...s.rules,
                      joineryConstruction: e.target.value as StudioJoineryConstruction,
                    },
                  }))
                }
                className="mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-semibold text-[#231F1D]"
              >
                <option value="over_sides">{t('studio.rule.overSides')}</option>
                <option value="between_sides">{t('studio.rule.betweenSides')}</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.rule.baseStyle')}
                </span>
                <select
                  value={spec.rules.baseStyle}
                  onChange={(e) =>
                    setSpec((s) => ({
                      ...s,
                      rules: { ...s.rules, baseStyle: e.target.value as StudioBaseStyle },
                    }))
                  }
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  <option value="tapered_legs">{t('studio.rule.taperedLegs')}</option>
                  <option value="straight_legs">{t('studio.rule.straightLegs')}</option>
                  <option value="plinth">{t('studio.rule.plinth')}</option>
                  <option value="flush">{t('studio.rule.flush')}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.rule.doorStyle')}
                </span>
                <select
                  value={spec.rules.doorStyle}
                  onChange={(e) =>
                    setSpec((s) => ({
                      ...s,
                      rules: { ...s.rules, doorStyle: e.target.value as StudioDoorStyle },
                    }))
                  }
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  <option value="inset">{t('studio.rule.inset')}</option>
                  <option value="overlay">{t('studio.rule.overlay')}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.rule.backMethod')}
                </span>
                <select
                  value={spec.rules.backMethod}
                  onChange={(e) =>
                    setSpec((s) => ({
                      ...s,
                      rules: { ...s.rules, backMethod: e.target.value as StudioBackMethod },
                    }))
                  }
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  <option value="rabbeted">{t('studio.rule.rabbeted')}</option>
                  <option value="surface">{t('studio.rule.surface')}</option>
                  <option value="none">{t('studio.rule.noBack')}</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.wastagePercent')}
                </span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={spec.wastagePercent}
                  onChange={(e) =>
                    setSpec((s) => ({
                      ...s,
                      wastagePercent: Math.max(0, Math.min(50, Number.parseFloat(e.target.value) || 0)),
                    }))
                  }
                  className="font-mono-num mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-xs font-semibold text-[#231F1D]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2 border-t border-[#EFE8DE] pt-2.5">
              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.mainMaterialPreset')}
                </span>
                <select
                  value={spec.materialPresetId}
                  onChange={(e) => setSpec((s) => ({ ...s, materialPresetId: e.target.value }))}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-[#5C524A]">
                  {t('studio.backMaterialPreset')}
                </span>
                <select
                  value={spec.backPresetId}
                  onChange={(e) => setSpec((s) => ({ ...s, backPresetId: e.target.value }))}
                  className="mt-1 min-h-[38px] w-full rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D]"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* 4. Parametric Furniture Templates Library (07) */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#231F1D]">
                {t('studio.templatesTitle')}
              </h3>
              <span className="font-mono-num text-xs font-semibold text-[#6B4423]">
                {designTemplates.length}
              </span>
            </div>
            <p className="text-xs text-[#5C524A]">{t('studio.templatesHint')}</p>

            <input
              type="text"
              placeholder={t('studio.templateDescPlaceholder')}
              value={templateDesc}
              onChange={(e) => setTemplateDesc(e.target.value)}
              className="min-h-[38px] w-full rounded-xl border border-[#D0C3B4] px-3 text-xs text-[#231F1D]"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleSaveAsNewTemplate()}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#231F1D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>{t('studio.saveTemplate')}</span>
              </button>

              {selectedTemplateId && (
                <button
                  type="button"
                  onClick={() => void handleUpdateSelectedTemplate()}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3 py-1.5 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t('studio.updateTemplate')}</span>
                </button>
              )}
            </div>

            <ul className="max-h-60 divide-y divide-[#EFE8DE] overflow-y-auto pr-1">
              {designTemplates.map((tpl) => {
                const isSelected = tpl.id === selectedTemplateId;
                return (
                  <li key={tpl.id} className="py-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadTemplate(tpl)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={`text-xs font-bold truncate ${
                            isSelected ? 'text-[#B45309]' : 'text-[#231F1D] hover:text-[#B45309]'
                          }`}
                        >
                          {tpl.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5C524A] line-clamp-2">
                          {tpl.description}
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleLoadTemplate(tpl)}
                          title={t('studio.loadTemplate')}
                          aria-label={`${t('studio.loadTemplate')} ${tpl.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5DDD2] text-[#6B4423] hover:bg-[#FEF3C7]"
                        >
                          <FolderOpen className="h-3.5 w-3.5" />
                        </button>
                        {!tpl.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => void onDeleteDesignTemplate(tpl.id)}
                            aria-label={`Delete ${tpl.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5DDD2] text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </aside>

        {/* RIGHT VISUAL STAGE + GENERATED SPEC OUTPUTS */}
        <div className="space-y-5 lg:col-span-8">
          {/* Stage Mode Switcher & Summary KPIs */}
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8DE] pb-3">
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-1">
                <button
                  type="button"
                  onClick={() => setVisualMode('both')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    visualMode === 'both'
                      ? 'bg-[#231F1D] text-white'
                      : 'text-[#5C524A] hover:text-[#231F1D]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{t('studio.stage.both')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisualMode('2d')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    visualMode === '2d'
                      ? 'bg-[#231F1D] text-white'
                      : 'text-[#5C524A] hover:text-[#231F1D]'
                  }`}
                >
                  <DraftingCompass className="h-3.5 w-3.5" />
                  <span>{t('studio.stage.2d')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisualMode('3d')}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                    visualMode === '3d'
                      ? 'bg-[#231F1D] text-white'
                      : 'text-[#5C524A] hover:text-[#231F1D]'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" />
                  <span>{t('studio.stage.3d')}</span>
                </button>
              </div>

              {plan.valid && (
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C524A]">
                  <span>
                    <strong className="font-mono-num text-[#231F1D]">
                      {plan.materialSummary.totalPartsCount}
                    </strong>{' '}
                    {t('studio.kpi.parts')}
                  </span>
                  <span>
                    <strong className="font-mono-num text-[#231F1D]">
                      {plan.materialSummary.groups.reduce((s, g) => s + g.estimatedRequiredUnits, 0)}
                    </strong>{' '}
                    {t('studio.kpi.sheets')}
                  </span>
                  <span>
                    <strong className="font-mono-num text-[#231F1D]">
                      {formatMeasure(plan.edgeBanding.grossMeters, 1)} m
                    </strong>{' '}
                    {t('studio.kpi.edgeBand')}
                  </span>
                  <span>
                    <strong className="font-mono-num text-[#B45309]">
                      {plan.costBreakdown.totalEstimatedCostLkr !== null
                        ? formatCurrencyLkr(plan.costBreakdown.totalEstimatedCostLkr)
                        : t('studio.kpi.setPrices')}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            {!plan.valid ? (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-6 text-center text-sm font-medium text-[#991B1B]">
                {t('studio.invalidDimensions')}
              </div>
            ) : (
              <div className="space-y-5">
                {/* 3D Interactive Furniture Preview (08) */}
                {(visualMode === 'both' || visualMode === '3d') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B4423]">
                        {t('studio.heading3d')}
                      </h4>
                      <span className="text-[11px] text-[#5C524A]">
                        {fmtDim(plan.dimensionsMm.widthMm)} × {fmtDim(plan.dimensionsMm.heightMm)} ×{' '}
                        {fmtDim(plan.dimensionsMm.depthMm)} {spec.unit}
                      </span>
                    </div>
                    <Furniture3DPreview
                      plan={plan}
                      finishId={spec.finishId}
                      onChangeFinish={(finishId) => setSpec((s) => ({ ...s, finishId }))}
                    />
                  </div>
                )}

                {/* 2D Orthographic Technical Blueprint (Front, Side, Top + Dimension Labels) (06) */}
                {(visualMode === 'both' || visualMode === '2d') && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-xs font-bold uppercase tracking-wider text-[#6B4423]">
                        {t('studio.heading2d')}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#5C524A]">
                          <input
                            type="checkbox"
                            checked={showInternalDash}
                            onChange={(e) => setShowInternalDash(e.target.checked)}
                            className="h-3.5 w-3.5 accent-[#D97706]"
                          />
                          <span>{t('studio.showInternalLines')}</span>
                        </label>
                        <div className="flex rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] p-0.5">
                          {(['all', 'front', 'side', 'top'] as OrthoViewMode[]).map((vm) => (
                            <button
                              key={vm}
                              type="button"
                              onClick={() => setOrthoViewMode(vm)}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                orthoViewMode === vm
                                  ? 'bg-[#231F1D] text-white'
                                  : 'text-[#5C524A] hover:text-[#231F1D]'
                              }`}
                            >
                              {t(`studio.view.${vm}`)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <StudioOrthographicSheetSvg
                      plan={plan}
                      viewMode={orthoViewMode}
                      showInternalDash={showInternalDash}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 8 Automated Outputs: Component Breakdown, Cut List, Materials, Hardware, Cost */}
          {plan.valid && (
            <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EFE8DE] pb-3">
                {(
                  [
                    { id: 'components', label: t('studio.tab.components'), icon: <ClipboardList className="h-4 w-4" /> },
                    { id: 'materials', label: t('studio.tab.materials'), icon: <Layers className="h-4 w-4" /> },
                    { id: 'hardware', label: t('studio.tab.hardware'), icon: <Wrench className="h-4 w-4" /> },
                    { id: 'cost', label: t('studio.tab.cost'), icon: <Calculator className="h-4 w-4" /> },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOutputTab(tab.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      outputTab === tab.id
                        ? 'bg-[#D97706] text-white'
                        : 'bg-[#FAF7F2] text-[#231F1D] hover:bg-[#F3ECE2]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* TAB 1: Component Breakdown & Cut List */}
              {outputTab === 'components' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#5C524A]">{t('studio.componentsDesc')}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSendCutList()}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#231F1D] px-3 text-xs font-semibold text-white hover:bg-[#3A332E]"
                      >
                        {t('studio.sendCutList')}
                      </button>
                      <button
                        type="button"
                        onClick={handleSendOptimizer}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D0C3B4] px-3 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                      >
                        {t('studio.optimiseSheets')}
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E5DDD2] text-[#5C524A]">
                          <th className="py-2 pr-3 font-semibold">{t('studio.col.component')}</th>
                          <th className="py-2 px-2 font-semibold">{t('studio.col.length')}</th>
                          <th className="py-2 px-2 font-semibold">{t('studio.col.width')}</th>
                          <th className="py-2 px-2 font-semibold">{t('studio.col.thickness')}</th>
                          <th className="py-2 px-2 font-semibold text-right">{t('studio.col.qty')}</th>
                          <th className="py-2 pl-2 font-semibold">{t('studio.col.edgeBand')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE8DE]">
                        {plan.components.map((comp) => (
                          <tr key={comp.id} className="hover:bg-[#FAF7F2]">
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-[#231F1D]">{comp.name}</p>
                              <p className="text-[11px] text-[#5C524A]">{comp.notes}</p>
                            </td>
                            <td className="font-mono-num py-2.5 px-2 font-semibold text-[#231F1D]">
                              {fmtDim(comp.lengthMm)} {spec.unit}
                            </td>
                            <td className="font-mono-num py-2.5 px-2 font-semibold text-[#231F1D]">
                              {fmtDim(comp.widthMm)} {spec.unit}
                            </td>
                            <td className="font-mono-num py-2.5 px-2 text-[#5C524A]">
                              {fmtDim(comp.thicknessMm)} {spec.unit}
                            </td>
                            <td className="font-mono-num py-2.5 px-2 text-right font-bold text-[#231F1D]">
                              {comp.quantity}
                            </td>
                            <td className="py-2.5 pl-2 text-[#5C524A]">{comp.edgeBandingNote}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 2: Material & Edge Banding Requirements */}
              {outputTab === 'materials' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {plan.materialSummary.groups.map((grp) => (
                      <div
                        key={grp.materialPresetId}
                        className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3.5 space-y-1.5"
                      >
                        <p className="text-xs font-bold text-[#231F1D]">{grp.materialName}</p>
                        <p className="font-mono-num text-lg font-extrabold text-[#B45309]">
                          {grp.estimatedRequiredUnits}{' '}
                          {grp.unitType === 'sheet' ? t('cutlist.sheetsWord') : t('cutlist.lengthsWord')}
                        </p>
                        <p className="font-mono-num text-xs text-[#5C524A]">
                          Exact: {formatMeasure(grp.exactRequiredUnits, 2)} · Net {formatMeasure(grp.netAreaSqM, 2)} m² · Gross{' '}
                          {formatMeasure(grp.grossAreaSqM, 2)} m² ({spec.wastagePercent}% waste)
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-[#E5DDD2] bg-white p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#231F1D]">
                          {t('studio.edgeBandingSummary')}
                        </p>
                        <p className="text-[11px] text-[#5C524A]">
                          {plan.edgeBanding.totalBandedEdges} banded edges · Net{' '}
                          {formatMeasure(plan.edgeBanding.netMeters, 1)} m · Gross{' '}
                          {formatMeasure(plan.edgeBanding.grossMeters, 1)} m (
                          {formatMeasure(plan.edgeBanding.grossFeet, 1)} ft)
                        </p>
                      </div>
                      <p className="font-mono-num text-base font-extrabold text-[#231F1D]">
                        {plan.edgeBanding.rollsNeeded} × 50 m {t('studio.rolls')}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Hardware Requirements */}
              {outputTab === 'hardware' && (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E5DDD2] text-[#5C524A]">
                          <th className="py-2 pr-3 font-semibold">{t('hardware.colItem')}</th>
                          <th className="py-2 px-2 font-semibold">{t('hardware.colSpec')}</th>
                          <th className="py-2 pl-2 text-right font-semibold">{t('hardware.colQty')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE8DE]">
                        {plan.hardware.rows
                          .filter((r) => r.quantity > 0)
                          .map((row) => (
                            <tr key={row.key}>
                              <td className="py-2.5 pr-3 font-semibold text-[#231F1D]">{row.label}</td>
                              <td className="py-2.5 px-2 text-[#5C524A]">{row.spec}</td>
                              <td className="font-mono-num py-2.5 pl-2 text-right font-bold text-[#231F1D]">
                                {row.quantity} {row.unitLabel}
                              </td>
                            </tr>
                          ))}
                        {plan.hangingRodCount > 0 && (
                          <tr>
                            <td className="py-2.5 pr-3 font-semibold text-[#231F1D]">
                              Wardrobe Hanging Rail + End Flanges
                            </td>
                            <td className="py-2.5 px-2 text-[#5C524A]">
                              Chrome oval/round tube ({fmtDim(plan.dimensionsMm.internalWidthMm)} {spec.unit})
                            </td>
                            <td className="font-mono-num py-2.5 pl-2 text-right font-bold text-[#231F1D]">
                              1 set
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: Configurable LKR Cost Estimate */}
              {outputTab === 'cost' && (
                <div className="space-y-4">
                  <p className="text-xs text-[#5C524A]">{t('studio.costHint')}</p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {plan.materialSummary.groups.map((grp) => {
                      const preset = effectivePresets.find((p) => p.id === grp.materialPresetId);
                      const val =
                        materialPriceOverrides[grp.materialPresetId] ??
                        (preset?.unitPriceLkr !== null && preset?.unitPriceLkr !== undefined
                          ? String(preset.unitPriceLkr)
                          : '');
                      return (
                        <label
                          key={grp.materialPresetId}
                          className="block rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3"
                        >
                          <span className="block text-xs font-semibold text-[#231F1D]">
                            {grp.materialName} ({grp.estimatedRequiredUnits}{' '}
                            {grp.unitType === 'sheet' ? t('cutlist.sheetsWord') : t('cutlist.lengthsWord')})
                          </span>
                          <input
                            type="number"
                            min={0}
                            placeholder={t('studio.pricePerUnitPlaceholder')}
                            value={val}
                            onChange={(e) =>
                              setMaterialPriceOverrides((prev) => ({
                                ...prev,
                                [grp.materialPresetId]: e.target.value,
                              }))
                            }
                            className="font-mono-num mt-1.5 min-h-[36px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs text-[#231F1D]"
                          />
                        </label>
                      );
                    })}

                    <label className="block rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                      <span className="block text-xs font-semibold text-[#231F1D]">
                        PVC Edge Banding ({plan.edgeBanding.rollsNeeded} × 50 m rolls)
                      </span>
                      <input
                        type="number"
                        min={0}
                        placeholder={t('studio.pricePerUnitPlaceholder')}
                        value={edgeBandPriceRaw}
                        onChange={(e) => setEdgeBandPriceRaw(e.target.value)}
                        className="font-mono-num mt-1.5 min-h-[36px] w-full rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs text-[#231F1D]"
                      />
                    </label>
                  </div>

                  {/* Hardware Unit Price Inputs */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {(
                      [
                        { field: 'hingePriceLkr', label: 'Hinge (LKR/pc)', qty: plan.hardware.rows.find((r) => r.key === 'hinges')?.quantity ?? 0 },
                        { field: 'handlePriceLkr', label: 'Handle (LKR/pc)', qty: plan.hardware.rows.find((r) => r.key === 'handles')?.quantity ?? 0 },
                        { field: 'slidePairPriceLkr', label: 'Drawer Slide (LKR/pair)', qty: plan.hardware.rows.find((r) => r.key === 'slides')?.quantity ?? 0 },
                        { field: 'shelfPinPriceLkr', label: 'Shelf Pin (LKR/pc)', qty: plan.hardware.rows.find((r) => r.key === 'shelfPins')?.quantity ?? 0 },
                        { field: 'bracketPriceLkr', label: 'Bracket (LKR/pc)', qty: plan.hardware.rows.find((r) => r.key === 'brackets')?.quantity ?? 0 },
                        { field: 'screwPriceLkr', label: 'Screw (LKR/pc)', qty: plan.hardware.rows.find((r) => r.key === 'screws')?.quantity ?? 0 },
                      ] as const
                    )
                      .filter((h) => h.qty > 0)
                      .map((item) => (
                        <label key={item.field} className="block rounded-xl border border-[#E5DDD2] p-2.5">
                          <span className="block text-[11px] font-semibold text-[#5C524A]">
                            {item.label} × {item.qty}
                          </span>
                          <input
                            type="number"
                            min={0}
                            placeholder="0"
                            value={hardwarePrices[item.field] ?? ''}
                            onChange={(e) => {
                              const parsed = Number.parseFloat(e.target.value);
                              setHardwarePrices((prev) => ({
                                ...prev,
                                [item.field]:
                                  e.target.value.trim() === '' || !Number.isFinite(parsed)
                                    ? null
                                    : Math.max(0, parsed),
                              }));
                            }}
                            className="font-mono-num mt-1 min-h-[34px] w-full rounded-lg border border-[#D0C3B4] px-2 text-xs text-[#231F1D]"
                          />
                        </label>
                      ))}
                  </div>

                  {/* Cost Summary Strip */}
                  <div className="flex flex-col gap-3 rounded-xl border border-[#231F1D] bg-[#231F1D] p-4 text-[#FAF7F2] sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1 text-xs">
                      <p className="text-[#C4B7A6]">
                        {t('studio.cost.materials')}:{' '}
                        <span className="font-mono-num font-bold text-white">
                          {plan.costBreakdown.materialsCostLkr !== null
                            ? formatCurrencyLkr(plan.costBreakdown.materialsCostLkr)
                            : '—'}
                        </span>{' '}
                        · {t('studio.cost.hardware')}:{' '}
                        <span className="font-mono-num font-bold text-white">
                          {plan.costBreakdown.hardwareCostLkr !== null
                            ? formatCurrencyLkr(plan.costBreakdown.hardwareCostLkr)
                            : '—'}
                        </span>
                      </p>
                      <p className="font-mono-num text-xl font-extrabold text-[#F59E0B]">
                        {plan.costBreakdown.totalEstimatedCostLkr !== null
                          ? formatCurrencyLkr(plan.costBreakdown.totalEstimatedCostLkr)
                          : t('studio.kpi.setPrices')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSendCost}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309]"
                    >
                      <Calculator className="h-4 w-4" />
                      <span>{t('studio.sendCosting')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* PRINTABLE TECHNICAL ARCHITECTURAL DRAWING SHEET (Visible on print only) */}
      {plan.valid && (
        <section className="print-only space-y-5 bg-white text-[#231F1D]">
          <div className="flex items-start justify-between border-b-2 border-[#231F1D] pb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#6B4423]">
                {settings.workshopName || 'Woodify Workshop'} {settings.workshopPhone ? `· ${settings.workshopPhone}` : ''}
              </p>
              <h1 className="font-display text-2xl font-bold text-[#231F1D]">
                {spec.name || t(`studio.type.${spec.furnitureType}`)}
              </h1>
              <p className="text-xs text-[#5C524A]">
                {t(`studio.type.${spec.furnitureType}`)} · {fmtDim(plan.dimensionsMm.widthMm)} ×{' '}
                {fmtDim(plan.dimensionsMm.heightMm)} × {fmtDim(plan.dimensionsMm.depthMm)} {spec.unit} · Board{' '}
                {fmtDim(plan.dimensionsMm.boardThicknessMm)} {spec.unit} · {spec.rules.joineryConstruction} /{' '}
                {spec.rules.baseStyle} / {spec.rules.doorStyle}
              </p>
            </div>
            <div className="text-right font-mono-num text-xs">
              <p>Total Parts: {plan.materialSummary.totalPartsCount}</p>
              <p>
                Sheets Est.: {plan.materialSummary.groups.reduce((s, g) => s + g.estimatedRequiredUnits, 0)}
              </p>
              {plan.costBreakdown.totalEstimatedCostLkr !== null && (
                <p className="font-bold">
                  Material & HW Est.: {formatCurrencyLkr(plan.costBreakdown.totalEstimatedCostLkr)}
                </p>
              )}
            </div>
          </div>

          <StudioOrthographicSheetSvg plan={plan} viewMode="all" showInternalDash={true} />

          <div className="grid grid-cols-2 gap-6 pt-2 text-xs">
            <div>
              <h2 className="mb-1.5 font-display text-sm font-bold uppercase tracking-wider">
                {t('studio.tab.components')}
              </h2>
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[#231F1D]">
                    <th className="py-1">Part</th>
                    <th className="py-1">L × W × T ({spec.unit})</th>
                    <th className="py-1 text-right">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5DDD2]">
                  {plan.components.map((c) => (
                    <tr key={c.id}>
                      <td className="py-1 pr-2 font-medium">{c.name}</td>
                      <td className="font-mono-num py-1 pr-2">
                        {fmtDim(c.lengthMm)} × {fmtDim(c.widthMm)} × {fmtDim(c.thicknessMm)}
                      </td>
                      <td className="font-mono-num py-1 text-right font-bold">{c.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3">
              <div>
                <h2 className="mb-1.5 font-display text-sm font-bold uppercase tracking-wider">
                  {t('studio.tab.hardware')} & {t('studio.tab.materials')}
                </h2>
                <ul className="space-y-1 text-[11px]">
                  {plan.materialSummary.groups.map((g) => (
                    <li key={g.materialPresetId} className="font-semibold">
                      • {g.materialName}: {g.estimatedRequiredUnits}{' '}
                      {g.unitType === 'sheet' ? 'sheets' : 'lengths'}
                    </li>
                  ))}
                  <li>
                    • Edge Banding: {formatMeasure(plan.edgeBanding.grossMeters, 1)} m (
                    {plan.edgeBanding.rollsNeeded} × 50 m roll)
                  </li>
                  {plan.hardware.rows
                    .filter((r) => r.quantity > 0)
                    .map((r) => (
                      <li key={r.key}>
                        • {r.label}: {r.quantity} {r.unitLabel} ({r.spec})
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
