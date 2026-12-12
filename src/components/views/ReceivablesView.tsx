import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Edit3, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { PaymentRecord } from '../../types/finance';
import {
  daysDifference,
  formatCurrency,
  formatDate,
  getTodayISO,
  paymentMethodLabel,
} from '../../utils/formatters';
import {
  FlattenedInstallment,
  getAllInstallments,
  getSalePendingAmount,
  getSaleReceivedAmount,
} from '../../utils/financeCalculations';
import { RegisterPaymentModal } from '../modals/RegisterPaymentModal';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export const ReceivablesView: React.FC = () => {
  const { db, metrics, updateInstallmentDetails, deletePaymentRecord } = useFinance();

  const [subTab, setSubTab] = useState<'parcelas' | 'agenda' | 'historico'>('parcelas');
  const [filter, setFilter] = useState<'todas' | 'vencidas' | 'pendentes' | 'pagas'>('todas');
  const [search, setSearch] = useState('');

  const [paymentModalItem, setPaymentModalItem] = useState<FlattenedInstallment | null>(null);
  const [editingInstallment, setEditingInstallment] = useState<FlattenedInstallment | null>(null);
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editDueDate, setEditDueDate] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [confirmDeletePayment, setConfirmDeletePayment] = useState<PaymentRecord | null>(null);

  const today = getTodayISO();
  const allInstallments = useMemo(() => getAllInstallments(db.sales), [db.sales]);

  const paidInstallmentsTotal = useMemo(
    () =>
      allInstallments.reduce((acc, i) => acc + (i.installment.paidAmount || 0), 0),
    [allInstallments]
  );

  const next7DaysTotal = useMemo(() => {
    return allInstallments
      .filter((i) => {
        if (i.installment.status === 'pago' || !i.installment.dueDate) return false;
        const diff = daysDifference(i.installment.dueDate, today);
        return diff >= 0 && diff <= 7;
      })
      .reduce((acc, i) => acc + i.remainingAmount, 0);
  }, [allInstallments, today]);

  const filteredInstallments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allInstallments.filter((item) => {
      if (filter === 'vencidas' && !item.isOverdue) return false;
      if (filter === 'pendentes' && item.installment.status === 'pago') return false;
      if (filter === 'pagas' && item.installment.status !== 'pago') return false;
      if (q) {
        const mCustomer = item.customerName.toLowerCase().includes(q);
        const mProduct = item.productName.toLowerCase().includes(q);
        if (!mCustomer && !mProduct) return false;
      }
      return true;
    });
  }, [allInstallments, filter, search]);

  const agendaByDate = useMemo(() => {
    const groups = new Map<string, FlattenedInstallment[]>();
    for (const item of allInstallments) {
      if (item.installment.status === 'pago') continue;
      const dateKey = item.installment.dueDate || 'sem_data';
      if (!groups.has(dateKey)) groups.set(dateKey, []);
      groups.get(dateKey)!.push(item);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      if (a === 'sem_data') return 1;
      if (b === 'sem_data') return -1;
      return a.localeCompare(b);
    });
  }, [allInstallments]);

  const parceladoSales = useMemo(
    () =>
      db.sales.filter(
        (s) => s.status !== 'cancelado' && (s.paymentMethod === 'parcelado' || s.status !== 'pago')
      ),
    [db.sales]
  );

  const openEditInstallment = (item: FlattenedInstallment) => {
    setEditingInstallment(item);
    setEditAmount(item.installment.amount);
    setEditDueDate(item.installment.dueDate || '');
    setEditNotes(item.installment.notes || '');
  };

  const handleSaveInstallmentEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstallment) return;
    updateInstallmentDetails(editingInstallment.saleId, editingInstallment.installment.id, {
      amount: editAmount,
      dueDate: editDueDate,
      notes: editNotes,
    });
    setEditingInstallment(null);
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Total a Receber</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-white">
            {formatCurrency(metrics.totalPending)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">
            {allInstallments.filter((i) => i.installment.status !== 'pago').length} parcela(s) em
            aberto
          </div>
        </div>

        <div className="rounded-2xl bg-[#1A0E1B] border border-red-500/30 p-5">
          <div className="text-xs text-red-300">Parcelas Vencidas</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-red-400">
            {formatCurrency(metrics.overdueInstallmentsTotal)}
          </div>
          <div className="mt-1 text-xs text-red-300/80">
            {metrics.overdueInstallmentsCount} parcela(s) em atraso
          </div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Vencendo nos Próximos 7 Dias</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#C4B5FD]">
            {formatCurrency(next7DaysTotal)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">Previsão de recebimento</div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/30 p-5">
          <div className="text-xs text-[#A99DC9]">Recebido em Parcelas</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#F5D061]">
            {formatCurrency(paidInstallmentsTotal)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">
            Total no caixa geral: {formatCurrency(metrics.totalReceived)}
          </div>
        </div>
      </div>

      {/* View Switch & Filters */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0C0815] border border-[#A78BFA]/15 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('parcelas')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'parcelas' ? 'bg-[#7C3AED] text-white' : 'text-[#B8AED2] hover:text-white'
            }`}
          >
            Controle de Parcelas
          </button>
          <button
            type="button"
            onClick={() => setSubTab('agenda')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'agenda' ? 'bg-[#7C3AED] text-white' : 'text-[#B8AED2] hover:text-white'
            }`}
          >
            Agenda Financeira
          </button>
          <button
            type="button"
            onClick={() => setSubTab('historico')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'historico'
                ? 'bg-[#7C3AED] text-white'
                : 'text-[#B8AED2] hover:text-white'
            }`}
          >
            Histórico de Pagamentos ({db.payments.length})
          </button>
        </div>

        {subTab === 'parcelas' && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 xl:justify-end">
            <div className="relative max-w-xs w-full">
              <Search className="w-4 h-4 text-[#8F80B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente ou produto..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-xs text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0C0815] border border-[#A78BFA]/15 w-fit">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'vencidas', label: 'Vencidas' },
                  { id: 'pendentes', label: 'Pendentes' },
                  { id: 'pagas', label: 'Pagas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-[#D4AF37] text-[#090611] font-semibold'
                      : 'text-[#B8AED2] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {subTab === 'parcelas' ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden">
            {filteredInstallments.length === 0 ? (
              <div className="py-14 px-6 text-center text-sm text-[#9587B8]">
                Nenhuma parcela encontrada para este filtro.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                      <th className="py-3.5 px-4">Vencimento</th>
                      <th className="py-3.5 px-4">Cliente</th>
                      <th className="py-3.5 px-4">Produto</th>
                      <th className="py-3.5 px-4">Parcela</th>
                      <th className="py-3.5 px-4 text-right">Valor</th>
                      <th className="py-3.5 px-4 text-right">Saldo Restante</th>
                      <th className="py-3.5 px-4">Situação</th>
                      <th className="py-3.5 px-4 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                    {filteredInstallments.map((item) => {
                      const daysLate = item.isOverdue
                        ? Math.abs(daysDifference(item.installment.dueDate, today))
                        : 0;

                      return (
                        <tr key={item.installment.id} className="hover:bg-[#19112B] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs whitespace-nowrap">
                            {item.installment.dueDate ? (
                              <span className="text-white">{formatDate(item.installment.dueDate)}</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openEditInstallment(item)}
                                className="text-[#F5D061] underline decoration-dotted cursor-pointer"
                              >
                                Definir data
                              </button>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-white whitespace-nowrap">
                            {item.customerName}
                          </td>
                          <td className="py-3.5 px-4 text-[#C9BEE6] min-w-[140px]">
                            {item.productName}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#B8AED2]">
                            {item.installment.number}/{item.installmentsCount}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white whitespace-nowrap">
                            {formatCurrency(item.installment.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#F5D061] whitespace-nowrap">
                            {formatCurrency(item.remainingAmount)}
                          </td>
                          <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                            {item.installment.status === 'pago' ? (
                              <span className="text-[#F5D061] font-medium">
                                Paga em {formatDate(item.installment.paidDate || '')}
                              </span>
                            ) : item.installment.status === 'parcial' ? (
                              <span className="text-[#A78BFA] font-medium">
                                Parcial ({formatCurrency(item.installment.paidAmount)} pago)
                              </span>
                            ) : item.isOverdue ? (
                              <span className="text-red-400 font-semibold">
                                Vencida há {daysLate} dia(s)
                              </span>
                            ) : (
                              <span className="text-[#C4B5FD]">Pendente</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                title="Editar valor ou data de vencimento da parcela"
                                onClick={() => openEditInstallment(item)}
                                className="p-2 rounded-lg text-[#B8AED2] hover:text-white hover:bg-[#271B42] transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>

                              {item.installment.status !== 'pago' && (
                                <button
                                  type="button"
                                  onClick={() => setPaymentModalItem(item)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>REGISTRAR PAGAMENTO</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {parceladoSales.length > 0 && (
            <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Saldo Devedor por Venda
                </h2>
                <p className="text-xs text-[#A99DC9] mt-0.5">
                  Acompanhamento automático de entradas, pagamentos parciais e saldo restante
                </p>
              </div>
              <div className="divide-y divide-[#A78BFA]/10">
                {parceladoSales.map((sale) => {
                  const received = getSaleReceivedAmount(sale, db.payments);
                  const pending = getSalePendingAmount(sale, db.payments);
                  const pct = sale.totalAmount > 0 ? (received / sale.totalAmount) * 100 : 0;

                  return (
                    <div
                      key={sale.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-sm font-semibold text-white">
                          {sale.customerName || 'Cliente não informado'} · {sale.productName}
                        </div>
                        <div className="text-xs text-[#A99DC9] font-mono tabular-nums">
                          Venda em {formatDate(sale.saleDate)} · Total{' '}
                          {formatCurrency(sale.totalAmount)} · Recebido {formatCurrency(received)}
                        </div>
                      </div>

                      <div className="flex items-center gap-6 shrink-0">
                        <div className="w-32 hidden md:block">
                          <div className="h-1.5 rounded-full bg-[#24193D] overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#7C3AED] to-[#D4AF37]"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <div className="text-[11px] text-[#A99DC9] font-mono tabular-nums mt-1 text-right">
                            {pct.toFixed(0)}% quitado
                          </div>
                        </div>

                        <div className="text-right font-mono tabular-nums">
                          <div className="text-xs text-[#A99DC9]">Saldo pendente</div>
                          <div
                            className={`text-sm font-bold ${
                              pending <= 0 ? 'text-[#F5D061]' : 'text-white'
                            }`}
                          >
                            {formatCurrency(pending)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : subTab === 'agenda' ? (
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#7C3AED]/15 text-[#F5D061]">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Agenda Financeira de Recebimentos Previstos
              </h2>
              <p className="text-xs text-[#A99DC9]">
                Recebimentos pendentes organizados cronologicamente por data de vencimento
              </p>
            </div>
          </div>

          {agendaByDate.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#9587B8]">
              Nenhum recebimento pendente agendado.
            </div>
          ) : (
            <div className="space-y-4">
              {agendaByDate.map(([dateKey, items]) => {
                const dayTotal = items.reduce((acc, i) => acc + i.remainingAmount, 0);
                const isUndefined = dateKey === 'sem_data';
                const isPast = !isUndefined && dateKey < today;
                const isToday = !isUndefined && dateKey === today;

                return (
                  <div
                    key={dateKey}
                    className={`rounded-xl border p-4 space-y-3 ${
                      isPast
                        ? 'bg-[#190F1B] border-red-500/30'
                        : isToday
                          ? 'bg-[#181229] border-[#D4AF37]/45'
                          : 'bg-[#0F0A1B] border-[#A78BFA]/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 pb-2 border-b border-[#A78BFA]/10">
                      <div className="flex items-center gap-2.5">
                        <Clock
                          className={`w-4 h-4 ${
                            isPast
                              ? 'text-red-400'
                              : isToday || isUndefined
                                ? 'text-[#F5D061]'
                                : 'text-[#A78BFA]'
                          }`}
                        />
                        <span className="font-mono text-sm font-semibold text-white">
                          {isUndefined ? 'Data a definir' : formatDate(dateKey)}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            isPast
                              ? 'text-red-300'
                              : isToday || isUndefined
                                ? 'text-[#F5D061]'
                                : 'text-[#A99DC9]'
                          }`}
                        >
                          {isUndefined
                            ? '· Vencimento em aberto'
                            : isPast
                              ? '· Em atraso'
                              : isToday
                                ? '· Vence hoje'
                                : '· Previsto'}
                        </span>
                      </div>

                      <div className="text-sm font-mono tabular-nums font-bold text-[#F5D061]">
                        Total: {formatCurrency(dayTotal)}
                      </div>
                    </div>

                    <div className="divide-y divide-[#A78BFA]/10">
                      {items.map((item) => (
                        <div
                          key={item.installment.id}
                          className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="text-sm">
                            <span className="font-medium text-white">{item.customerName}</span>
                            <span className="text-[#9587B8]">
                              {' '}
                              · {item.productName} (Parcela {item.installment.number}/
                              {item.installmentsCount})
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-mono tabular-nums text-sm font-semibold text-white">
                              {formatCurrency(item.remainingAmount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openEditInstallment(item)}
                              className="px-2.5 py-1.5 rounded-lg text-xs text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] cursor-pointer"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setPaymentModalItem(item)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer"
                            >
                              REGISTRAR PAGAMENTO
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Histórico de Pagamentos Recebidos */
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden">
          {db.payments.length === 0 ? (
            <div className="py-14 px-6 text-center text-sm text-[#9587B8]">
              Nenhum pagamento registrado até o momento.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                    <th className="py-3.5 px-4">Data Recebimento</th>
                    <th className="py-3.5 px-4">Cliente</th>
                    <th className="py-3.5 px-4">Produto</th>
                    <th className="py-3.5 px-4">Forma</th>
                    <th className="py-3.5 px-4">Observações</th>
                    <th className="py-3.5 px-4 text-right">Valor Recebido</th>
                    <th className="py-3.5 px-4 text-right">Estornar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                  {db.payments.map((pay) => (
                    <tr key={pay.id} className="hover:bg-[#19112B] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs text-white whitespace-nowrap">
                        {formatDate(pay.paymentDate)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-white whitespace-nowrap">
                        {pay.customerName}
                      </td>
                      <td className="py-3.5 px-4 text-[#C9BEE6]">{pay.productName}</td>
                      <td className="py-3.5 px-4 text-xs text-[#D8D0EC] whitespace-nowrap">
                        {paymentMethodLabel(pay.paymentMethod)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#9587B8]">{pay.notes || '—'}</td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#F5D061] whitespace-nowrap">
                        {formatCurrency(pay.amount)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          title="Excluir / estornar este pagamento"
                          onClick={() => setConfirmDeletePayment(pay)}
                          className="p-2 rounded-lg text-[#B8AED2] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <RegisterPaymentModal
        item={paymentModalItem}
        onClose={() => setPaymentModalItem(null)}
      />

      {/* Edit Installment Modal (value + due date) */}
      <Modal
        open={Boolean(editingInstallment)}
        onClose={() => setEditingInstallment(null)}
        title="Editar Parcela"
        subtitle={
          editingInstallment
            ? `${editingInstallment.customerName} · ${editingInstallment.productName} (${editingInstallment.installment.number}/${editingInstallment.installmentsCount})`
            : undefined
        }
        maxWidth="sm"
      >
        <form onSubmit={handleSaveInstallmentEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Valor da Parcela (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={editAmount}
                onChange={(e) => setEditAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Data de Vencimento
              </label>
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Observações</label>
            <input
              type="text"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Ex: Combinado vencimento para dia 10..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[#A78BFA]/10">
            <button
              type="button"
              onClick={() => setEditingInstallment(null)}
              className="px-4 py-2 rounded-xl text-sm text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] cursor-pointer"
            >
              Salvar Parcela
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeletePayment)}
        onClose={() => setConfirmDeletePayment(null)}
        onConfirm={() => {
          if (confirmDeletePayment) deletePaymentRecord(confirmDeletePayment.id);
        }}
        title="Estornar pagamento recebido?"
        description={
          confirmDeletePayment
            ? `Ao estornar o recebimento de ${formatCurrency(
                confirmDeletePayment.amount
              )} (${confirmDeletePayment.productName}), o valor retornará automaticamente para o saldo pendente a receber.`
            : ''
        }
        confirmLabel="Confirmar Estorno"
        variant="warning"
      />
    </div>
  );
};
