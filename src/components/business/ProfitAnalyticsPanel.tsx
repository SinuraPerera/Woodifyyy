import React, { useMemo } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import type {
  CostEstimate,
  Customer,
  ExpenseRecord,
  InvoiceRecord,
  Project,
  QuotationRecord,
} from '../../types/karumate';
import { analyzeProjectProfits } from '../../calculations/businessManagement';
import { formatCurrencyLkr } from '../../calculations/units';

interface ProfitAnalyticsPanelProps {
  projects: Project[];
  customers: Customer[];
  costEstimates: CostEstimate[];
  quotations: QuotationRecord[];
  invoices: InvoiceRecord[];
  expenses: ExpenseRecord[];
}

export const ProfitAnalyticsPanel: React.FC<ProfitAnalyticsPanelProps> = ({
  projects,
  customers,
  costEstimates,
  quotations,
  invoices,
  expenses,
}) => {
  const summary = useMemo(
    () =>
      analyzeProjectProfits({
        projects,
        customers,
        costEstimates,
        quotations,
        invoices,
        expenses,
      }),
    [projects, customers, costEstimates, quotations, invoices, expenses]
  );

  // Compute SVG chart dimensions for Estimated vs Actual Profit comparison
  const chartRows = summary.rows.slice(0, 6);
  const maxAbsProfit = useMemo(() => {
    let maxVal = 20000;
    for (const r of chartRows) {
      maxVal = Math.max(
        maxVal,
        Math.abs(r.estimatedProfitLkr),
        Math.abs(r.actualProfitLkr)
      );
    }
    return maxVal;
  }, [chartRows]);

  const varianceTotal = summary.totalActualProfitLkr - summary.totalEstimatedProfitLkr;

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs font-medium text-[#5C524A]">Estimated Project Profit</p>
          <p className="font-mono-num mt-1.5 text-xl font-bold text-[#231F1D]">
            {formatCurrencyLkr(summary.totalEstimatedProfitLkr)}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-[#5C524A]">
            Avg Margin: {summary.avgEstimatedMarginPercent}%
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs font-medium text-[#5C524A]">Actual Realized Profit</p>
          <p
            className={`font-mono-num mt-1.5 text-xl font-bold ${
              summary.totalActualProfitLkr >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
            }`}
          >
            {formatCurrencyLkr(summary.totalActualProfitLkr)}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-[#5C524A]">
            Actual Margin: {summary.avgActualMarginPercent}%
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs font-medium text-[#5C524A]">Invoiced / Collected</p>
          <p className="font-mono-num mt-1.5 text-xl font-bold text-[#231F1D]">
            {formatCurrencyLkr(summary.totalInvoicedLkr)}
          </p>
          <p className="font-mono-num mt-0.5 text-[11px] text-[#15803D]">
            Collected: {formatCurrencyLkr(summary.totalCollectedLkr)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5DDD2] bg-white p-4">
          <p className="text-xs font-medium text-[#5C524A]">Actual Workshop Expenses</p>
          <p className="font-mono-num mt-1.5 text-xl font-bold text-[#B45309]">
            {formatCurrencyLkr(summary.totalActualExpensesLkr)}
          </p>
          <p className="font-mono-num mt-0.5 flex items-center gap-1 text-[11px] font-semibold">
            {varianceTotal >= 0 ? (
              <span className="inline-flex items-center gap-1 text-[#15803D]">
                <TrendingUp className="h-3 w-3" />+{formatCurrencyLkr(varianceTotal)} vs est.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#B91C1C]">
                <TrendingDown className="h-3 w-3" />
                {formatCurrencyLkr(varianceTotal)} vs est.
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Inline SVG Grouped Bar Chart */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#231F1D]">
              Estimated vs. Actual Profit by Project
            </h2>
            <p className="text-xs text-[#5C524A]">
              Compares quoted margin targets against invoiced revenue minus logged project expenses.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#231F1D]">
              <span className="inline-block h-3 w-3 rounded-sm bg-[#D97706]" />
              Estimated Profit
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#231F1D]">
              <span className="inline-block h-3 w-3 rounded-sm bg-[#15803D]" />
              Actual Profit
            </span>
          </div>
        </div>

        {chartRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#5C524A]">
            Add projects, quotations, invoices, and expenses to visualize profit performance.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 720 250"
              className="h-64 w-full min-w-[460px]"
              role="img"
              aria-label="Grouped bar chart comparing estimated versus actual project profit"
            >
              {/* Baseline & gridlines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const y = 185 - t * 150;
                const val = Math.round(maxAbsProfit * t);
                return (
                  <g key={t}>
                    <line
                      x1={76}
                      x2={700}
                      y1={y}
                      y2={y}
                      stroke="#EFE8DE"
                      strokeWidth={1}
                    />
                    <text
                      x={68}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#5C524A"
                      fontFamily="monospace"
                    >
                      {val >= 1000 ? `${Math.round(val / 1000)}k` : val}
                    </text>
                  </g>
                );
              })}

              {chartRows.map((row, idx) => {
                const slotWidth = 600 / chartRows.length;
                const centerX = 95 + idx * slotWidth + slotWidth / 2;
                const estHeight = Math.max(
                  4,
                  (Math.max(0, row.estimatedProfitLkr) / maxAbsProfit) * 150
                );
                const actHeight = Math.max(
                  4,
                  (Math.abs(row.actualProfitLkr) / maxAbsProfit) * 150
                );
                const shortName =
                  row.projectName.length > 16
                    ? `${row.projectName.slice(0, 15)}…`
                    : row.projectName;

                return (
                  <g key={row.projectId}>
                    <rect
                      x={centerX - 24}
                      y={185 - estHeight}
                      width={20}
                      height={estHeight}
                      rx={4}
                      fill="#D97706"
                    />
                    <rect
                      x={centerX + 2}
                      y={185 - actHeight}
                      width={20}
                      height={actHeight}
                      rx={4}
                      fill={row.actualProfitLkr >= 0 ? '#15803D' : '#B91C1C'}
                    />
                    <text
                      x={centerX}
                      y={205}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#231F1D"
                    >
                      {shortName}
                    </text>
                    <text
                      x={centerX}
                      y={220}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#5C524A"
                      fontFamily="monospace"
                    >
                      {row.actualProfitLkr >= 0 ? '' : '-'}
                      LKR {Math.round(Math.abs(row.actualProfitLkr) / 1000)}k act
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* Detailed Project Profit Variance Table */}
      <section className="rounded-2xl border border-[#E5DDD2] bg-white p-5 space-y-3">
        <h3 className="font-display text-base font-bold text-[#231F1D]">
          Project Margin Breakdown
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EFE8DE] text-[#5C524A]">
              <tr>
                <th className="py-2 pr-3 font-semibold">Project & Client</th>
                <th className="py-2 pr-3 text-right font-semibold">Est. Revenue</th>
                <th className="py-2 pr-3 text-right font-semibold">Est. Profit</th>
                <th className="py-2 pr-3 text-right font-semibold">Invoiced</th>
                <th className="py-2 pr-3 text-right font-semibold">Expenses</th>
                <th className="py-2 pr-3 text-right font-semibold">Actual Profit</th>
                <th className="py-2 text-right font-semibold">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE8DE]">
              {summary.rows.map((r) => (
                <tr key={r.projectId}>
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-[#231F1D]">{r.projectName}</p>
                    <p className="text-[11px] text-[#5C524A]">{r.customerName}</p>
                  </td>
                  <td className="font-mono-num py-3 pr-3 text-right text-[#231F1D]">
                    {formatCurrencyLkr(r.estimatedRevenueLkr)}
                  </td>
                  <td className="font-mono-num py-3 pr-3 text-right font-semibold text-[#231F1D]">
                    {formatCurrencyLkr(r.estimatedProfitLkr)}
                    <span className="block text-[10px] font-normal text-[#5C524A]">
                      {r.estimatedMarginPercent}%
                    </span>
                  </td>
                  <td className="font-mono-num py-3 pr-3 text-right text-[#231F1D]">
                    {formatCurrencyLkr(r.invoicedRevenueLkr)}
                    <span className="block text-[10px] text-[#15803D]">
                      Paid {formatCurrencyLkr(r.collectedRevenueLkr)}
                    </span>
                  </td>
                  <td className="font-mono-num py-3 pr-3 text-right text-[#B45309]">
                    {formatCurrencyLkr(r.actualExpenseLkr)}
                  </td>
                  <td
                    className={`font-mono-num py-3 pr-3 text-right font-bold ${
                      r.actualProfitLkr >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {formatCurrencyLkr(r.actualProfitLkr)}
                    <span className="block text-[10px] font-normal text-[#5C524A]">
                      {r.actualMarginPercent}%
                    </span>
                  </td>
                  <td
                    className={`font-mono-num py-3 text-right font-semibold ${
                      r.profitVarianceLkr >= 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {r.profitVarianceLkr >= 0 ? '+' : ''}
                    {formatCurrencyLkr(r.profitVarianceLkr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
