import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  ClipboardList,
  LayoutGrid,
  Loader2,
  Sparkles,
  Wand2,
  WifiOff,
} from 'lucide-react';
import { buildFurnitureStudioPlan } from '../../calculations/furnitureStudio';
import { formatCurrencyLkr, formatMeasure } from '../../calculations/units';
import { StudioOrthographicSheetSvg } from '../StudioOrthographicSheetSvg';
import { useOnlineStatus } from '../../hooks/usePWAInstall';
import { useI18n } from '../../i18n/I18nContext';
import type {
  AiDesignProposal,
  CutList,
  LengthUnit,
  MaterialPreset,
  StudioSpec,
} from '../../types/karumate';

interface AiDesignAssistantPanelProps {
  defaultUnit: LengthUnit;
  defaultWastage: number;
  presets: MaterialPreset[];
  onOpenInDesignStudio: (spec: StudioSpec) => void;
  onPreviewInAr: (spec: StudioSpec) => void;
  onSendToCutList: (cutList: CutList) => Promise<void>;
  onSendToOptimizer: (cutList: CutList) => void;
  createId: (prefix: string) => string;
}

const PRESET_PROMPTS = [
  '2-door natural teak bedroom wardrobe 180cm wide, 210cm tall with 2 bottom drawers and hanging rod',
  'Modern kitchen pantry cupboard 120cm wide × 200cm tall in cream melamine with 4 shelves and 2 drawers',
  'Executive study desk 150cm × 75cm in dark walnut with tapered legs and 2 side drawers',
  'අඩි 6ක් උස අඩි 4ක් පළල තේක්ක පොත් රාක්කයක් (5 shelves bookshelf)',
];

