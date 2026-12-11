import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Calculator,
  Check,
  CheckCircle2,
  Layers,
  Lock,
  Plus,
  Printer,
  RotateCw,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CostLineItem,
  CutList,
  GrainLock,
  LengthUnit,
  MaterialPreset,
  OptimizerAdviceResult,
  SavedOffcut,
} from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import {
  buildOffcutConsumptionUpdates,
  optimizeSheetCutting,
  type LayoutAlternative,
  type OffcutStockInput,
  type OptimizerPartInput,
  type PlacedPiece,
  type ReusableOffcutCandidate,
  type StockSheetOption,
} from '../calculations/sheetOptimizer';
import {
  LENGTH_UNITS,
  cleanFloat,
  formatCurrencyLkr,
  formatMeasure,
  fromMm,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
  toMm,
} from '../calculations/units';
import { createId } from '../hooks/useWorkshopStore';

interface OptimizerPageProps {
  defaultUnit: LengthUnit;
  presets: MaterialPreset[];
  cutLists: CutList[];
  savedOffcuts: SavedOffcut[];
  initialCutList: CutList | null;
  onClearInitialCutList: () => void;
  onSaveOffcut: (offcut: SavedOffcut) => Promise<void>;
  onDeleteOffcut: (id: string) => Promise<void>;
  onSendToCostCalculator: (
    title: string,
    projectId: string | null,
    items: CostLineItem[]
  ) => void;
}

interface EditableOptimizerPart {
  id: string;
  name: string;
  length: number;
  width: number;
  unit: LengthUnit;
  quantity: number;
  grainLock: GrainLock;
}

const PIECE_PALETTE = [
  '#D97706',
  '#8B5E3C',
  '#B45309',
  '#5C4033',
  '#C26D27',
  '#7C5234',
  '#A16207',
  '#6B4423',
];

