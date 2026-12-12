import React, { useMemo, useState } from 'react';
import { Ban, Check, Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { Sale, SaleStatus } from '../../types/finance';
import {
  formatCurrency,
  formatDate,
  getCurrentMonthISO,
  paymentMethodLabel,
  saleStatusLabel,
} from '../../utils/formatters';
import { getSalePendingAmount, getSaleReceivedAmount } from '../../utils/financeCalculations';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { SaleFormModal } from '../modals/SaleFormModal';

export const SalesView: React.FC = () => {
  const { db, updateSaleCustomerName, cancelSale, deleteSale } = useFinance();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | SaleStatus>('todos');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [editingCustomerSaleId, setEditingCustomerSaleId] = useState<string | null>(null);
  const [customerDraft, setCustomerDraft] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<Sale | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Sale | null>(null);

  const startInlineCustomerEdit = (sale: Sale) => {
    setEditingCustomerSaleId(sale.id);
    setCustomerDraft(sale.customerName || '');
  };

  const saveInlineCustomerEdit = (saleId: string) => {
    updateSaleCustomerName(saleId, customerDraft);
    setEditingCustomerSaleId(null);
  };

  const cancelInlineCustomerEdit = () => {
    setEditingCustomerSaleId(null);
    setCustomerDraft('');
  };

  const applyCurrentMonthFilter = () => {
    const ym = getCurrentMonthISO();
    setStartDate(`${ym}-01`);
    setEndDate(`${ym}-31`);
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('todos');
    setStartDate('');
    setEndDate('');
  };

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.sales.filter((s) => {
      if (statusFilter !== 'todos' && s.status !== statusFilter) return false;
      if (startDate && s.saleDate < startDate) return false;
      if (endDate && s.saleDate > endDate) return false;
      if (q) {
        const matchProduct = s.productName.toLowerCase().includes(q);
        const matchCustomer = s.customerName.toLowerCase().includes(q);
        const matchDate = formatDate(s.saleDate).includes(q) || s.saleDate.includes(q);
        if (!matchProduct && !matchCustomer && !matchDate) return false;
      }
      return true;
    });
  }, [db.sales, search, statusFilter, startDate, endDate]);

  const summary = useMemo(() => {
    const active = filteredSales.filter((s) => s.status !== 'cancelado');
    const revenue = active.reduce((acc, s) => acc + s.totalAmount, 0);
    const received = active.reduce((acc, s) => acc + getSaleReceivedAmount(s, db.payments), 0);
    const pending = active.reduce((acc, s) => acc + getSalePendingAmount(s, db.payments), 0);
    return { count: filteredSales.length, revenue, received, pending };
  }, [filteredSales, db.payments]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#8F80B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar por cliente, produto ou data..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={applyCurrentMonthFilter}
              className="px-3 py-2 rounded-xl text-xs font-medium bg-[#1A122C] hover:bg-[#251A3E] text-[#D8D0EC] border border-[#A78BFA]/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              Este mês
            </button>
            <input
              type="date"
              aria-label="Data inicial"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-xs font-mono text-white focus:outline-none focus:border-[#D4AF37]"
            />
            <span className="text-xs text-[#9587B8]">até</span>
            <input
              type="date"
              aria-label="Data final"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-xs font-mono text-white focus:outline-none focus:border-[#D4AF37]"
            />
            {(search || statusFilter !== 'todos' || startDate || endDate) && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3 py-2 rounded-xl text-xs font-medium text-[#F5D061] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#A78BFA]/10">
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#0C0815] border border-[#A78BFA]/15 w-fit">
            {(['todos', 'pago', 'parcial', 'pendente', 'cancelado'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-[#B8AED2] hover:text-white'
                }`}
              >
                {st === 'todos' ? 'Todos' : saleStatusLabel(st)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingSale(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Venda</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 px-5 py-4">
          <div className="text-xs text-[#A99DC9]">Faturamento no filtro ({summary.count})</div>
          <div className="mt-1 text-xl font-display font-bold tabular-nums text-white">
            {formatCurrency(summary.revenue)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/30 px-5 py-4">
          <div className="text-xs text-[#A99DC9]">Total recebido no filtro</div>
          <div className="mt-1 text-xl font-display font-bold tabular-nums text-[#F5D061]">
            {formatCurrency(summary.received)}
          </div>
        </div>
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 px-5 py-4">
          <div className="text-xs text-[#A99DC9]">Pendente no filtro</div>
          <div className="mt-1 text-xl font-display font-bold tabular-nums text-[#C4B5FD]">
            {formatCurrency(summary.pending)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
        {filteredSales.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <p className="text-base font-medium text-white">Nenhuma venda encontrada</p>
            <p className="text-sm text-[#9587B8]">
              Tente ajustar os termos de busca ou o intervalo de datas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                  <th className="py-3.5 px-4">Data</th>
                  <th className="py-3.5 px-4">Produto / Categoria</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4 text-right">Qtd</th>
                  <th className="py-3.5 px-4 text-right">Valor Total</th>
                  <th className="py-3.5 px-4 text-right">Recebido</th>
                  <th className="py-3.5 px-4 text-right">Pendente</th>
                  <th className="py-3.5 px-4">Pagamento</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                {filteredSales.map((sale) => {
                  const received = getSaleReceivedAmount(sale, db.payments);
                  const pending = getSalePendingAmount(sale, db.payments);
                  const isCanceled = sale.status === 'cancelado';

                  return (
                    <tr
                      key={sale.id}
                      className={`hover:bg-[#19112B] transition-colors ${
                        isCanceled ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-xs text-[#C9BEE6] whitespace-nowrap">
                        {formatDate(sale.saleDate)}
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div className="font-medium text-white">{sale.productName}</div>
                        <div className="text-xs text-[#9587B8] mt-0.5">
                          {sale.category}
                          {sale.notes ? ` · ${sale.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#D8D0EC] whitespace-nowrap">
                        {editingCustomerSaleId === sale.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              autoFocus
                              aria-label="Nome do cliente"
                              value={customerDraft}
                              onChange={(e) => setCustomerDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  saveInlineCustomerEdit(sale.id);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  cancelInlineCustomerEdit();
                                }
                              }}
                              placeholder="Nome do cliente"
                              className="w-36 px-2.5 py-1 rounded-lg bg-[#0D0817] border border-[#D4AF37] text-xs font-medium text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              title="Salvar nome do cliente"
                              onClick={() => saveInlineCustomerEdit(sale.id)}
                              className="p-1.5 rounded-lg bg-[#D4AF37] text-[#090611] hover:bg-[#E5C158] transition-colors cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Cancelar edição"
                              onClick={cancelInlineCustomerEdit}
                              className="p-1.5 rounded-lg bg-[#1C1430] text-[#B8AED2] hover:text-white transition-colors cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startInlineCustomerEdit(sale)}
                            title="Clique para editar o nome do cliente"
                            className="group inline-flex items-center gap-1.5 px-2 py-1 -mx-2 rounded-lg hover:bg-[#23183C] transition-colors cursor-pointer text-left"
                          >
                            <span className="font-medium text-white">
                              {sale.customerName || 'Não informado'}
                            </span>
                            <Edit3 className="w-3.5 h-3.5 text-[#8F80B8] opacity-60 group-hover:opacity-100 group-hover:text-[#F5D061] transition-opacity" />
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                        {sale.quantity}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                        {formatCurrency(sale.totalAmount)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#F5D061] whitespace-nowrap">
                        {formatCurrency(received)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#C4B5FD] whitespace-nowrap">
                        {formatCurrency(pending)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#D8D0EC] whitespace-nowrap">
                        {paymentMethodLabel(sale.paymentMethod)}
                        {sale.paymentMethod === 'parcelado' && sale.installments.length > 0
                          ? ` (${sale.installments.length}x)`
                          : ''}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium">
                        <span
                          className={
                            sale.status === 'pago'
                              ? 'text-[#F5D061]'
                              : sale.status === 'parcial'
                                ? 'text-[#A78BFA]'
                                : sale.status === 'cancelado'
                                  ? 'text-[#9587B8]'
                                  : 'text-amber-300'
                          }
                        >
                          {saleStatusLabel(sale.status)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {!isCanceled && (
                            <>
                              <button
                                type="button"
                                title="Editar venda"
                                onClick={() => {
                                  setEditingSale(sale);
                                  setModalOpen(true);
                                }}
                                className="p-2 rounded-lg text-[#B8AED2] hover:text-white hover:bg-[#271B42] transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Cancelar venda e estornar estoque"
                                onClick={() => setConfirmCancel(sale)}
                                className="p-2 rounded-lg text-[#B8AED2] hover:text-[#F5D061] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            title="Excluir registro"
                            onClick={() => setConfirmDelete(sale)}
                            className="p-2 rounded-lg text-[#B8AED2] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      <SaleFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingSale(null);
        }}
        editingSale={editingSale}
      />

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        onClose={() => setConfirmCancel(null)}
        onConfirm={() => {
          if (confirmCancel) cancelSale(confirmCancel.id);
        }}
        title="Cancelar venda e estornar valores?"
        description={
          confirmCancel
            ? `Ao cancelar a venda de "${confirmCancel.productName}" (${formatCurrency(
                confirmCancel.totalAmount
              )}), as ${confirmCancel.quantity} unidade(s) serão devolvidas ao estoque e os valores/pagamentos serão estornados dos cálculos financeiros.`
            : ''
        }
        confirmLabel="Confirmar Cancelamento"
        variant="warning"
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={(restoreStock) => {
          if (confirmDelete) deleteSale(confirmDelete.id, Boolean(restoreStock));
        }}
        title="Excluir registro de venda?"
        description={
          confirmDelete
            ? `Deseja remover permanentemente a venda de "${confirmDelete.productName}" (${formatCurrency(
                confirmDelete.totalAmount
              )})? Esta ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir Venda"
        variant="danger"
        checkboxLabel={
          confirmDelete && confirmDelete.status !== 'cancelado' && confirmDelete.productId
            ? `Devolver ${confirmDelete.quantity} unidade(s) ao estoque do produto`
            : undefined
        }
        checkboxDefault={true}
      />
    </div>
  );
};
