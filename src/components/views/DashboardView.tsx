import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarClock,
  CheckCircle2,
  Coins,
  DollarSign,
  Landmark,
  PackageCheck,
  PiggyBank,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { NavTab } from '../../types/finance';
import {
  formatCurrency,
  formatDate,
  formatMonthYear,
  formatNumber,
  paymentMethodLabel,
} from '../../utils/formatters';
import {
  getAllInstallments,
  getSaleReceivedAmount,
  getSoldUnitsForProduct,
} from '../../utils/financeCalculations';
import {
  DONUT_PALETTE,
  PurpleGoldBarChart,
  PurpleGoldDonutChart,
} from '../charts/FinanceCharts';

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onQuickNewSale: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { db, metrics } = useFinance();

  const stockBreakdownSub = useMemo(() => {
    if (db.products.length === 0) return 'Nenhum produto cadastrado';
    return db.products
      .slice(0, 3)
      .map((p) => `${p.name}: ${p.availableQty}`)
      .join(' · ');
  }, [db.products]);

  const soldBreakdownSub = useMemo(() => {
    if (db.products.length === 0) return 'Unidades comercializadas';
    return db.products
      .slice(0, 3)
      .map((p) => `${p.name}: ${getSoldUnitsForProduct(p.id, db.sales)}`)
      .join(' · ');
  }, [db.products, db.sales]);

  const kpiCards = [
    {
      label: 'Faturamento Total',
      value: formatCurrency(metrics.totalRevenue),
      sub: `${db.sales.filter((s) => s.status !== 'cancelado').length} vendas ativas`,
      icon: TrendingUp,
      accent: 'purple',
    },
    {
      label: 'Total Já Recebido',
      value: formatCurrency(metrics.totalReceived),
      sub: `${db.payments.length} pagamento(s) no caixa`,
      icon: CheckCircle2,
      accent: 'gold',
    },
    {
      label: 'Total a Receber',
      value: formatCurrency(metrics.totalPending),
      sub:
        metrics.overdueInstallmentsCount > 0
          ? `${metrics.overdueInstallmentsCount} parcela(s) vencida(s)`
          : 'Parcelas e saldos pendentes',
      icon: CalendarClock,
      accent: metrics.overdueInstallmentsCount > 0 ? 'alert' : 'purple',
    },
    {
      label: 'Investimento Inicial',
      value: formatCurrency(metrics.initialInvestment),
      sub: `Compras totais: ${formatCurrency(metrics.totalPurchasesInvested)}`,
      icon: Landmark,
      accent: 'purple',
    },
    {
      label: 'Custo dos Produtos',
      value: formatCurrency(metrics.totalCogs),
      sub: 'Custo das mercadorias vendidas',
      icon: Coins,
      accent: 'purple',
    },
    {
      label: 'Lucro Bruto',
      value: formatCurrency(metrics.grossProfit),
      sub: 'Faturamento menos custo vendido',
      icon: DollarSign,
      accent: metrics.grossProfit >= 0 ? 'gold' : 'alert',
    },
    {
      label: 'Lucro Líquido',
      value: formatCurrency(metrics.netProfit),
      sub: `Despesas: ${formatCurrency(metrics.totalExpenses)}`,
      icon: PiggyBank,
      accent: metrics.netProfit >= 0 ? 'gold' : 'alert',
    },
    {
      label: 'Valor do Estoque',
      value: formatCurrency(metrics.inventoryCostValue),
      sub: `Potencial venda: ${formatCurrency(metrics.inventorySaleValue)}`,
      icon: Wallet,
      accent: 'purple',
    },
    {
      label: 'Produtos Vendidos',
      value: `${formatNumber(metrics.totalSoldUnits)} un.`,
      sub: soldBreakdownSub,
      icon: ShoppingBag,
      accent: 'purple',
    },
    {
      label: 'Estoque Disponível',
      value: `${formatNumber(metrics.totalAvailableUnits)} un.`,
      sub: stockBreakdownSub,
      icon: PackageCheck,
      accent:
        metrics.outOfStockProducts.length + metrics.lowStockProducts.length > 0 ? 'alert' : 'gold',
    },
  ];

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { revenue: number; received: number; expenses: number }>();

    const ensure = (ym: string) => {
      if (!map.has(ym)) map.set(ym, { revenue: 0, received: 0, expenses: 0 });
      return map.get(ym)!;
    };

    for (const sale of db.sales) {
      if (sale.status === 'cancelado') continue;
      const ym = sale.saleDate.slice(0, 7);
      const entry = ensure(ym);
      entry.revenue += sale.totalAmount;
      entry.received += getSaleReceivedAmount(sale, db.payments);
    }

    for (const exp of db.expenses) {
      const ym = exp.date.slice(0, 7);
      const entry = ensure(ym);
      entry.expenses += exp.amount;
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([ym, vals]) => ({
        label: formatMonthYear(ym),
        primary: vals.revenue,
        secondary: vals.received,
        tertiary: vals.expenses,
      }));
  }, [db.sales, db.payments, db.expenses]);

  const paymentSlices = useMemo(() => {
    const totals = new Map<string, number>();
    for (const sale of db.sales) {
      if (sale.status === 'cancelado') continue;
      const key = paymentMethodLabel(sale.paymentMethod);
      totals.set(key, (totals.get(key) || 0) + sale.totalAmount);
    }
    return Array.from(totals.entries()).map(([label, value], i) => ({
      label,
      value,
      color: DONUT_PALETTE[i % DONUT_PALETTE.length],
    }));
  }, [db.sales]);

  const upcomingInstallments = useMemo(() => {
    return getAllInstallments(db.sales)
      .filter((item) => item.installment.status !== 'pago')
      .slice(0, 5);
  }, [db.sales]);

  const recentSales = useMemo(() => {
    return [...db.sales].slice(0, 5);
  }, [db.sales]);

  return (
    <div className="space-y-8">
      {/* Priority Operational Alerts */}
      {(metrics.overdueInstallmentsCount > 0 ||
        metrics.outOfStockProducts.length > 0 ||
        metrics.lowStockProducts.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {metrics.overdueInstallmentsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('recebimentos')}
              className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#1A0E1B] border border-red-500/30 hover:border-red-400/50 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="p-2.5 rounded-xl bg-red-500/15 text-red-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">
                    {metrics.overdueInstallmentsCount} parcela(s) vencida(s)
                  </div>
                  <div className="text-xs text-red-300 font-mono tabular-nums mt-0.5">
                    Total em atraso: {formatCurrency(metrics.overdueInstallmentsTotal)}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-red-300 shrink-0" />
            </button>
          )}

          {(metrics.outOfStockProducts.length > 0 || metrics.lowStockProducts.length > 0) && (
            <button
              type="button"
              onClick={() => onNavigate('estoque')}
              className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#191224] border border-[#D4AF37]/35 hover:border-[#F5D061]/60 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="p-2.5 rounded-xl bg-[#D4AF37]/15 text-[#F5D061] shrink-0">
                  <Boxes className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">
                    Atenção ao estoque:{' '}
                    {metrics.outOfStockProducts.length > 0
                      ? `${metrics.outOfStockProducts.length} esgotado(s)`
                      : ''}
                    {metrics.outOfStockProducts.length > 0 && metrics.lowStockProducts.length > 0
                      ? ' · '
                      : ''}
                    {metrics.lowStockProducts.length > 0
                      ? `${metrics.lowStockProducts.length} em nível baixo (${metrics.lowStockProducts
                          .map((p) => `${p.name}: ${p.availableQty}`)
                          .join(', ')})`
                      : ''}
                  </div>
                  <div className="text-xs text-[#D8D0EC] truncate mt-0.5">
                    Clique para verificar e repor mercadorias
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#F5D061] shrink-0" />
            </button>
          )}
        </div>
      )}

      {/* 10 Financial KPI Cards */}
      <section aria-label="Indicadores financeiros principais">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {kpiCards.map((card, idx) => {
            const Icon = card.icon;
            const isGold = card.accent === 'gold';
            const isAlert = card.accent === 'alert';

            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.25) }}
                className={`rounded-2xl p-5 bg-[#120C1F] border shadow-[0_10px_30px_rgba(0,0,0,0.4)] flex flex-col justify-between gap-4 ${
                  isGold
                    ? 'border-[#D4AF37]/35'
                    : isAlert
                      ? 'border-red-500/30'
                      : 'border-[#A78BFA]/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#B8AED2]">{card.label}</span>
                  <div
                    className={`p-2 rounded-xl ${
                      isGold
                        ? 'bg-[#D4AF37]/12 text-[#F5D061]'
                        : isAlert
                          ? 'bg-red-500/12 text-red-400'
                          : 'bg-[#7C3AED]/15 text-[#A78BFA]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <div>
                  <div
                    className={`font-display text-2xl font-bold tracking-tight tabular-nums ${
                      isGold ? 'text-[#F5D061]' : isAlert ? 'text-red-300' : 'text-white'
                    }`}
                  >
                    {card.value}
                  </div>
                  <div className="mt-1.5 text-xs text-[#9587B8] truncate">{card.sub}</div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Main Analytics Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Faturamento, Caixa Recebido e Despesas
              </h2>
              <p className="text-xs text-[#A99DC9] mt-0.5">
                Comparativo mensal entre valor vendido e dinheiro efetivamente recebido
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('relatorios')}
              className="text-xs font-medium text-[#F5D061] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver relatórios
            </button>
          </div>
          <PurpleGoldBarChart
            data={monthlySeries}
            primaryLabel="Faturamento"
            secondaryLabel="Recebido"
            tertiaryLabel="Despesas"
          />
        </div>

        <div className="xl:col-span-5 rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Receita por Forma de Pagamento
              </h2>
              <p className="text-xs text-[#A99DC9] mt-0.5">
                Distribuição das vendas ativas por modalidade
              </p>
            </div>
          </div>
          <PurpleGoldDonutChart slices={paymentSlices} centerLabel="Faturamento" />
        </div>
      </div>

      {/* Bottom Row: Upcoming Installments & Recent Sales */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Próximos Recebimentos
              </h2>
              <p className="text-xs text-[#A99DC9] mt-0.5">
                Parcelas e saldos pendentes ordenados por vencimento
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('recebimentos')}
              className="text-xs font-medium text-[#F5D061] hover:underline whitespace-nowrap cursor-pointer"
            >
              Gerenciar parcelas
            </button>
          </div>

          {upcomingInstallments.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#9587B8]">
              Nenhuma parcela pendente de recebimento.
            </div>
          ) : (
            <div className="divide-y divide-[#A78BFA]/10">
              {upcomingInstallments.map((item) => (
                <div
                  key={item.installment.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {item.customerName}
                    </div>
                    <div className="text-xs text-[#A99DC9] truncate mt-0.5">
                      {item.productName} · Parcela {item.installment.number}/{item.installmentsCount}{' '}
                      · Vencimento: {formatDate(item.installment.dueDate)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold font-mono tabular-nums text-white">
                      {formatCurrency(item.remainingAmount)}
                    </div>
                    <div
                      className={`text-xs mt-0.5 ${
                        item.isOverdue ? 'text-red-400 font-medium' : 'text-[#F5D061]'
                      }`}
                    >
                      {item.isOverdue ? 'Vencida' : 'Pendente'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Vendas Recentes</h2>
              <p className="text-xs text-[#A99DC9] mt-0.5">Últimas movimentações registradas</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('vendas')}
              className="text-xs font-medium text-[#F5D061] hover:underline whitespace-nowrap cursor-pointer"
            >
              Ver histórico
            </button>
          </div>

          {recentSales.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#9587B8]">
              Nenhuma venda registrada ainda.
            </div>
          ) : (
            <div className="divide-y divide-[#A78BFA]/10">
              {recentSales.map((sale) => (
                <div key={sale.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">
                      {sale.productName}
                    </div>
                    <div className="text-xs text-[#A99DC9] truncate mt-0.5">
                      {sale.customerName || 'Cliente não informado'} · {sale.quantity} un. ·{' '}
                      {paymentMethodLabel(sale.paymentMethod)} · {formatDate(sale.saleDate)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        sale.status === 'cancelado' ? 'text-[#9587B8] line-through' : 'text-white'
                      }`}
                    >
                      {formatCurrency(sale.totalAmount)}
                    </div>
                    <div
                      className={`text-xs mt-0.5 ${
                        sale.status === 'pago'
                          ? 'text-[#F5D061]'
                          : sale.status === 'parcial'
                            ? 'text-[#A78BFA]'
                            : sale.status === 'cancelado'
                              ? 'text-[#9587B8]'
                              : 'text-amber-300'
                      }`}
                    >
                      {sale.status === 'pago'
                        ? 'Pago'
                        : sale.status === 'parcial'
                          ? 'Parcialmente pago'
                          : sale.status === 'cancelado'
                            ? 'Cancelado'
                            : 'Pendente'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