export const OptimizerPage: React.FC<OptimizerPageProps> = ({
  defaultUnit,
  presets,
  cutLists,
  savedOffcuts,
  initialCutList,
  onClearInitialCutList,
  onSaveOffcut,
  onDeleteOffcut,
  onSendToCostCalculator,
}) => {
  const { t } = useI18n();
  const sheetPresets = useMemo(() => presets.filter((p) => p.unitType === 'sheet'), [presets]);

  const [sourceCutListId, setSourceCutListId] = useState<string>(() => {
    if (initialCutList) return initialCutList.id;
    return cutLists[0]?.id ?? 'custom';
  });

  // Single or Multiple Stock Sheet Sizes
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => sheetPresets[0]?.id ?? 'custom');
  const [multiSheetMode, setMultiSheetMode] = useState(false);
  const [multiPresetIds, setMultiPresetIds] = useState<string[]>(() =>
    sheetPresets.slice(0, 2).map((p) => p.id)
  );
  const [customSheetLen, setCustomSheetLen] = useState('2438.4');
  const [customSheetWid, setCustomSheetWid] = useState('1219.2');
  const [customSheetAddedSizes, setCustomSheetAddedSizes] = useState<
    Array<{ id: string; label: string; lengthMm: number; widthMm: number }>
  >([]);

  // Kerf & Edge Margins
  const [kerfRaw, setKerfRaw] = useState('3.2');
  const [edgeTrimRaw, setEdgeTrimRaw] = useState('5');
  const [customMarginsMode, setCustomMarginsMode] = useState(false);
  const [marginTopRaw, setMarginTopRaw] = useState('5');
  const [marginRightRaw, setMarginRightRaw] = useState('5');
  const [marginBottomRaw, setMarginBottomRaw] = useState('5');
  const [marginLeftRaw, setMarginLeftRaw] = useState('5');

  const [sheetGrain, setSheetGrain] = useState<'length' | 'width'>('length');
  const [allowRotation, setAllowRotation] = useState(true);

  // Reusable Offcuts config & selection
  const availableSavedOffcuts = useMemo(
    () => savedOffcuts.filter((o) => (o.status ?? 'available') !== 'used'),
    [savedOffcuts]
  );

  const [useSavedOffcuts, setUseSavedOffcuts] = useState(true);
  const [selectedOffcutIds, setSelectedOffcutIds] = useState<string[]>(() =>
    availableSavedOffcuts.map((o) => o.id)
  );
  const [minOffcutLenRaw, setMinOffcutLenRaw] = useState('300');
  const [minOffcutWidRaw, setMinOffcutWidRaw] = useState('200');
  const [savedCandidateIds, setSavedCandidateIds] = useState<string[]>([]);
  const [offcutAppliedMessage, setOffcutAppliedMessage] = useState('');
  const [applyingOffcuts, setApplyingOffcuts] = useState(false);

  // Quick Add Offcut form
  const [offcutLabel, setOffcutLabel] = useState('');
  const [offcutLen, setOffcutLen] = useState('');
  const [offcutWid, setOffcutWid] = useState('');
  const [offcutUnit, setOffcutUnit] = useState<LengthUnit>(defaultUnit);
  const [offcutGrain, setOffcutGrain] = useState<GrainLock>('none');
  const [offcutError, setOffcutError] = useState('');

  // Parts list
  const [parts, setParts] = useState<EditableOptimizerPart[]>(() => {
    const src = initialCutList ?? cutLists[0] ?? null;
    if (src) {
      return src.parts.map((p) => ({
        id: p.id,
        name: p.name,
        length: p.length,
        width: p.width,
        unit: p.unit,
        quantity: p.quantity,
        grainLock: p.grainLock ?? 'none',
      }));
    }
    return [];
  });

  // Add custom part inputs
  const [newName, setNewName] = useState('');
  const [newLen, setNewLen] = useState('');
  const [newWid, setNewWid] = useState('');
  const [newUnit, setNewUnit] = useState<LengthUnit>(defaultUnit);
  const [newQty, setNewQty] = useState('1');
  const [newGrain, setNewGrain] = useState<GrainLock>('none');
  const [partError, setPartError] = useState('');

  const [selectedPiece, setSelectedPiece] = useState<PlacedPiece | null>(null);
  const [selectedAltId, setSelectedAltId] = useState<string | null>(null);
  const [showCutTables, setShowCutTables] = useState(true);

  // Optional AI Cutting Strategy state
  const [aiAdvice, setAiAdvice] = useState<OptimizerAdviceResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    if (initialCutList) {
      setSourceCutListId(initialCutList.id);
      setParts(
        initialCutList.parts.map((p) => ({
          id: p.id,
          name: p.name,
          length: p.length,
          width: p.width,
          unit: p.unit,
          quantity: p.quantity,
          grainLock: p.grainLock ?? 'none',
        }))
      );
      const firstSheetPart = initialCutList.parts.find((p) =>
        sheetPresets.some((sp) => sp.id === p.materialPresetId)
      );
      if (firstSheetPart) {
        setSelectedPresetId(firstSheetPart.materialPresetId);
      }
      setSelectedAltId(null);
      onClearInitialCutList();
    }
  }, [initialCutList, onClearInitialCutList, sheetPresets]);

  // Keep newly added available offcuts checked automatically
  useEffect(() => {
    setSelectedOffcutIds((prev) => {
      const validSet = new Set(availableSavedOffcuts.map((o) => o.id));
      const kept = prev.filter((id) => validSet.has(id));
      if (kept.length === 0 && availableSavedOffcuts.length > 0 && prev.length === 0) {
        return availableSavedOffcuts.map((o) => o.id);
      }
      return kept;
    });
  }, [availableSavedOffcuts]);

  const handleLoadCutList = (id: string) => {
    setSourceCutListId(id);
    setSelectedPiece(null);
    setSelectedAltId(null);
    setOffcutAppliedMessage('');
    setAiAdvice(null);
    setAiError('');
    if (id === 'custom') return;
    const found = cutLists.find((c) => c.id === id);
    if (!found) return;
    setParts(
      found.parts.map((p) => ({
        id: p.id,
        name: p.name,
        length: p.length,
        width: p.width,
        unit: p.unit,
        quantity: p.quantity,
        grainLock: p.grainLock ?? 'none',
      }))
    );
    const matchingSheet = found.parts.find((p) =>
      sheetPresets.some((sp) => sp.id === p.materialPresetId)
    );
    if (matchingSheet) {
      setSelectedPresetId(matchingSheet.materialPresetId);
    }
  };

  const activePreset = sheetPresets.find((p) => p.id === selectedPresetId) ?? null;

  const sheetLengthMm =
    selectedPresetId === 'custom' || !activePreset
      ? parseStrictPositiveNumber(customSheetLen) ?? 0
      : activePreset.lengthMm;
  const sheetWidthMm =
    selectedPresetId === 'custom' || !activePreset
      ? parseStrictPositiveNumber(customSheetWid) ?? 0
      : activePreset.widthMm;

  const kerfParsed = parseNonNegativeNumber(kerfRaw);
  const edgeTrimParsed = parseNonNegativeNumber(edgeTrimRaw);
  const marginTopParsed = parseNonNegativeNumber(marginTopRaw);
  const marginRightParsed = parseNonNegativeNumber(marginRightRaw);
  const marginBottomParsed = parseNonNegativeNumber(marginBottomRaw);
  const marginLeftParsed = parseNonNegativeNumber(marginLeftRaw);
  const minOffcutLenParsed = parseStrictPositiveNumber(minOffcutLenRaw) ?? 300;
  const minOffcutWidParsed = parseStrictPositiveNumber(minOffcutWidRaw) ?? 200;

  const resolvedMargins = useMemo(() => {
    if (!customMarginsMode) {
      const m = edgeTrimParsed ?? 0;
      return { top: m, right: m, bottom: m, left: m };
    }
    return {
      top: marginTopParsed ?? 0,
      right: marginRightParsed ?? 0,
      bottom: marginBottomParsed ?? 0,
      left: marginLeftParsed ?? 0,
    };
  }, [
    customMarginsMode,
    edgeTrimParsed,
    marginTopParsed,
    marginRightParsed,
    marginBottomParsed,
    marginLeftParsed,
  ]);

  const stockSheetsConfig: StockSheetOption[] | undefined = useMemo(() => {
    if (!multiSheetMode) {
      return [
        {
          id: activePreset?.id ?? 'custom',
          label: activePreset?.name ?? `Custom (${Math.round(sheetLengthMm)}×${Math.round(sheetWidthMm)} mm)`,
          lengthMm: sheetLengthMm,
          widthMm: sheetWidthMm,
          sheetGrain,
          unitPriceLkr: activePreset ? activePreset.unitPriceLkr : null,
          edgeMarginsMm: resolvedMargins,
        },
      ];
    }

    const pool: StockSheetOption[] = [];
    for (const id of multiPresetIds) {
      const preset = sheetPresets.find((p) => p.id === id);
      if (preset) {
        pool.push({
          id: preset.id,
          label: preset.name,
          lengthMm: preset.lengthMm,
          widthMm: preset.widthMm,
          sheetGrain,
          unitPriceLkr: preset.unitPriceLkr,
          edgeMarginsMm: resolvedMargins,
        });
      }
    }
    for (const cs of customSheetAddedSizes) {
      pool.push({
        id: cs.id,
        label: cs.label,
        lengthMm: cs.lengthMm,
        widthMm: cs.widthMm,
        sheetGrain,
        unitPriceLkr: null,
        edgeMarginsMm: resolvedMargins,
      });
    }
    if (pool.length === 0) {
      return [
        {
          id: activePreset?.id ?? 'custom',
          label: activePreset?.name ?? `Custom (${Math.round(sheetLengthMm)}×${Math.round(sheetWidthMm)} mm)`,
          lengthMm: sheetLengthMm,
          widthMm: sheetWidthMm,
          sheetGrain,
          unitPriceLkr: activePreset ? activePreset.unitPriceLkr : null,
          edgeMarginsMm: resolvedMargins,
        },
      ];
    }
    return pool;
  }, [
    multiSheetMode,
    multiPresetIds,
    customSheetAddedSizes,
    sheetPresets,
    activePreset,
    sheetLengthMm,
    sheetWidthMm,
    sheetGrain,
    resolvedMargins,
  ]);

  const activeOffcutsInput: OffcutStockInput[] = useMemo(() => {
    if (!useSavedOffcuts) return [];
    const selectedSet = new Set(selectedOffcutIds);
    return availableSavedOffcuts
      .filter((o) => selectedSet.has(o.id))
      .map((o) => ({
        id: o.id,
        label: o.label,
        lengthMm: o.lengthMm,
        widthMm: o.widthMm,
        grainDirection: o.grainDirection,
      }));
  }, [useSavedOffcuts, selectedOffcutIds, availableSavedOffcuts]);

  const optimizerParts: OptimizerPartInput[] = useMemo(
    () =>
      parts.map((p) => ({
        id: p.id,
        name: p.name,
        lengthMm: toMm(p.length, p.unit),
        widthMm: toMm(p.width, p.unit),
        quantity: p.quantity,
        grainLock: p.grainLock,
      })),
    [parts]
  );

  const result = useMemo(
    () =>
      optimizeSheetCutting(optimizerParts, {
        sheetLengthMm,
        sheetWidthMm,
        kerfMm: kerfParsed ?? 0,
        edgeMarginsMm: resolvedMargins,
        sheetGrain,
        allowRotation,
        unitPriceLkr: activePreset ? activePreset.unitPriceLkr : null,
        stockSheets: stockSheetsConfig,
        availableOffcuts: activeOffcutsInput,
        minReusableOffcutLengthMm: minOffcutLenParsed,
        minReusableOffcutWidthMm: minOffcutWidParsed,
      }),
    [
      optimizerParts,
      sheetLengthMm,
      sheetWidthMm,
      kerfParsed,
      resolvedMargins,
      sheetGrain,
      allowRotation,
      activePreset,
      stockSheetsConfig,
      activeOffcutsInput,
      minOffcutLenParsed,
      minOffcutWidParsed,
    ]
  );

  const activeAlternative: LayoutAlternative | null = useMemo(() => {
    if (result.alternatives.length === 0) return null;
    return (
      result.alternatives.find((a) => a.id === selectedAltId) ?? result.alternatives[0]
    );
  }, [result.alternatives, selectedAltId]);

  const displayedSheets = activeAlternative?.sheets ?? result.sheets;
  const displayedFullSheets = activeAlternative?.fullSheetsUsed ?? result.fullSheetsUsed;
  const displayedOffcutsUsed = activeAlternative?.offcutsUsedCount ?? result.offcutsUsedCount;
  const displayedUtilPercent =
    activeAlternative?.overallUtilizationPercent ?? result.overallUtilizationPercent;
  const displayedWastePercent =
    activeAlternative?.overallWastePercent ?? result.overallWastePercent;
  const displayedRecoveryPercent =
    activeAlternative?.netPlusReusablePercent ?? result.netPlusReusablePercent;
  const displayedUsedSqM = activeAlternative?.totalUsedAreaSqM ?? result.totalUsedAreaSqM;
  const displayedWasteSqM = activeAlternative?.totalWasteAreaSqM ?? result.totalWasteAreaSqM;
  const displayedReusableAreaSqM =
    activeAlternative?.reusableOffcutAreaSqM ?? result.reusableOffcutAreaSqM;
  const displayedTotalReusable =
    activeAlternative?.totalReusableOffcuts ?? result.totalReusableOffcuts;
  const displayedEstCostLkr =
    activeAlternative?.estimatedFullSheetCostLkr ?? result.estimatedFullSheetCostLkr;
  const displayedOffcutUsage = activeAlternative?.offcutUsage ?? result.offcutUsage;
  const displayedBreakdown =
    activeAlternative?.sheetBreakdownSummary ?? result.sheetBreakdownSummary;

  const totalInputPieceCount = useMemo(
    () => parts.reduce((sum, p) => sum + p.quantity, 0),
    [parts]
  );

  const toggleMultiPreset = (presetId: string) => {
    setSelectedAltId(null);
    setMultiPresetIds((prev) => {
      if (prev.includes(presetId)) {
        return prev.length > 1 ? prev.filter((id) => id !== presetId) : prev;
      }
      return [...prev, presetId];
    });
  };

  const handleAddCustomStockSheet = () => {
    const len = parseStrictPositiveNumber(customSheetLen);
    const wid = parseStrictPositiveNumber(customSheetWid);
    if (len === null || wid === null) return;
    setCustomSheetAddedSizes((prev) => [
      ...prev,
      {
        id: createId('stock'),
        label: `Custom Sheet (${Math.round(len)}×${Math.round(wid)} mm)`,
        lengthMm: len,
        widthMm: wid,
      },
    ]);
    setSelectedAltId(null);
  };

  const handleAddPart = (e: React.FormEvent) => {
    e.preventDefault();
    setPartError('');
    const len = parseStrictPositiveNumber(newLen);
    const wid = parseStrictPositiveNumber(newWid);
    const qty = parseStrictPositiveNumber(newQty);

    if (!newName.trim()) {
      setPartError(t('validation.requiredField'));
      return;
    }
    if (len === null || wid === null) {
      setPartError(t('validation.positiveLength'));
      return;
    }
    if (qty === null || !Number.isInteger(qty)) {
      setPartError(t('validation.positiveIntegerQty'));
      return;
    }

    setSourceCutListId('custom');
    setSelectedAltId(null);
    setParts((prev) => [
      ...prev,
      {
        id: createId('optpart'),
        name: newName.trim(),
        length: len,
        width: wid,
        unit: newUnit,
        quantity: qty,
        grainLock: newGrain,
      },
    ]);
    setNewName('');
    setNewLen('');
    setNewWid('');
    setNewQty('1');
  };

  const handleAddCustomOffcut = async (e: React.FormEvent) => {
    e.preventDefault();
    setOffcutError('');
    const len = parseStrictPositiveNumber(offcutLen);
    const wid = parseStrictPositiveNumber(offcutWid);
    if (!offcutLabel.trim()) {
      setOffcutError(t('validation.requiredField'));
      return;
    }
    if (len === null || wid === null) {
      setOffcutError(t('validation.positiveLength'));
      return;
    }

    const created: SavedOffcut = {
      id: createId('offcut'),
      label: offcutLabel.trim(),
      materialPresetId: activePreset?.id ?? null,
      materialCategory: activePreset?.category,
      lengthMm: cleanFloat(toMm(len, offcutUnit), 2),
      widthMm: cleanFloat(toMm(wid, offcutUnit), 2),
      thicknessMm: activePreset?.thicknessMm ?? 18,
      quantity: 1,
      grainDirection: offcutGrain,
      status: 'available',
      notes: 'Added in AI Cut Optimizer',
      createdAt: new Date().toISOString(),
    };
    await onSaveOffcut(created);
    setSelectedOffcutIds((prev) => [...prev, created.id]);
    setUseSavedOffcuts(true);
    setOffcutLabel('');
    setOffcutLen('');
    setOffcutWid('');
  };

  const handleSaveReusableRemnant = async (candidate: ReusableOffcutCandidate) => {
    const newOffcut: SavedOffcut = {
      id: createId('offcut'),
      label: `${activePreset?.name.split('(')[0].trim() ?? 'Sheet'} Remnant (${Math.round(candidate.lengthMm)}×${Math.round(candidate.widthMm)} mm)`,
      materialPresetId: activePreset?.id ?? null,
      materialCategory: activePreset?.category,
      lengthMm: candidate.lengthMm,
      widthMm: candidate.widthMm,
      thicknessMm: activePreset?.thicknessMm ?? 18,
      quantity: 1,
      grainDirection: sheetGrain,
      status: 'available',
      notes: `Generated from Board ${candidate.sheetIndex} cut layout`,
      createdAt: new Date().toISOString(),
    };
    await onSaveOffcut(newOffcut);
    setSavedCandidateIds((prev) => [...prev, candidate.id]);
  };

  const handleApplyUsedOffcutsAndRemnants = async () => {
    if (displayedOffcutUsage.length === 0) return;
    setApplyingOffcuts(true);
    try {
      const changes = buildOffcutConsumptionUpdates({
        savedOffcuts,
        layout: { offcutUsage: displayedOffcutUsage, sheets: displayedSheets },
        includeRemainingFromUsedOffcuts: true,
        includeFullSheetRemnantIds: [],
        activePreset,
        createId,
      });

      for (const updated of changes.updatedUsedOffcuts) {
        await onSaveOffcut(updated);
      }
      for (const remnant of changes.newRemnantOffcuts) {
        await onSaveOffcut(remnant);
      }
      setOffcutAppliedMessage(
        `Marked ${changes.updatedUsedOffcuts.length} offcut(s) used and saved ${changes.newRemnantOffcuts.length} leftover remnant(s) to inventory.`
      );
    } finally {
      setApplyingOffcuts(false);
    }
  };

  const toggleOffcutSelection = (id: string) => {
    setSelectedAltId(null);
    setSelectedOffcutIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleUpdatePartGrain = (id: string, grainLock: GrainLock) => {
    setSelectedAltId(null);
    setParts((prev) => prev.map((p) => (p.id === id ? { ...p, grainLock } : p)));
  };

  const handleSendToCost = () => {
    const cutListObj = cutLists.find((c) => c.id === sourceCutListId);
    const fullSheets = displayedSheets.filter((s) => s.sheetSource === 'full_sheet');
    const grouped = new Map<
      string,
      { label: string; presetId: string | null; qty: number; unitPrice: number | null }
    >();

    for (const sh of fullSheets) {
      const key = `${sh.stockId ?? 'custom'}-${Math.round(sh.sheetLengthMm)}x${Math.round(sh.sheetWidthMm)}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.qty += 1;
      } else {
        const matchedPreset =
          sheetPresets.find((p) => p.id === sh.stockId) ??
          (sh.stockId === activePreset?.id ? activePreset : null);
        const unitPrice = sh.unitPriceLkr ?? matchedPreset?.unitPriceLkr ?? null;
        grouped.set(key, {
          label:
            unitPrice === null
              ? `${sh.sourceLabel} (verify unit price)`
              : sh.sourceLabel,
          presetId: matchedPreset?.id ?? null,
          qty: 1,
          unitPrice,
        });
      }
    }

    const costItems: CostLineItem[] = Array.from(grouped.values()).map((g) => ({
      id: createId('costline'),
      label:
        displayedOffcutsUsed > 0 && grouped.size === 1
          ? `${g.label} (${displayedOffcutsUsed} offcut reused)`
          : g.label,
      materialPresetId: g.presetId,
      quantity: g.qty,
      unitLabel: 'sheets',
      unitPriceLkr: g.unitPrice ?? 0,
      lineTotalLkr: g.qty * (g.unitPrice ?? 0),
    }));

    onSendToCostCalculator(
      cutListObj ? `${cutListObj.title} (Optimised)` : 'Optimised Sheet Quote',
      cutListObj?.projectId ?? null,
      costItems
    );
  };

  const handleRequestAiAdvice = async () => {
    if (parts.length === 0) return;
    setAiLoading(true);
    setAiError('');
    try {
      const reusableSummaries = displayedSheets.flatMap((sh) =>
        sh.reusableOffcuts.map(
          (o) =>
            `Board ${sh.sheetIndex}: ${Math.round(o.lengthMm)} × ${Math.round(o.widthMm)} mm (${o.areaSqM.toFixed(2)} m²)`
        )
      );
      const partsSummary = parts.map(
        (p) =>
          `${p.name}: ${p.length} × ${p.width} ${p.unit} × ${p.quantity} pcs (grain: ${p.grainLock})`
      );

      const res = await fetch('/api/optimizer-advice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sheetLengthMm: result.sheetLengthMm,
          sheetWidthMm: result.sheetWidthMm,
          kerfMm: result.kerfMm,
          sheetGrain: result.sheetGrain,
          allowRotation,
          fullSheetsUsed: displayedFullSheets,
          offcutsUsedCount: displayedOffcutsUsed,
          overallUtilizationPercent: displayedUtilPercent,
          overallWastePercent: displayedWastePercent,
          partsSummary,
          reusableOffcutsSummary: reusableSummaries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error || 'Could not generate AI cutting guidance.');
        return;
      }
      setAiAdvice(data as OptimizerAdviceResult);
    } catch {
      setAiError('Could not connect to AI strategy service. Local sheet nesting remains fully functional.');
    } finally {
      setAiLoading(false);
    }
  };

  const colorMap = useMemo(() => {
    const map = new Map<string, string>();
    parts.forEach((p, idx) => {
      map.set(p.id, PIECE_PALETTE[idx % PIECE_PALETTE.length]);
    });
    return map;
  }, [parts]);

  const activeCutListTitle =
    cutLists.find((c) => c.id === sourceCutListId)?.title ?? 'Custom Workshop Cut List';

  return (
    <div className="space-y-6">
      {/* Print-Only Workshop Cutting Map Header */}
      <div className="hidden print:block border-b-2 border-[#231F1D] pb-3 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#6B4423]">
              Woodify Workshop Cutting Map
            </p>
            <h1 className="font-display text-2xl font-bold text-[#231F1D]">{activeCutListTitle}</h1>
            <p className="font-mono-num text-xs text-[#4A2E17] mt-1">
              Boards: {displayedBreakdown} · Utilisation: {formatMeasure(displayedUtilPercent, 1)}% ·
              Kerf: {formatMeasure(result.kerfMm, 1)} mm · Trim T/R/B/L:{' '}
              {resolvedMargins.top}/{resolvedMargins.right}/{resolvedMargins.bottom}/
              {resolvedMargins.left} mm
            </p>
          </div>
          <p className="font-mono-num text-xs text-[#5C524A]">
            {new Date().toLocaleDateString()}
          </p>
        </div>
      </div>

      {/* Screen Header */}
      <div className="no-print flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('optimizer.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('optimizer.subtitle')}</p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRequestAiAdvice()}
            disabled={parts.length === 0 || aiLoading}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D97706] bg-[#FEF3C7]/40 px-3.5 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-[#D97706]" />
            <span>{aiLoading ? 'Analysing Layout...' : 'AI Cut Strategy'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={displayedSheets.length === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>{t('optimizer.printLayout')}</span>
          </button>
          <button
            type="button"
            onClick={handleSendToCost}
            disabled={displayedFullSheets === 0}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 whitespace-nowrap"
          >
            <Calculator className="h-4 w-4" />
            <span>{t('optimizer.sendToCost')}</span>
          </button>
        </div>
      </div>

      {/* Configuration & Cut Rules */}
      <section className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="opt-source" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('optimizer.sourceCutList')}
              </label>
              <select
                id="opt-source"
                value={sourceCutListId}
                onChange={(e) => handleLoadCutList(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D]"
              >
                {cutLists.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.parts.reduce((s, p) => s + p.quantity, 0)} pcs)
                  </option>
                ))}
                <option value="custom">{t('optimizer.customSource')}</option>
              </select>
            </div>

            <div>
              <label htmlFor="opt-sheet" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('optimizer.stockSheet')}
              </label>
              <select
                id="opt-sheet"
                value={selectedPresetId}
                disabled={multiSheetMode}
                onChange={(e) => {
                  setSelectedPresetId(e.target.value);
                  setSelectedAltId(null);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm text-[#231F1D] disabled:opacity-50"
              >
                {sheetPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="custom">Custom Sheet Size (mm)</option>
              </select>
            </div>
          </div>

          {/* Multiple Stock Sheet Sizes Toggle */}
          <div className="rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3 space-y-2.5">
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#231F1D]">
                <Layers className="h-4 w-4 text-[#B45309]" />
                <span>Mix Multiple Sheet Sizes</span>
              </span>
              <input
                type="checkbox"
                checked={multiSheetMode}
                onChange={(e) => {
                  setMultiSheetMode(e.target.checked);
                  setSelectedAltId(null);
                }}
                className="h-4 w-4 accent-[#D97706]"
              />
            </label>

            {multiSheetMode && (
              <div className="space-y-2 pt-1 border-t border-[#E5DDD2]">
                <p className="text-[11px] text-[#5C524A]">
                  Select 2+ stock sheet sizes so the optimizer uses smaller sheets where parts fit cleanly.
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {sheetPresets.map((p) => {
                    const checked = multiPresetIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs border border-[#E5DDD2]"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMultiPreset(p.id)}
                            className="h-4 w-4 shrink-0 accent-[#D97706]"
                          />
                          <span className="truncate font-medium text-[#231F1D]">{p.name}</span>
                        </span>
                        <span className="font-mono-num text-[11px] text-[#5C524A] shrink-0">
                          {p.unitPriceLkr !== null ? formatCurrencyLkr(p.unitPriceLkr) : 'No price'}
                        </span>
                      </label>
                    );
                  })}
                  {customSheetAddedSizes.map((cs) => (
                    <div
                      key={cs.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs border border-[#E5DDD2]"
                    >
                      <span className="truncate font-medium text-[#231F1D]">{cs.label}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomSheetAddedSizes((prev) => prev.filter((x) => x.id !== cs.id))
                        }
                        aria-label={`Remove ${cs.label}`}
                        className="text-red-700 hover:underline text-[11px]"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-end gap-2 pt-1">
                  <div className="grid grid-cols-2 gap-2 flex-1">
                    <input
                      type="number"
                      aria-label="Extra sheet length mm"
                      value={customSheetLen}
                      onChange={(e) => setCustomSheetLen(e.target.value)}
                      placeholder="Len mm"
                      className="font-mono-num min-h-[34px] rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs"
                    />
                    <input
                      type="number"
                      aria-label="Extra sheet width mm"
                      value={customSheetWid}
                      onChange={(e) => setCustomSheetWid(e.target.value)}
                      placeholder="Wid mm"
                      className="font-mono-num min-h-[34px] rounded-lg border border-[#D0C3B4] bg-white px-2 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomStockSheet}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#231F1D] px-2.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Size</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {!multiSheetMode && selectedPresetId === 'custom' && (
            <div className="grid grid-cols-2 gap-3">
              <NumericUnitInput
                id="opt-custom-len"
                label="Sheet Length"
                value={customSheetLen}
                onChange={setCustomSheetLen}
                unitLabel="mm"
              />
              <NumericUnitInput
                id="opt-custom-wid"
                label="Sheet Width"
                value={customSheetWid}
                onChange={setCustomSheetWid}
                unitLabel="mm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <NumericUnitInput
              id="opt-kerf"
              label={t('optimizer.kerf')}
              value={kerfRaw}
              onChange={(v) => {
                setKerfRaw(v);
                setSelectedAltId(null);
              }}
              unitLabel="mm"
              error={kerfParsed === null ? t('validation.nonNegativeAmount') : undefined}
            />
            {!customMarginsMode ? (
              <NumericUnitInput
                id="opt-trim"
                label={t('optimizer.edgeTrim')}
                value={edgeTrimRaw}
                onChange={(v) => {
                  setEdgeTrimRaw(v);
                  setSelectedAltId(null);
                }}
                unitLabel="mm"
                error={edgeTrimParsed === null ? t('validation.nonNegativeAmount') : undefined}
              />
            ) : (
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setCustomMarginsMode(false)}
                  className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 text-xs font-semibold text-[#231F1D]"
                >
                  Use Uniform Trim
                </button>
              </div>
            )}
          </div>

          {customMarginsMode ? (
            <div className="grid grid-cols-4 gap-2 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] p-3">
              <NumericUnitInput
                id="opt-m-top"
                label="Top"
                value={marginTopRaw}
                onChange={setMarginTopRaw}
                unitLabel="mm"
              />
              <NumericUnitInput
                id="opt-m-right"
                label="Right"
                value={marginRightRaw}
                onChange={setMarginRightRaw}
                unitLabel="mm"
              />
              <NumericUnitInput
                id="opt-m-bottom"
                label="Bottom"
                value={marginBottomRaw}
                onChange={setMarginBottomRaw}
                unitLabel="mm"
              />
              <NumericUnitInput
                id="opt-m-left"
                label="Left"
                value={marginLeftRaw}
                onChange={setMarginLeftRaw}
                unitLabel="mm"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMarginTopRaw(edgeTrimRaw);
                setMarginRightRaw(edgeTrimRaw);
                setMarginBottomRaw(edgeTrimRaw);
                setMarginLeftRaw(edgeTrimRaw);
                setCustomMarginsMode(true);
              }}
              className="text-xs font-semibold text-[#B45309] hover:underline"
            >
              Configure separate Top / Right / Bottom / Left edge trim margins
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            <NumericUnitInput
              id="opt-min-offcut-len"
              label="Min Reusable Length"
              value={minOffcutLenRaw}
              onChange={setMinOffcutLenRaw}
              unitLabel="mm"
            />
            <NumericUnitInput
              id="opt-min-offcut-wid"
              label="Min Reusable Width"
              value={minOffcutWidRaw}
              onChange={setMinOffcutWidRaw}
              unitLabel="mm"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-[#231F1D] mb-2">
              {t('optimizer.sheetGrain')}
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E5DDD2] bg-[#F3ECE2] p-1">
              <button
                type="button"
                onClick={() => {
                  setSheetGrain('length');
                  setSelectedAltId(null);
                }}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  sheetGrain === 'length' ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                }`}
              >
                {t('optimizer.grainAlongLength')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSheetGrain('width');
                  setSelectedAltId(null);
                }}
                className={`min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  sheetGrain === 'width' ? 'bg-[#231F1D] text-white' : 'text-[#4A2E17]'
                }`}
              >
                {t('optimizer.grainAlongWidth')}
              </button>
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] px-4 py-2.5">
            <span className="text-sm font-medium text-[#231F1D]">
              {t('optimizer.allowRotation')}
            </span>
            <input
              type="checkbox"
              checked={allowRotation}
              onChange={(e) => {
                setAllowRotation(e.target.checked);
                setSelectedAltId(null);
              }}
              className="h-5 w-5 accent-[#D97706]"
            />
          </label>
        </div>

        {/* Parts List Editor */}
        <div className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Cutting Pieces ({totalInputPieceCount} pcs)
            </h3>
            <span className="text-xs font-medium text-[#5C524A]">
              {activeAlternative?.label ?? '2D Guillotine Nesting'}
            </span>
          </div>

          <form onSubmit={handleAddPart} className="space-y-3 border-b border-[#EFE8DE] pb-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-6">
              <input
                type="text"
                aria-label="Part name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t('cutlist.partNamePlaceholder')}
                className="min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm sm:col-span-2"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Part length"
                value={newLen}
                onChange={(e) => setNewLen(e.target.value)}
                placeholder="Length"
                className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Part width"
                value={newWid}
                onChange={(e) => setNewWid(e.target.value)}
                placeholder="Width"
                className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
              <select
                aria-label="Part unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as LengthUnit)}
                className="min-h-[42px] rounded-xl border border-[#D0C3B4] bg-white px-2 text-sm"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="numeric"
                aria-label="Part quantity"
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                placeholder="Qty"
                className="font-mono-num min-h-[42px] rounded-xl border border-[#D0C3B4] px-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label={t('grain.label')}
                value={newGrain}
                onChange={(e) => setNewGrain(e.target.value as GrainLock)}
                className="min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-3 text-xs font-medium text-[#231F1D]"
              >
                <option value="none">{t('grain.none')}</option>
                <option value="length">{t('grain.length')}</option>
                <option value="width">{t('grain.width')}</option>
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-4 text-xs font-semibold text-white hover:bg-[#3A332E]"
              >
                <Plus className="h-4 w-4" />
                <span>{t('cutlist.addPart')}</span>
              </button>
            </div>
            {partError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {partError}
              </p>
            )}
          </form>

          {parts.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5C524A]">{t('cutlist.emptyParts')}</p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-[#EFE8DE]">
              {parts.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: PIECE_PALETTE[idx % PIECE_PALETTE.length] }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#231F1D] truncate">{p.name}</p>
                      <p className="font-mono-num text-xs text-[#5C524A]">
                        {formatMeasure(p.length, 2)} × {formatMeasure(p.width, 2)} {p.unit} · Qty{' '}
                        {p.quantity}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`Grain rule for ${p.name}`}
                      value={p.grainLock}
                      onChange={(e) => handleUpdatePartGrain(p.id, e.target.value as GrainLock)}
                      className="min-h-[36px] rounded-lg border border-[#D0C3B4] bg-[#FAF7F2] px-2 text-xs text-[#231F1D]"
                    >
                      <option value="none">{t('grain.none')}</option>
                      <option value="length">{t('grain.length')}</option>
                      <option value="width">{t('grain.width')}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAltId(null);
                        setParts((prev) => prev.filter((x) => x.id !== p.id));
                      }}
                      aria-label={`${t('common.delete')} ${p.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Reusable Workshop Offcuts Pool */}
      <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[#EFE8DE] pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Reusable Offcut Inventory ({availableSavedOffcuts.length} available)
            </h3>
            <p className="text-xs text-[#5C524A]">
              Pack parts onto leftover workshop boards before cutting fresh full sheets.
            </p>
          </div>
          <label className="flex min-h-[40px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5DDD2] bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-semibold text-[#231F1D]">
            <input
              type="checkbox"
              checked={useSavedOffcuts}
              onChange={(e) => {
                setUseSavedOffcuts(e.target.checked);
                setSelectedAltId(null);
              }}
              className="h-4 w-4 accent-[#D97706]"
            />
            <span>Use Saved Offcuts First</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {availableSavedOffcuts.length === 0 ? (
              <p className="py-4 text-sm text-[#5C524A]">
                No available offcuts yet. Add a leftover board on the right or save reusable remnants directly from any cutting diagram below.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE8DE] max-h-52 overflow-y-auto">
                {availableSavedOffcuts.map((off) => {
                  const checked = selectedOffcutIds.includes(off.id);
                  return (
                    <div key={off.id} className="flex items-center justify-between gap-3 py-2.5">
                      <label className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOffcutSelection(off.id)}
                          disabled={!useSavedOffcuts}
                          className="h-4 w-4 shrink-0 accent-[#D97706]"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#231F1D] truncate">
                            {off.label}
                          </p>
                          <p className="font-mono-num text-xs text-[#5C524A]">
                            {Math.round(off.lengthMm)} × {Math.round(off.widthMm)} mm ·{' '}
                            {off.thicknessMm} mm · {t(`grain.${off.grainDirection}`)}
                          </p>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => void onDeleteOffcut(off.id)}
                        aria-label={`Delete offcut ${off.label}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#5C524A] hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Consumed Offcut Inventory Sync Action */}
            {displayedOffcutUsage.length > 0 && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      {displayedOffcutUsage.length} Saved Offcut(s) Utilised in Layout
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      {displayedOffcutUsage
                        .map(
                          (u) =>
                            `${u.label} (${u.piecesCut} cut${u.remainingReusableOffcuts.length > 0 ? `, ${u.remainingReusableOffcuts.length} leftover strip` : ''})`
                        )
                        .join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleApplyUsedOffcutsAndRemnants()}
                    disabled={applyingOffcuts}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span>
                      {applyingOffcuts ? 'Updating...' : 'Mark Used & Save Leftover Remnants'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {offcutAppliedMessage && (
              <p className="text-xs font-semibold text-emerald-800" role="status">
                {offcutAppliedMessage}
              </p>
            )}
          </div>

          <form
            onSubmit={handleAddCustomOffcut}
            className="space-y-3 rounded-xl border border-[#EFE8DE] bg-[#FAF7F2] p-4 lg:col-span-5"
          >
            <p className="text-xs font-bold text-[#231F1D]">Add Available Offcut Board</p>
            <input
              type="text"
              aria-label="Offcut label"
              value={offcutLabel}
              onChange={(e) => setOffcutLabel(e.target.value)}
              placeholder="e.g. Leftover Melamine Strip"
              className="min-h-[40px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                inputMode="decimal"
                aria-label="Offcut length"
                value={offcutLen}
                onChange={(e) => setOffcutLen(e.target.value)}
                placeholder="Length"
                className="font-mono-num min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-sm"
              />
              <input
                type="number"
                inputMode="decimal"
                aria-label="Offcut width"
                value={offcutWid}
                onChange={(e) => setOffcutWid(e.target.value)}
                placeholder="Width"
                className="font-mono-num min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-sm"
              />
              <select
                aria-label="Offcut unit"
                value={offcutUnit}
                onChange={(e) => setOffcutUnit(e.target.value as LengthUnit)}
                className="min-h-[40px] rounded-xl border border-[#D0C3B4] bg-white px-2 text-sm"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="Offcut grain direction"
                value={offcutGrain}
                onChange={(e) => setOffcutGrain(e.target.value as GrainLock)}
                className="min-h-[38px] rounded-xl border border-[#D0C3B4] bg-white px-2.5 text-xs"
              >
                <option value="none">{t('grain.none')}</option>
                <option value="length">{t('grain.length')}</option>
                <option value="width">{t('grain.width')}</option>
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#231F1D] px-3.5 text-xs font-semibold text-white hover:bg-[#3A332E]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Offcut</span>
              </button>
            </div>
            {offcutError && (
              <p className="text-xs font-medium text-red-700" role="alert">
                {offcutError}
              </p>
            )}
          </form>
        </div>
      </section>

      {/* AI Advice Banner (when requested or error) */}
      {(aiAdvice || aiError) && (
        <section className="no-print rounded-2xl border border-[#D97706] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#D97706]" />
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                AI Workshop Cutting Guidance
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setAiAdvice(null);
                setAiError('');
              }}
              className="text-xs font-semibold text-[#5C524A] hover:text-[#231F1D]"
            >
              Dismiss
            </button>
          </div>
          {aiError ? (
            <p className="text-sm text-amber-900">{aiError}</p>
          ) : (
            aiAdvice && (
              <div className="space-y-4">
                <p className="text-sm text-[#231F1D]">{aiAdvice.summary}</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <p className="text-xs font-bold text-[#4A2E17] mb-1.5">Recommended Cut Order</p>
                    <ol className="list-decimal pl-4 space-y-1 text-xs text-[#231F1D]">
                      {aiAdvice.cuttingSequence.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#4A2E17] mb-1.5">Waste Reduction Tips</p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-[#231F1D]">
                      {aiAdvice.wasteReductionTips.map((tip, i) => (
                        <li key={i}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#4A2E17] mb-1.5">Offcut Reuse Ideas</p>
                    <ul className="list-disc pl-4 space-y-1 text-xs text-[#231F1D]">
                      {aiAdvice.offcutReuseIdeas.map((idea, i) => (
                        <li key={i}>{idea}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )
          )}
        </section>
      )}

      {/* Material Fit Validation Banner */}
      {totalInputPieceCount > 0 && result.unplacedParts.length === 0 && result.valid && (
        <div className="no-print flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-950">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            Fit Verified: All {totalInputPieceCount} pieces fit available stock ({displayedBreakdown}) with{' '}
            {formatMeasure(result.kerfMm, 1)} mm blade kerf and edge trim margins applied.
          </span>
        </div>
      )}

      {/* Unplaced Parts Warning */}
      {result.unplacedParts.length > 0 && (
        <div className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 space-y-1.5">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <span>Unplaced Components ({result.unplacedParts.length})</span>
          </div>
          <ul className="list-disc pl-6 text-xs space-y-1">
            {result.unplacedParts.map((up) => (
              <li key={up.partId}>
                <strong>{up.name}</strong> ({formatMeasure(up.lengthMm, 1)} ×{' '}
                {formatMeasure(up.widthMm, 1)} mm, Qty {up.quantity}) —{' '}
                {up.reason === 'grain_rotation_blocked'
                  ? 'Grain lock prevents rotating this piece to fit sheet orientation.'
                  : up.reason === 'stock_exhausted'
                    ? 'Available stock sheet quantity limit reached.'
                    : 'Exceeds usable sheet dimensions after edge trim margins.'}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Optimisation Summary Metrics */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-4 text-white">
          <p className="text-xs text-[#C4B7A6]">Boards Needed</p>
          <p className="font-mono-num mt-1 text-3xl font-extrabold text-[#F59E0B]">
            {displayedFullSheets}
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#D6CBC0]">{displayedBreakdown}</p>
        </div>
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs text-[#5C524A]">{t('optimizer.utilization')}</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {formatMeasure(displayedUtilPercent, 1)}%
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
            {formatMeasure(displayedUsedSqM, 3)} m² net · {formatMeasure(displayedRecoveryPercent, 1)}% w/ offcuts
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs text-[#5C524A]">{t('optimizer.waste')}</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#6B4423]">
            {formatMeasure(displayedWastePercent, 1)}%
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
            {formatMeasure(displayedWasteSqM, 3)} m² leftover
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs text-[#5C524A]">Reusable Offcuts &amp; Stock Cost</p>
          <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
            {displayedTotalReusable} pcs
          </p>
          <p className="font-mono-num mt-0.5 text-xs text-[#5C524A]">
            {formatMeasure(displayedReusableAreaSqM, 2)} m² ·{' '}
            {displayedEstCostLkr !== null
              ? formatCurrencyLkr(displayedEstCostLkr)
              : 'Set sheet price in Materials'}
          </p>
        </div>
      </section>

      {/* Compare Alternative Layouts Strip */}
      {result.alternatives.length > 1 && (
        <section className="no-print rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#231F1D]">
                Compare Alternative Cutting Layouts ({result.alternatives.length})
              </h3>
              <p className="text-xs text-[#5C524A]">
                Select any nesting option to compare sheet count, material utilisation, and reusable offcut yield.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#4A2E17]">
              <input
                type="checkbox"
                checked={showCutTables}
                onChange={(e) => setShowCutTables(e.target.checked)}
                className="h-4 w-4 accent-[#D97706]"
              />
              <span>Show Printable Cut Tables</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {result.alternatives.map((alt) => {
              const isActive = activeAlternative?.id === alt.id;
              return (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => {
                    setSelectedAltId(alt.id);
                    setSelectedPiece(null);
                  }}
                  className={`text-left rounded-xl border p-3.5 transition-colors ${
                    isActive
                      ? 'border-[#D97706] bg-[#FEF3C7]/35 ring-1 ring-[#D97706]'
                      : 'border-[#E5DDD2] bg-[#FAF7F2] hover:border-[#B45309]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#231F1D]">{alt.label}</p>
                    {isActive && (
                      <span className="shrink-0 rounded bg-[#D97706] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="font-mono-num mt-1 text-xs font-semibold text-[#4A2E17]">
                    {alt.sheetBreakdownSummary}
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2 border-t border-[#E5DDD2]/80 pt-2 text-[11px]">
                    <div>
                      <span className="text-[#5C524A] block">Utilised</span>
                      <span className="font-mono-num font-bold text-[#231F1D]">
                        {formatMeasure(alt.overallUtilizationPercent, 1)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5C524A] block">Reusable</span>
                      <span className="font-mono-num font-bold text-emerald-800">
                        {formatMeasure(alt.reusableOffcutAreaSqM, 2)} m²
                      </span>
                    </div>
                    <div>
                      <span className="text-[#5C524A] block">Est. Cost</span>
                      <span className="font-mono-num font-bold text-[#231F1D]">
                        {alt.estimatedFullSheetCostLkr !== null
                          ? formatCurrencyLkr(alt.estimatedFullSheetCostLkr)
                          : 'Price unset'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Selected Piece Inspector */}
      {selectedPiece && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D97706] bg-[#FEF3C7]/50 px-5 py-3.5 text-sm">
          <div>
            <p className="font-bold text-[#231F1D]">
              {selectedPiece.name} {selectedPiece.rotated ? '(Rotated 90°)' : ''}
            </p>
            <p className="font-mono-num text-xs text-[#4A2E17]">
              Cut Size: {formatMeasure(selectedPiece.placedWidthMm, 1)} ×{' '}
              {formatMeasure(selectedPiece.placedHeightMm, 1)} mm (
              {formatMeasure(fromMm(selectedPiece.placedWidthMm, 'in'), 2)} ×{' '}
              {formatMeasure(fromMm(selectedPiece.placedHeightMm, 'in'), 2)} in) · Position X:{' '}
              {formatMeasure(selectedPiece.xMm, 1)} mm, Y: {formatMeasure(selectedPiece.yMm, 1)} mm
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedPiece(null)}
            className="text-xs font-semibold text-[#6B4423] hover:underline"
          >
            Clear selection
          </button>
        </div>
      )}

      {/* Interactive SVG Cutting Diagrams + Printable Cut Maps */}
      <div className="space-y-6">
        {displayedSheets.map((sheet) => (
          <section
            key={sheet.sheetIndex}
            className="print-surface rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#231F1D]">
                  {sheet.sheetSource === 'offcut'
                    ? `Board ${sheet.sheetIndex} · Offcut Stock: ${sheet.sourceLabel}`
                    : `Board ${sheet.sheetIndex} of ${displayedSheets.length} · ${sheet.sourceLabel}`}
                </h3>
                <p className="font-mono-num text-xs text-[#5C524A]">
                  {Math.round(sheet.sheetLengthMm)} × {Math.round(sheet.sheetWidthMm)} mm ·{' '}
                  {sheet.placements.length} pcs · Utilisation{' '}
                  {formatMeasure(sheet.utilizationPercent, 1)}% · Waste{' '}
                  {formatMeasure(sheet.wastePercent, 1)}%
                  {sheet.trimMm > 0
                    ? ` · Trim ${sheet.marginsMm.top}/${sheet.marginsMm.right}/${sheet.marginsMm.bottom}/${sheet.marginsMm.left} mm`
                    : ''}
                </p>
              </div>
              <span className="text-xs font-medium text-[#6B4423]">
                {sheet.sheetGrain === 'length' ? 'Grain → Horizontal' : 'Grain ↓ Vertical'}
              </span>
            </div>

            <div className="w-full overflow-hidden rounded-xl border border-[#D0C3B4] bg-[#F5EFE6]">
              <svg
                viewBox={`0 0 ${sheet.sheetLengthMm} ${sheet.sheetWidthMm}`}
                className="w-full h-auto block"
                role="img"
                aria-label={`Cutting layout for Board ${sheet.sheetIndex}`}
              >
                <defs>
                  <pattern
                    id={`grain-${sheet.sheetIndex}`}
                    width={sheet.sheetGrain === 'length' ? 160 : 48}
                    height={sheet.sheetGrain === 'length' ? 48 : 160}
                    patternUnits="userSpaceOnUse"
                  >
                    {sheet.sheetGrain === 'length' ? (
                      <line
                        x1="0"
                        y1="24"
                        x2="160"
                        y2="24"
                        stroke="#DFD3C3"
                        strokeWidth="3"
                      />
                    ) : (
                      <line
                        x1="24"
                        y1="0"
                        x2="24"
                        y2="160"
                        stroke="#DFD3C3"
                        strokeWidth="3"
                      />
                    )}
                  </pattern>
                </defs>

                <rect
                  x={0}
                  y={0}
                  width={sheet.sheetLengthMm}
                  height={sheet.sheetWidthMm}
                  fill="#EFE5D8"
                />
                <rect
                  x={0}
                  y={0}
                  width={sheet.sheetLengthMm}
                  height={sheet.sheetWidthMm}
                  fill={`url(#grain-${sheet.sheetIndex})`}
                />

                {sheet.trimMm > 0 && (
                  <rect
                    x={sheet.marginsMm.left}
                    y={sheet.marginsMm.top}
                    width={sheet.usableWidthMm}
                    height={sheet.usableHeightMm}
                    fill="none"
                    stroke="#A39280"
                    strokeWidth="4"
                    strokeDasharray="18 12"
                  />
                )}

                {/* Leftover Free Regions + Reusable Highlight */}
                {sheet.freeRects.map((fr, fIdx) => {
                  const isReusable =
                    Math.max(fr.w, fr.h) >= minOffcutLenParsed &&
                    Math.min(fr.w, fr.h) >= minOffcutWidParsed;
                  const showFreeLabel = isReusable && fr.w > 240 && fr.h > 140;
                  const freeFont = Math.min(Math.max(22, Math.min(fr.w, fr.h) * 0.12), 42);
                  return (
                    <g key={fIdx}>
                      <rect
                        x={fr.x}
                        y={fr.y}
                        width={fr.w}
                        height={fr.h}
                        fill={isReusable ? 'rgba(22, 163, 74, 0.12)' : 'rgba(255,255,255,0.35)'}
                        stroke={isReusable ? '#15803D' : '#C5B5A2'}
                        strokeWidth={isReusable ? 4 : 2}
                        strokeDasharray="12 10"
                      />
                      {showFreeLabel && (
                        <text
                          x={fr.x + fr.w / 2}
                          y={fr.y + fr.h / 2}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#14532D"
                          fontSize={freeFont}
                          fontWeight="600"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          Offcut {Math.round(fr.w)}×{Math.round(fr.h)}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Placed Cut Pieces */}
                {sheet.placements.map((piece) => {
                  const fill = colorMap.get(piece.partId) ?? '#8B5E3C';
                  const isSelected = selectedPiece?.instanceId === piece.instanceId;
                  const stepIdx =
                    sheet.cutSteps.find((s) => s.instanceId === piece.instanceId)?.stepNumber ?? 0;
                  const fontSize = Math.min(
                    Math.max(24, Math.min(piece.placedWidthMm, piece.placedHeightMm) * 0.14),
                    52
                  );
                  const showDetails = piece.placedWidthMm > 180 && piece.placedHeightMm > 120;

                  return (
                    <g
                      key={piece.instanceId}
                      onClick={() => setSelectedPiece(piece)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={piece.xMm}
                        y={piece.yMm}
                        width={piece.placedWidthMm}
                        height={piece.placedHeightMm}
                        fill={fill}
                        fillOpacity={isSelected ? 0.95 : 0.85}
                        stroke={isSelected ? '#231F1D' : '#FAF7F2'}
                        strokeWidth={isSelected ? 10 : 4}
                      />
                      {showDetails && (
                        <>
                          <text
                            x={piece.xMm + piece.placedWidthMm / 2}
                            y={piece.yMm + piece.placedHeightMm / 2 - fontSize * 0.35}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#FFFFFF"
                            fontSize={fontSize}
                            fontWeight="700"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                          >
                            #{stepIdx} {piece.name.slice(0, 16)}
                            {piece.rotated ? ' (R)' : ''}
                          </text>
                          <text
                            x={piece.xMm + piece.placedWidthMm / 2}
                            y={piece.yMm + piece.placedHeightMm / 2 + fontSize * 0.8}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            fill="#FEF3C7"
                            fontSize={fontSize * 0.78}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {Math.round(piece.placedWidthMm)} × {Math.round(piece.placedHeightMm)} mm
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Piece Legend */}
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[#5C524A]">
              {sheet.placements.map((p) => (
                <button
                  key={p.instanceId}
                  type="button"
                  onClick={() => setSelectedPiece(p)}
                  className="inline-flex items-center gap-1.5 hover:text-[#231F1D]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: colorMap.get(p.partId) ?? '#8B5E3C' }}
                  />
                  <span className="font-medium text-[#231F1D]">{p.name}</span>
                  <span className="font-mono-num">
                    ({Math.round(p.placedWidthMm)}×{Math.round(p.placedHeightMm)})
                  </span>
                  {p.rotated && (
                    <RotateCw className="h-3 w-3 text-[#B45309]" aria-label="Rotated 90 degrees" />
                  )}
                  {p.grainLock !== 'none' && (
                    <Lock className="h-3 w-3 text-[#6B4423]" aria-label="Grain locked" />
                  )}
                </button>
              ))}
            </div>

            {/* Printable Saw Cut Sequence Table */}
            {showCutTables && sheet.cutSteps.length > 0 && (
              <div className="border-t border-[#EFE8DE] pt-3 overflow-x-auto">
                <p className="text-xs font-bold text-[#231F1D] mb-2">
                  Saw Cut Sequence — Board {sheet.sheetIndex}
                </p>
                <table className="w-full min-w-[540px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E5DDD2] text-[#5C524A]">
                      <th className="py-1.5 pr-2">#</th>
                      <th className="py-1.5 pr-3">Component</th>
                      <th className="py-1.5 px-2 text-right">Cut Size (mm)</th>
                      <th className="py-1.5 px-2 text-right">Origin X, Y (mm)</th>
                      <th className="py-1.5 px-2">Rotation</th>
                      <th className="py-1.5 pl-2">Grain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE8DE]/70">
                    {sheet.cutSteps.map((step) => (
                      <tr key={step.instanceId}>
                        <td className="font-mono-num py-1.5 pr-2 font-bold text-[#B45309]">
                          #{step.stepNumber}
                        </td>
                        <td className="py-1.5 pr-3 font-medium text-[#231F1D]">
                          {step.pieceName}
                        </td>
                        <td className="font-mono-num py-1.5 px-2 text-right text-[#231F1D]">
                          {Math.round(step.cutWidthMm)} × {Math.round(step.cutHeightMm)}
                        </td>
                        <td className="font-mono-num py-1.5 px-2 text-right text-[#5C524A]">
                          {Math.round(step.xMm)}, {Math.round(step.yMm)}
                        </td>
                        <td className="py-1.5 px-2 text-[#5C524A]">
                          {step.rotated ? '90° Rotated' : 'As Entered'}
                        </td>
                        <td className="py-1.5 pl-2 text-[#5C524A]">
                          {step.grainLock === 'none' ? 'Free' : `Lock ${step.grainLock}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Reusable Offcuts From This Sheet */}
            {sheet.reusableOffcuts.length > 0 && (
              <div className="no-print border-t border-[#EFE8DE] pt-3 space-y-2">
                <p className="text-xs font-bold text-[#14532D]">
                  Reusable Offcuts from Board {sheet.sheetIndex}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {sheet.reusableOffcuts.map((cand) => {
                    const alreadySaved = savedCandidateIds.includes(cand.id);
                    return (
                      <div
                        key={cand.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#D0C3B4] bg-[#FAF7F2] px-3 py-2"
                      >
                        <div>
                          <p className="font-mono-num text-xs font-bold text-[#231F1D]">
                            {Math.round(cand.lengthMm)} × {Math.round(cand.widthMm)} mm
                          </p>
                          <p className="font-mono-num text-[11px] text-[#5C524A]">
                            {formatMeasure(cand.areaSqM, 2)} m² usable
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleSaveReusableRemnant(cand)}
                          disabled={alreadySaved}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D0C3B4] bg-white px-2.5 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] disabled:opacity-60"
                        >
                          {alreadySaved ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-700" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3.5 w-3.5 text-[#D97706]" />
                              <span>Save Offcut</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
