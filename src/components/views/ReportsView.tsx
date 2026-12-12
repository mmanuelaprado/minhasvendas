import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import {
  formatCurrency,
  formatMonthYear,
  formatNumber,
  formatPercent,
  getCurrentMonthISO,
} from '../../utils/formatters';
import {
  calculateProductMarginPercent,
  getSalePendingAmount,
  getSaleReceivedAmount,
} from '../../utils/financeCalculations';
import {
  DONUT_PALETTE,
  PurpleGoldBarChart,
  PurpleGoldDonutChart,
  PurpleGoldLineChart,
} from '../charts/FinanceCharts';

export const ReportsView: React.FC = () => {
  const { db, metrics } = useFinance();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());

  const monthSummary = useMemo(() => {
    const activeSales = db.sales.filter(
      (s) => s.status !== 'cancelado' && s.saleDate.startsWith(selectedMonth)
    );
    const productCostMap = new Map(db.products.map((p) => [p.id, p.acquisitionCost]));

    const sold = activeSales.reduce((acc, s) => acc + s.totalAmount, 0);
    const received = activeSales.reduce(
      (acc, s) => acc + getSaleReceivedAmount(s, db.payments),
      0
    );
    const pending = activeSales.reduce(
      (acc, s) => acc + getSalePendingAmount(s, db.payments),
      0
    );
    const cogs = activeSales.reduce((acc, s) => {
      const unitCost =
        s.productId && productCostMap.has(s.productId)
          ? productCostMap.get(s.productId)!
          : s.unitCostSnapshot;
      return acc + s.quantity * unitCost;
    }, 0);
    const monthExpenses = db.expenses
      .filter((e) => e.date.startsWith(selectedMonth))
      .reduce((acc, e) => acc + e.amount, 0);
    const monthExtraPurchaseCosts = db.purchases
      .filter((p) => p.purchaseDate.startsWith(selectedMonth))
      .reduce((acc, p) => acc + p.additionalCosts, 0);
    const netProfit = sold - cogs - monthExpenses - monthExtraPurchaseCosts;

    return { sold, received, pending, monthExpenses, netProfit };
  }, [db.sales, db.payments, db.products, db.expenses, db.purchases, selectedMonth]);

  const { barRevenueVsInvestment, lineProfitSeries } = useMemo(() => {
    const productCostMap = new Map(db.products.map((p) => [p.id, p.acquisitionCost]));
    const monthsMap = new Map<
      string,
      { revenue: number; cogs: number; investments: number; expenses: number; extraCosts: number }
    >();

    const ensure = (ym: string) => {
      if (!monthsMap.has(ym)) {
        monthsMap.set(ym, { revenue: 0, cogs: 0, investments: 0, expenses: 0, extraCosts: 0 });
      }
      return monthsMap.get(ym)!;
    };

    for (const s of db.sales) {
      if (s.status === 'cancelado') continue;
      const e = ensure(s.saleDate.slice(0, 7));
      const unitCost =
        s.productId && productCostMap.has(s.productId)
          ? productCostMap.get(s.productId)!
          : s.unitCostSnapshot;
      e.revenue += s.totalAmount;
      e.cogs += s.quantity * unitCost;
    }

    for (const p of db.purchases) {
      const e = ensure(p.purchaseDate.slice(0, 7));
      e.investments += p.totalInvested;
      e.extraCosts += p.additionalCosts;
    }

    for (const exp of db.expenses) {
      const e = ensure(exp.date.slice(0, 7));
      e.expenses += exp.amount;
    }

    const sorted = Array.from(monthsMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8);

    const bar = sorted.map(([ym, v]) => ({
      label: formatMonthYear(ym),
      primary: v.revenue,
      secondary: v.investments,
    }));

    const line = sorted.map(([ym, v]) => {
      const gross = v.revenue - v.cogs;
      const net = gross - v.expenses - v.extraCosts;
      return {
        label: formatMonthYear(ym),
        primary: gross,
        secondary: net,
      };
    });

    return { barRevenueVsInvestment: bar, lineProfitSeries: line };
  }, [db.sales, db.products, db.purchases, db.expenses]);

  const expensesByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of db.expenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries()).map(([label, value], idx) => ({
      label,
      value,
      color: DONUT_PALETTE[idx % DONUT_PALETTE.length],
    }));
  }, [db.expenses]);

  const productPerformance = useMemo(() => {
    const productCostMap = new Map(db.products.map((p) => [p.id, p.acquisitionCost]));
    const map = new Map<
      string,
      { name: string; category: string; units: number; revenue: number; cost: number }
    >();

    for (const s of db.sales) {
      if (s.status === 'cancelado') continue;
      const key = s.productId || s.productName;
      if (!map.has(key)) {
        map.set(key, {
          name: s.productName,
          category: s.category,
          units: 0,
          revenue: 0,
          cost: 0,
        });
      }
      const unitCost =
        s.productId && productCostMap.has(s.productId)
          ? productCostMap.get(s.productId)!
          : s.unitCostSnapshot;
      const entry = map.get(key)!;
      entry.units += s.quantity;
      entry.revenue += s.totalAmount;
      entry.cost += s.quantity * unitCost;
    }

    return Array.from(map.values())
      .map((item) => {
        const profit = item.revenue - item.cost;
        const margin = item.revenue > 0 ? (profit / item.revenue) * 100 : 0;
        return { ...item, profit, margin };
      })
      .sort((a, b) => b.units - a.units);
  }, [db.sales, db.products]);

  const highestMarginProducts = useMemo(() => {
    return [...db.products]
      .map((p) => ({
        ...p,
        marginPct: calculateProductMarginPercent(p.acquisitionCost, p.salePrice),
        unitProfit: p.salePrice - p.acquisitionCost,
      }))
      .sort((a, b) => b.marginPct - a.marginPct);
  }, [db.products]);

  const nonInitialPurchasesTotal = useMemo(
    () => db.purchases.filter((p) => !p.isInitialLot).reduce((acc, p) => acc + p.totalInvested, 0),
    [db.purchases]
  );
  const totalInvestmentAll = metrics.initialInvestment + nonInitialPurchasesTotal;
  const recoveryPct =
    totalInvestmentAll > 0 ? Math.min(100, (metrics.totalReceived / totalInvestmentAll) * 100) : 0;

  const exportCsv = () => {
    const headers = [
      'Produto',
      'Categoria',
      'Unidades Vendidas',
      'Faturamento (R$)',
      'Custo Total (R$)',
      'Lucro Bruto (R$)',
      'Margem (%)',
    ];
    const rows = productPerformance.map((p) => [
      `"${p.name.replace(/"/g, '""')}"`,
      `"${p.category.replace(/"/g, '""')}"`,
      p.units,
      p.revenue.toFixed(2),
      p.cost.toFixed(2),
      p.profit.toFixed(2),
      p.margin.toFixed(1),
    ]);
    const csvContent = [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aureon_relatorio_financeiro_${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <label htmlFor="report-month" className="text-sm font-medium text-[#D8D0EC]">
            Mês de referência:
          </label>
          <input
            id="report-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#1E1433] hover:bg-[#2B1D4A] text-[#F5D061] border border-[#D4AF37]/35 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>Exportar Relatório CSV</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Vendido no Mês</div>
          <div className="mt-1.5 text-xl font-display font-bold tabular-nums text-white">
            {formatCurrency(monthSummary.sold)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/30 p-5">
          <div className="text-xs text-[#A99DC9]">Recebido no Mês</div>
          <div className="mt-1.5 text-xl font-display font-bold tabular-nums text-[#F5D061]">
            {formatCurrency(monthSummary.received)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Pendente no Mês</div>
          <div className="mt-1.5 text-xl font-display font-bold tabular-nums text-[#C4B5FD]">
            {formatCurrency(monthSummary.pending)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Despesas do Mês</div>
          <div className="mt-1.5 text-xl font-display font-bold tabular-nums text-white">
            {formatCurrency(monthSummary.monthExpenses)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/35 p-5">
          <div className="text-xs text-[#A99DC9]">Lucro Líquido do Mês</div>
          <div
            className={`mt-1.5 text-xl font-display font-bold tabular-nums ${
              monthSummary.netProfit >= 0 ? 'text-[#F5D061]' : 'text-red-400'
            }`}
          >
            {formatCurrency(monthSummary.netProfit)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Comparativo Geral: Faturamento vs Investimento Total
            </h2>
            <p className="text-xs text-[#A99DC9] mt-0.5">
              Retorno de caixa efetivo sobre o capital inicial + novas compras
            </p>
          </div>
          <div className="text-sm font-mono tabular-nums text-[#F5D061] font-semibold">
            {recoveryPct.toFixed(1).replace('.', ',')}% recuperado em caixa
          </div>
        </div>

        <div className="h-3 rounded-full bg-[#211738] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#7C3AED] via-[#A78BFA] to-[#D4AF37] transition-all duration-300"
            style={{ width: `${recoveryPct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
          <div>
            <span className="text-[#A99DC9]">Investimento Total: </span>
            <span className="font-mono tabular-nums font-semibold text-white">
              {formatCurrency(totalInvestmentAll)}
            </span>
          </div>
          <div>
            <span className="text-[#A99DC9]">Faturamento Acumulado: </span>
            <span className="font-mono tabular-nums font-semibold text-[#C4B5FD]">
              {formatCurrency(metrics.totalRevenue)}
            </span>
          </div>
          <div>
            <span className="text-[#A99DC9]">Total Efetivamente Recebido: </span>
            <span className="font-mono tabular-nums font-semibold text-[#F5D061]">
              {formatCurrency(metrics.totalReceived)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Faturamento vs Investimento em Compras
          </h2>
          <p className="text-xs text-[#A99DC9] mb-4">Comparativo mensal em barras</p>
          <PurpleGoldBarChart
            data={barRevenueVsInvestment}
            primaryLabel="Faturamento"
            secondaryLabel="Investimentos"
          />
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Evolução do Lucro por Período
          </h2>
          <p className="text-xs text-[#A99DC9] mb-4">Lucro bruto versus lucro líquido mensal</p>
          <PurpleGoldLineChart
            data={lineProfitSeries}
            primaryLabel="Lucro Bruto"
            secondaryLabel="Lucro Líquido"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Despesas por Categoria
          </h2>
          <p className="text-xs text-[#A99DC9] mb-4">Onde os custos operacionais estão concentrados</p>
          <PurpleGoldDonutChart
            slices={expensesByCategory}
            centerLabel="Despesas"
            emptyMessage="Nenhuma despesa registrada até o momento."
          />
        </div>

        <div className="xl:col-span-7 rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Produtos com Maior Margem de Lucro
          </h2>
          <p className="text-xs text-[#A99DC9] mb-4">
            Ranking do catálogo por rentabilidade percentual sobre o preço de venda
          </p>

          {highestMarginProducts.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#9587B8]">
              Cadastre produtos para analisar a margem de lucro.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#A78BFA]/12 text-xs text-[#A99DC9]">
                    <th className="py-2.5 pr-4">Produto</th>
                    <th className="py-2.5 px-3 text-right">Custo</th>
                    <th className="py-2.5 px-3 text-right">Venda</th>
                    <th className="py-2.5 px-3 text-right">Lucro Unit.</th>
                    <th className="py-2.5 pl-3 text-right">Margem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A78BFA]/10">
                  {highestMarginProducts.slice(0, 6).map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-medium text-white">{p.name}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#C9BEE6]">
                        {formatCurrency(p.acquisitionCost)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                        {formatCurrency(p.salePrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#C4B5FD]">
                        {formatCurrency(p.unitProfit)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#F5D061]">
                        {formatPercent(p.marginPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6">
        <div className="mb-4">
          <h2 className="font-display text-base font-semibold text-white">
            Produtos Mais Vendidos e Lucro por Produto
          </h2>
          <p className="text-xs text-[#A99DC9] mt-0.5">
            Consolidado geral ordenado por volume de unidades vendidas
          </p>
        </div>

        {productPerformance.length === 0 ? (
          <div className="py-10 text-center text-sm text-[#9587B8]">
            Nenhuma venda ativa registrada.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs text-[#A99DC9]">
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4 text-right">Unidades Vendidas</th>
                  <th className="py-3 px-4 text-right">Faturamento</th>
                  <th className="py-3 px-4 text-right">Custo Produtos</th>
                  <th className="py-3 px-4 text-right">Lucro Bruto</th>
                  <th className="py-3 px-4 text-right">Margem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78BFA]/10">
                {productPerformance.map((item) => (
                  <tr key={item.name} className="hover:bg-[#19112B] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="text-xs text-[#9587B8]">{item.category}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-white">
                      {formatNumber(item.units)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                      {formatCurrency(item.revenue)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#C9BEE6]">
                      {formatCurrency(item.cost)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#F5D061]">
                      {formatCurrency(item.profit)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#C4B5FD]">
                      {formatPercent(item.margin)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
