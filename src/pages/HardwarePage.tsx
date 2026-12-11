import React, { useMemo, useState } from 'react';
import { Calculator, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { CostLineItem, LengthUnit } from '../types/karumate';
import { useI18n } from '../i18n/I18nContext';
import { NumericUnitInput } from '../components/NumericUnitInput';
import {
  DEFAULT_HARDWARE_PRICES,
  DEFAULT_HARDWARE_RULES,
  calculateHardwareEstimate,
  hardwareToCostLineItems,
  type HardwarePricesLkr,
  type HardwareRules,
} from '../calculations/hardware';
import {
  LENGTH_UNITS,
  formatCurrencyLkr,
  formatMeasure,
  parseNonNegativeNumber,
  parseStrictPositiveNumber,
} from '../calculations/units';

interface HardwarePageProps {
  defaultUnit: LengthUnit;
  onSendToCostCalculator: (
    title: string,
    projectId: string | null,
    items: CostLineItem[]
  ) => void;
}

export const HardwarePage: React.FC<HardwarePageProps> = ({
  defaultUnit,
  onSendToCostCalculator,
}) => {
  const { t } = useI18n();
  const [unit, setUnit] = useState<LengthUnit>(defaultUnit === 'm' ? 'mm' : defaultUnit);
  const [projectTitle, setProjectTitle] = useState('Wardrobe Hardware');
  const [cabWidth, setCabWidth] = useState('1200');
  const [cabHeight, setCabHeight] = useState('2100');
  const [cabDepth, setCabDepth] = useState('550');
  const [doorCount, setDoorCount] = useState('2');
  const [doorHeight, setDoorHeight] = useState('1950');
  const [drawerCount, setDrawerCount] = useState('2');
  const [shelfCount, setShelfCount] = useState('4');
  const [shelfSpanWidth, setShelfSpanWidth] = useState('570');
  const [modulesCount, setModulesCount] = useState('2');

  const [showRulesPanel, setShowRulesPanel] = useState(true);
  const [rules, setRules] = useState<HardwareRules>(DEFAULT_HARDWARE_RULES);
  const [pricesRaw, setPricesRaw] = useState<Record<keyof HardwarePricesLkr, string>>({
    hingePriceLkr: '',
    handlePriceLkr: '',
    slidePairPriceLkr: '',
    screwPriceLkr: '',
    shelfPinPriceLkr: '',
    bracketPriceLkr: '',
  });

  const parsedPrices: HardwarePricesLkr = useMemo(
    () => ({
      hingePriceLkr: parseNonNegativeNumber(pricesRaw.hingePriceLkr),
      handlePriceLkr: parseNonNegativeNumber(pricesRaw.handlePriceLkr),
      slidePairPriceLkr: parseNonNegativeNumber(pricesRaw.slidePairPriceLkr),
      screwPriceLkr: parseNonNegativeNumber(pricesRaw.screwPriceLkr),
      shelfPinPriceLkr: parseNonNegativeNumber(pricesRaw.shelfPinPriceLkr),
      bracketPriceLkr: parseNonNegativeNumber(pricesRaw.bracketPriceLkr),
    }),
    [pricesRaw]
  );

  const result = useMemo(
    () =>
      calculateHardwareEstimate({
        unit,
        cabinetWidth: parseStrictPositiveNumber(cabWidth) ?? 0,
        cabinetHeight: parseStrictPositiveNumber(cabHeight) ?? 0,
        cabinetDepth: parseStrictPositiveNumber(cabDepth) ?? 0,
        doorCount: parseNonNegativeNumber(doorCount) ?? 0,
        doorHeight: parseNonNegativeNumber(doorHeight) ?? 0,
        drawerCount: parseNonNegativeNumber(drawerCount) ?? 0,
        adjustableShelfCount: parseNonNegativeNumber(shelfCount) ?? 0,
        shelfSpanWidth: parseNonNegativeNumber(shelfSpanWidth) ?? 0,
        carcassModulesCount: parseStrictPositiveNumber(modulesCount) ?? 1,
        rules,
        prices: parsedPrices,
      }),
    [
      unit,
      cabWidth,
      cabHeight,
      cabDepth,
      doorCount,
      doorHeight,
      drawerCount,
      shelfCount,
      shelfSpanWidth,
      modulesCount,
      rules,
      parsedPrices,
    ]
  );

  const handlePriceKey = (key: keyof HardwarePricesLkr, value: string) => {
    setPricesRaw((prev) => ({ ...prev, [key]: value }));
  };

  const priceKeyForRow: Record<string, keyof HardwarePricesLkr> = {
    hinges: 'hingePriceLkr',
    handles: 'handlePriceLkr',
    slides: 'slidePairPriceLkr',
    screws: 'screwPriceLkr',
    shelfPins: 'shelfPinPriceLkr',
    brackets: 'bracketPriceLkr',
  };

  const handleSendToCost = () => {
    if (!result.valid) return;
    onSendToCostCalculator(
      projectTitle.trim() || 'Furniture Hardware',
      null,
      hardwareToCostLineItems(result.rows)
    );
  };

  const handleResetRules = () => {
    setRules(DEFAULT_HARDWARE_RULES);
    setPricesRaw({
      hingePriceLkr: '',
      handlePriceLkr: '',
      slidePairPriceLkr: '',
      screwPriceLkr: '',
      shelfPinPriceLkr: '',
      bracketPriceLkr: '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#231F1D]">{t('hardware.title')}</h2>
          <p className="mt-1 text-sm text-[#5C524A]">{t('hardware.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRulesPanel((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D0C3B4] bg-white px-3.5 py-2 text-xs font-semibold text-[#231F1D] hover:bg-[#F3ECE2] whitespace-nowrap"
          >
            <SlidersHorizontal className="h-4 w-4 text-[#6B4423]" />
            <span>{showRulesPanel ? 'Hide Rules' : 'Configure Rules'}</span>
          </button>
          <button
            type="button"
            onClick={handleSendToCost}
            disabled={!result.valid}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 whitespace-nowrap"
          >
            <Calculator className="h-4 w-4" />
            <span>Send to Cost Calculator</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Furniture Dimensions & Counts */}
        <section className="space-y-4 rounded-2xl border border-[#E5DDD2] bg-white p-5 lg:col-span-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="hw-title" className="block text-sm font-medium text-[#231F1D] mb-1">
                Build Label
              </label>
              <input
                id="hw-title"
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] px-3 text-sm text-[#231F1D]"
              />
            </div>
            <div>
              <label htmlFor="hw-unit" className="block text-sm font-medium text-[#231F1D] mb-1">
                {t('measure.unit')}
              </label>
              <select
                id="hw-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as LengthUnit)}
                className="min-h-[44px] w-full rounded-xl border border-[#D0C3B4] bg-white px-3 text-sm font-semibold text-[#231F1D]"
              >
                {LENGTH_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <NumericUnitInput
              id="hw-w"
              label="Width"
              value={cabWidth}
              onChange={setCabWidth}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="hw-h"
              label="Height"
              value={cabHeight}
              onChange={setCabHeight}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="hw-d"
              label="Depth"
              value={cabDepth}
              onChange={setCabDepth}
              unitLabel={unit}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-[#EFE8DE] pt-3">
            <NumericUnitInput
              id="hw-doors"
              label="Doors"
              value={doorCount}
              onChange={setDoorCount}
              unitLabel="pcs"
              step="1"
            />
            <NumericUnitInput
              id="hw-door-h"
              label="Door Leaf Height"
              value={doorHeight}
              onChange={setDoorHeight}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="hw-drawers"
              label="Drawers"
              value={drawerCount}
              onChange={setDrawerCount}
              unitLabel="pcs"
              step="1"
            />
            <NumericUnitInput
              id="hw-shelves"
              label="Adjustable Shelves"
              value={shelfCount}
              onChange={setShelfCount}
              unitLabel="pcs"
              step="1"
            />
            <NumericUnitInput
              id="hw-shelf-span"
              label="Shelf Span Width"
              value={shelfSpanWidth}
              onChange={setShelfSpanWidth}
              unitLabel={unit}
            />
            <NumericUnitInput
              id="hw-modules"
              label="Carcass Bays / Boxes"
              value={modulesCount}
              onChange={setModulesCount}
              unitLabel="units"
              step="1"
            />
          </div>
        </section>

        {/* Hardware Estimate Table & Rules */}
        <section className="space-y-5 lg:col-span-7">
          {result.valid && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#E5DDD2] bg-[#231F1D] p-4 text-white">
                <p className="text-xs text-[#C4B7A6]">Hinges per Door</p>
                <p className="font-mono-num mt-1 text-2xl font-extrabold text-[#F59E0B]">
                  {result.hingesPerDoor} pcs
                </p>
                <p className="font-mono-num text-[11px] text-[#D6CBC0]">
                  Rule: &gt; {rules.hingeHeightThresholdMm} mm adds 1 per {rules.hingeStepMm} mm
                </p>
              </div>
              <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
                <p className="text-xs text-[#5C524A]">Recommended Slide</p>
                <p className="font-mono-num mt-1 text-2xl font-bold text-[#231F1D]">
                  {result.recommendedSlideLengthMm} mm
                </p>
                <p className="font-mono-num text-[11px] text-[#5C524A]">
                  Allows {rules.slideRearClearanceMm} mm back gap
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[#E5DDD2] bg-white p-4">
                <p className="text-xs text-[#5C524A]">Total Hardware (LKR)</p>
                <p className="font-mono-num mt-1 text-xl font-bold text-[#B45309]">
                  {result.totalHardwareCostLkr !== null
                    ? formatCurrencyLkr(result.totalHardwareCostLkr)
                    : 'Set prices below'}
                </p>
                <p className="text-[11px] text-[#5C524A]">
                  {result.pricedItemsCount} priced item line(s)
                </p>
              </div>
            </div>
          )}

          {/* Breakdown & Editable LKR Unit Prices */}
          <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-[#231F1D]">
              Hardware Schedule &amp; LKR Unit Pricing
            </h3>
            {!result.valid ? (
              <p className="text-sm text-amber-800">Enter positive cabinet width, height, and depth.</p>
            ) : (
              <div className="divide-y divide-[#EFE8DE]">
                {result.rows.map((row) => {
                  const pKey = priceKeyForRow[row.key];
                  return (
                    <div
                      key={row.key}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#231F1D]">{row.label}</p>
                        <p className="text-xs text-[#5C524A]">{row.spec}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right min-w-[76px]">
                          <p className="font-mono-num text-sm font-bold text-[#231F1D]">
                            {row.quantity} {row.unitLabel}
                          </p>
                          {row.lineTotalLkr !== null && (
                            <p className="font-mono-num text-xs font-semibold text-[#B45309]">
                              {formatCurrencyLkr(row.lineTotalLkr)}
                            </p>
                          )}
                        </div>
                        <div className="w-32">
                          <input
                            type="number"
                            inputMode="decimal"
                            aria-label={`${row.label} unit price LKR`}
                            value={pricesRaw[pKey]}
                            onChange={(e) => handlePriceKey(pKey, e.target.value)}
                            placeholder="Unit LKR"
                            className="font-mono-num min-h-[38px] w-full rounded-lg border border-[#D0C3B4] px-2.5 text-xs text-[#231F1D]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* User-Configurable Carpenter Rules */}
          {showRulesPanel && (
            <div className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-[#EFE8DE] pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#231F1D]">
                    Configurable Workshop Hardware Rules
                  </h3>
                  <p className="text-xs text-[#5C524A]">
                    Adjust threshold spacing, clearances, and screw safety reserves for your shop standards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetRules}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B4423] hover:text-[#D97706]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <NumericUnitInput
                  id="rule-hinge-thresh"
                  label="Extra Hinge Door Height"
                  value={String(rules.hingeHeightThresholdMm)}
                  onChange={(v) =>
                    setRules((r) => ({ ...r, hingeHeightThresholdMm: Math.max(200, Number(v) || 0) }))
                  }
                  unitLabel="mm"
                />
                <NumericUnitInput
                  id="rule-hinge-step"
                  label="Step per Extra Hinge"
                  value={String(rules.hingeStepMm)}
                  onChange={(v) =>
                    setRules((r) => ({ ...r, hingeStepMm: Math.max(150, Number(v) || 150) }))
                  }
                  unitLabel="mm"
                />
                <NumericUnitInput
                  id="rule-screws-hinge"
                  label="Screws per Hinge"
                  value={String(rules.screwsPerHinge)}
                  onChange={(v) =>
                    setRules((r) => ({ ...r, screwsPerHinge: Math.max(1, Number(v) || 1) }))
                  }
                  unitLabel="pcs"
                  step="1"
                />
                <NumericUnitInput
                  id="rule-slide-clear"
                  label="Slide Rear Clearance"
                  value={String(rules.slideRearClearanceMm)}
                  onChange={(v) =>
                    setRules((r) => ({ ...r, slideRearClearanceMm: Math.max(0, Number(v) || 0) }))
                  }
                  unitLabel="mm"
                />
                <NumericUnitInput
                  id="rule-wide-shelf"
                  label="6-Pin Wide Shelf Width"
                  value={String(rules.wideShelfThresholdMm)}
                  onChange={(v) =>
                    setRules((r) => ({ ...r, wideShelfThresholdMm: Math.max(300, Number(v) || 300) }))
                  }
                  unitLabel="mm"
                />
                <NumericUnitInput
                  id="rule-screw-spare"
                  label="Spare Screw Reserve"
                  value={String(rules.spareScrewPercent)}
                  onChange={(v) =>
                    setRules((r) => ({
                      ...r,
                      spareScrewPercent: Math.min(100, Math.max(0, Number(v) || 0)),
                    }))
                  }
                  unitLabel="%"
                />
              </div>

              <p className="font-mono-num text-[11px] text-[#5C524A]">
                Active rules: {formatMeasure(rules.minHingesPerDoor, 0)}+ hinges/door ·{' '}
                {rules.handlesPerDoor} handle/door · {rules.handlesPerDrawer} handle/drawer ·{' '}
                {rules.bracketsPerCornerSet} brackets/carcass unit
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
