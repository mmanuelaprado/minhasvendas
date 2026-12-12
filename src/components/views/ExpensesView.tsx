import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Expense, ExpensePaymentMethod } from '../../types/finance';
import {
  formatCurrency,
  formatDate,
  getTodayISO,
  paymentMethodLabel,
} from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const EXPENSE_CATEGORIES = [
  'Marketing & Anúncios',
  'Embalagens',
  'Frete & Logística',
  'Aluguel & Estrutura',
  'Softwares & Taxas',
  'Impostos & Contabilidade',
  'Pró-labore / Equipe',
  'Outros',
];

export const ExpensesView: React.FC = () => {
  const { db, metrics, addExpense, updateExpense, deleteExpense } = useFinance();

  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Expense | null>(null);

  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('pix');
  const [notes, setNotes] = useState('');

  const openNewModal = () => {
    setEditing(null);
    setDescription('');
    setCategory(EXPENSE_CATEGORIES[0]);
    setAmount(0);
    setDate(getTodayISO());
    setPaymentMethod('pix');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditing(exp);
    setDescription(exp.description);
    setCategory(exp.category);
    setAmount(exp.amount);
    setDate(exp.date);
    setPaymentMethod(exp.paymentMethod);
    setNotes(exp.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || amount <= 0) return;

    if (editing) {
      updateExpense(editing.id, {
        description: description.trim(),
        category,
        amount,
        date,
        paymentMethod,
        notes: notes.trim(),
      });
    } else {
      addExpense({
        description,
        category,
        amount,
        date,
        paymentMethod,
        notes,
      });
    }
    setModalOpen(false);
  };

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.expenses.filter((e) => {
      if (monthFilter && !e.date.startsWith(monthFilter)) return false;
      if (q) {
        const mDesc = e.description.toLowerCase().includes(q);
        const mCat = e.category.toLowerCase().includes(q);
        if (!mDesc && !mCat) return false;
      }
      return true;
    });
  }, [db.expenses, search, monthFilter]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amount, 0),
    [filteredExpenses]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Total de Despesas (Geral)</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-white">
            {formatCurrency(metrics.totalExpenses)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">Descontado automaticamente do lucro</div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Total no Filtro ({filteredExpenses.length})</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#C4B5FD]">
            {formatCurrency(filteredTotal)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">Despesas selecionadas</div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/30 p-5">
          <div className="text-xs text-[#A99DC9]">Lucro Líquido Atual</div>
          <div
            className={`mt-1.5 text-2xl font-display font-bold tabular-nums ${
              metrics.netProfit >= 0 ? 'text-[#F5D061]' : 'text-red-400'
            }`}
          >
            {formatCurrency(metrics.netProfit)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">Após deduções operacionais</div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-[#8F80B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar despesa por descrição ou categoria..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <input
            type="month"
            aria-label="Filtrar por mês"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-xs font-mono text-white focus:outline-none focus:border-[#D4AF37]"
          />

          {monthFilter && (
            <button
              type="button"
              onClick={() => setMonthFilter('')}
              className="text-xs font-medium text-[#F5D061] hover:underline cursor-pointer"
            >
              Todos os meses
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Despesa</span>
        </button>
      </div>

      {/* Expenses Table */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden">
        {filteredExpenses.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <p className="text-base font-medium text-white">Nenhuma despesa registrada</p>
            <p className="text-sm text-[#9587B8]">
              Cadastre despesas como tráfego pago, embalagens, aluguel ou taxas para obter o lucro
              líquido real.
            </p>
            <button
              type="button"
              onClick={openNewModal}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#7C3AED] hover:bg-[#8B5CF6] text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Despesa</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                  <th className="py-3.5 px-4">Data</th>
                  <th className="py-3.5 px-4">Descrição</th>
                  <th className="py-3.5 px-4">Categoria</th>
                  <th className="py-3.5 px-4">Pagamento</th>
                  <th className="py-3.5 px-4 text-right">Valor</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#19112B] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#C9BEE6] whitespace-nowrap">
                      {formatDate(exp.date)}
                    </td>
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="font-medium text-white">{exp.description}</div>
                      {exp.notes && <div className="text-xs text-[#9587B8] mt-0.5">{exp.notes}</div>}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#D8D0EC] whitespace-nowrap">
                      {exp.category}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#C9BEE6] whitespace-nowrap">
                      {paymentMethodLabel(exp.paymentMethod)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                      {formatCurrency(exp.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Editar despesa"
                          onClick={() => openEditModal(exp)}
                          className="p-2 rounded-lg text-[#B8AED2] hover:text-white hover:bg-[#271B42] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Excluir despesa"
                          onClick={() => setConfirmDelete(exp)}
                          className="p-2 rounded-lg text-[#B8AED2] hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Despesa' : 'Registrar Nova Despesa'}
        subtitle="O valor será descontado automaticamente do lucro líquido."
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Descrição</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Embalagens personalizadas, Anúncios..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Valor (R$)</label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Data</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Forma de Pagamento
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as ExpensePaymentMethod)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="pix">PIX</option>
                <option value="dinheiro">Dinheiro</option>
                <option value="cartao">Cartão</option>
                <option value="boleto">Boleto / Transferência</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Observações</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes opcionais..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-[#A78BFA]/10">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] cursor-pointer"
            >
              {editing ? 'Salvar Despesa' : 'Cadastrar Despesa'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteExpense(confirmDelete.id);
        }}
        title="Excluir despesa?"
        description={
          confirmDelete
            ? `Tem certeza que deseja excluir "${confirmDelete.description}" (${formatCurrency(
                confirmDelete.amount
              )})? O lucro líquido será recalculado imediatamente.`
            : ''
        }
        confirmLabel="Excluir Despesa"
        variant="danger"
      />
    </div>
  );
};