export const AiDesignAssistantPanel: React.FC<AiDesignAssistantPanelProps> = ({
  defaultUnit,
  defaultWastage,
  presets,
  onOpenInDesignStudio,
  onPreviewInAr,
  onSendToCutList,
  onSendToOptimizer,
  createId,
}) => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  const sheetPresets = useMemo(() => presets.filter((p) => p.unitType === 'sheet'), [presets]);
  const defaultMainPreset =
    sheetPresets.find((p) => p.thicknessMm === 18)?.id ?? sheetPresets[0]?.id ?? presets[0]?.id ?? '';
  const defaultBackPreset =
    sheetPresets.find((p) => p.thicknessMm <= 12)?.id ?? defaultMainPreset;

  const [prompt, setPrompt] = useState(PRESET_PROMPTS[0]);
  const [unit, setUnit] = useState<LengthUnit>(defaultUnit === 'mm' ? 'cm' : defaultUnit);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [proposal, setProposal] = useState<AiDesignProposal | null>(null);

  const plan = useMemo(() => {
    if (!proposal) return null;
    return buildFurnitureStudioPlan(proposal.spec, { presets });
  }, [proposal, presets]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!isOnline) {
      setErrorMsg(t('designAi.offlineError'));
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/ai-design-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          preferredUnit: unit,
          defaultMainPresetId: defaultMainPreset,
          defaultBackPresetId: defaultBackPreset,
          defaultWastagePercent: defaultWastage,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | (AiDesignProposal & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok || !data || !('spec' in data)) {
        const msg =
          data && 'error' in data && typeof data.error === 'string'
            ? data.error
            : t('designAi.errorFailed');
        setErrorMsg(msg);
        return;
      }

      setProposal(data);
    } catch {
      setErrorMsg(t('assistant.errorNetwork'));
    } finally {
      setIsGenerating(false);
    }
  };

  const buildCutList = (): CutList | null => {
    if (!proposal || !plan) return null;
    const now = new Date().toISOString();
    return {
      id: createId('cut'),
      projectId: null,
      title: `${proposal.title} (AI Proposal)`,
      wastagePercent: proposal.spec.wastagePercent,
      parts: plan.cutParts,
      createdAt: now,
      updatedAt: now,
    };
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              {t('designAi.badge')}
            </p>
            <h3 className="font-display text-xl font-bold text-[#231F1D]">
              {t('designAi.title')}
            </h3>
            <p className="mt-1 text-sm text-[#5C524A]">{t('designAi.subtitle')}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="design-ai-unit" className="text-xs font-semibold text-[#5C524A]">
              {t('assistant.displayUnit')}:
            </label>
            <select
              id="design-ai-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as LengthUnit)}
              className="min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm font-semibold text-[#231F1D]"
            >
              {(['cm', 'mm', 'in', 'ft', 'm'] as LengthUnit[]).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!isOnline && (
          <div className="flex items-center gap-2 rounded-xl border border-[#D0C3B4] bg-[#F3ECE2] px-3.5 py-2.5 text-xs text-[#4A2E17]">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span>{t('designAi.offlineError')}</span>
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="design-ai-prompt" className="block text-sm font-semibold text-[#231F1D]">
            {t('designAi.promptLabel')}
          </label>
          <textarea
            id="design-ai-prompt"
            rows={3}
            maxLength={1500}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t('designAi.promptPlaceholder')}
            className="w-full rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2.5 text-sm text-[#231F1D] placeholder:text-[#9A8F84]"
          />

          <div className="flex flex-wrap gap-1.5 pt-1">
            {PRESET_PROMPTS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPrompt(p)}
                className="rounded-lg border border-[#E5DDD2] bg-[#FAF7F2] px-2.5 py-1.5 text-left text-xs font-medium text-[#4A2E17] hover:border-[#D97706]"
              >
                {p.length > 62 ? `${p.slice(0, 62)}…` : p}
              </button>
            ))}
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

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isGenerating || prompt.trim().length < 5 || !isOnline}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#D97706] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#B45309] disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t('designAi.generating')}</span>
              </>
            ) : (
              <>
                <Wand2 className="h-4 w-4" />
                <span>{t('designAi.generateBtn')}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {proposal && plan && (
        <div className="space-y-6">
          {/* Review Notice + Action Bar */}
          <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-5">
            <div className="flex flex-col gap-4 border-b border-[#EFE8DE] pb-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#92400E]">
                    <Sparkles className="h-3 w-3" />
                    {t(`studio.type.${proposal.spec.furnitureType}`)}
                  </span>
                  <span className="font-mono-num text-xs font-semibold text-[#6B4423]">
                    {formatMeasure(proposal.spec.width, 1)} × {formatMeasure(proposal.spec.height, 1)} ×{' '}
                    {formatMeasure(proposal.spec.depth, 1)} {proposal.spec.unit}
                  </span>
                </div>
                <h4 className="font-display text-xl font-bold text-[#231F1D]">
                  {proposal.title}
                </h4>
                <p className="text-sm text-[#5C524A]">{proposal.summary}</p>
                <p className="text-xs text-[#4A2E17]">
                  <span className="font-semibold">{t('designAi.rationale')}:</span> {proposal.rationale}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenInDesignStudio(proposal.spec)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309]"
                >
                  <Box className="h-4 w-4" />
                  <span>{t('designAi.openStudio')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewInAr(proposal.spec)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3A332E]"
                >
                  <Camera className="h-4 w-4 text-[#F59E0B]" />
                  <span>{t('designAi.previewAr')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cl = buildCutList();
                    if (cl) onSendToOptimizer(cl);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span>{t('assistant.sendToOptimizer')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const cl = buildCutList();
                    if (cl) void onSendToCutList(cl);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2]"
                >
                  <ClipboardList className="h-4 w-4" />
                  <span>{t('assistant.sendToCutList')}</span>
                </button>
              </div>
            </div>

            {/* 2D Orthographic Scaled Blueprint + Material Totals */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-7 overflow-hidden rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                <StudioOrthographicSheetSvg plan={plan} viewMode="all" showInternalDash />
              </div>

              <div className="space-y-3 lg:col-span-5">
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex items-start gap-2.5 text-xs text-amber-950">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#B45309] mt-0.5" />
                  <span>{t('designAi.verifyNotice')}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">{t('designAi.totalParts')}</p>
                    <p className="font-mono-num text-lg font-bold text-[#231F1D]">
                      {plan.components.reduce((sum, c) => sum + c.quantity, 0)} pcs
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">{t('designAi.sheetsReq')}</p>
                    <p className="font-mono-num text-lg font-bold text-[#231F1D]">
                      {plan.materialSummary.groups.reduce(
                        (sum, g) => sum + g.estimatedRequiredUnits,
                        0
                      )}{' '}
                      sheets
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">{t('designAi.edgeBanding')}</p>
                    <p className="font-mono-num text-lg font-bold text-[#231F1D]">
                      {formatMeasure(plan.edgeBanding.grossMeters, 1)} m
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
                    <p className="text-[11px] font-medium text-[#5C524A]">{t('designAi.estCost')}</p>
                    <p className="font-mono-num text-base font-bold text-[#231F1D]">
                      {plan.costBreakdown.totalEstimatedCostLkr !== null
                        ? formatCurrencyLkr(plan.costBreakdown.totalEstimatedCostLkr)
                        : '—'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E5DDD2] bg-[#F3ECE2]/60 p-3.5 space-y-1.5">
                  <p className="text-xs font-bold text-[#4A2E17]">{t('designAi.materialRec')}</p>
                  <p className="text-xs text-[#4A2E17]">{proposal.recommendedMaterialNote}</p>
                  <ul className="list-disc space-y-0.5 pl-4 text-xs text-[#5C524A] pt-1">
                    {proposal.assumptions.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Generated Component Schedule */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5DDD2] text-[#5C524A]">
                    <th className="py-2 pr-3 font-semibold">{t('cutlist.partName')}</th>
                    <th className="py-2 px-2 text-right font-semibold">{t('measure.length')} (mm)</th>
                    <th className="py-2 px-2 text-right font-semibold">{t('measure.width')} (mm)</th>
                    <th className="py-2 px-2 text-right font-semibold">{t('cutlist.thickness')} (mm)</th>
                    <th className="py-2 px-2 text-right font-semibold">{t('materials.quantity')}</th>
                    <th className="py-2 pl-2 font-semibold">{t('designAi.edgeNote')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE8DE]">
                  {plan.components.slice(0, 14).map((comp) => (
                    <tr key={comp.id}>
                      <td className="py-2 pr-3 font-semibold text-[#231F1D]">{comp.name}</td>
                      <td className="font-mono-num py-2 px-2 text-right text-[#231F1D]">
                        {Math.round(comp.lengthMm)}
                      </td>
                      <td className="font-mono-num py-2 px-2 text-right text-[#231F1D]">
                        {Math.round(comp.widthMm)}
                      </td>
                      <td className="font-mono-num py-2 px-2 text-right text-[#231F1D]">
                        {Math.round(comp.thicknessMm)}
                      </td>
                      <td className="font-mono-num py-2 px-2 text-right font-bold text-[#231F1D]">
                        {comp.quantity}
                      </td>
                      <td className="py-2 pl-2 text-[#5C524A]">{comp.edgeBandingNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
