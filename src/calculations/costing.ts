import type { CostLineItem, PricingMode } from '../types/karumate';
import { formatCurrencyLkr, parseNonNegativeNumber } from './units';

export interface CostInput {
  materialItems: CostLineItem[];
  labourCostRaw: string | number;
  transportCostRaw: string | number;
  additionalExpensesRaw: string | number;
  profitPercentRaw: string | number;
  pricingMode: PricingMode;
}

export interface CostCalculationResult {
  valid: boolean;
  errors: {
    labour?: string;
    transport?: string;
    additional?: string;
    profitPercent?: string;
  };
  materialTotalLkr: number;
  labourCostLkr: number;
  transportCostLkr: number;
  additionalExpensesLkr: number;
  subtotalCostLkr: number;
  profitPercent: number;
  profitAmountLkr: number;
  finalQuotationLkr: number;
  effectiveMarginPercent: number;
}

export function calculateCostEstimate(input: CostInput): CostCalculationResult {
  const labour = parseNonNegativeNumber(input.labourCostRaw === '' ? 0 : input.labourCostRaw);
  const transport = parseNonNegativeNumber(input.transportCostRaw === '' ? 0 : input.transportCostRaw);
  const additional = parseNonNegativeNumber(
    input.additionalExpensesRaw === '' ? 0 : input.additionalExpensesRaw
  );
  const profitPct = parseNonNegativeNumber(input.profitPercentRaw === '' ? 0 : input.profitPercentRaw);

  const errors: CostCalculationResult['errors'] = {};
  if (labour === null) errors.labour = 'validation.nonNegativeAmount';
  if (transport === null) errors.transport = 'validation.nonNegativeAmount';
  if (additional === null) errors.additional = 'validation.nonNegativeAmount';
  if (profitPct === null) {
    errors.profitPercent = 'validation.nonNegativeAmount';
  } else if (input.pricingMode === 'margin' && profitPct >= 100) {
    errors.profitPercent = 'validation.marginBelow100';
  }

  const materialTotalLkr = input.materialItems.reduce(
    (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unitPriceLkr),
    0
  );

  if (
    Object.keys(errors).length > 0 ||
    labour === null ||
    transport === null ||
    additional === null ||
    profitPct === null
  ) {
    return {
      valid: false,
      errors,
      materialTotalLkr,
      labourCostLkr: 0,
      transportCostLkr: 0,
      additionalExpensesLkr: 0,
      subtotalCostLkr: 0,
      profitPercent: 0,
      profitAmountLkr: 0,
      finalQuotationLkr: 0,
      effectiveMarginPercent: 0,
    };
  }

  const subtotalCostLkr = materialTotalLkr + labour + transport + additional;

  let profitAmountLkr = 0;
  let finalQuotationLkr = subtotalCostLkr;

  if (input.pricingMode === 'markup') {
    profitAmountLkr = subtotalCostLkr * (profitPct / 100);
    finalQuotationLkr = subtotalCostLkr + profitAmountLkr;
  } else {
    finalQuotationLkr = subtotalCostLkr / (1 - profitPct / 100);
    profitAmountLkr = finalQuotationLkr - subtotalCostLkr;
  }

  const effectiveMarginPercent =
    finalQuotationLkr > 0 ? (profitAmountLkr / finalQuotationLkr) * 100 : 0;

  return {
    valid: true,
    errors: {},
    materialTotalLkr,
    labourCostLkr: labour,
    transportCostLkr: transport,
    additionalExpensesLkr: additional,
    subtotalCostLkr,
    profitPercent: profitPct,
    profitAmountLkr,
    finalQuotationLkr,
    effectiveMarginPercent,
  };
}

export function formatQuotationShareText(
  title: string,
  workshopName: string,
  items: CostLineItem[],
  result: CostCalculationResult
): string {
  const lines: string[] = [
    workshopName ? `${workshopName} — Quotation` : 'Woodify Project Quotation',
    `Project: ${title}`,
    '----------------------------------------',
  ];

  if (items.length > 0) {
    lines.push('Materials:');
    for (const item of items) {
      lines.push(
        `  • ${item.label} (${item.quantity} ${item.unitLabel} × ${formatCurrencyLkr(item.unitPriceLkr)}) = ${formatCurrencyLkr(item.quantity * item.unitPriceLkr)}`
      );
    }
  }

  lines.push(`Material Total: ${formatCurrencyLkr(result.materialTotalLkr)}`);
  lines.push(`Labour Cost: ${formatCurrencyLkr(result.labourCostLkr)}`);
  lines.push(`Transport Cost: ${formatCurrencyLkr(result.transportCostLkr)}`);
  lines.push(`Additional Expenses: ${formatCurrencyLkr(result.additionalExpensesLkr)}`);
  lines.push(`Total Workshop Cost: ${formatCurrencyLkr(result.subtotalCostLkr)}`);
  lines.push(`Estimated Profit: ${formatCurrencyLkr(result.profitAmountLkr)}`);
  lines.push('----------------------------------------');
  lines.push(`FINAL QUOTATION: ${formatCurrencyLkr(result.finalQuotationLkr)}`);

  return lines.join('\n');
}
