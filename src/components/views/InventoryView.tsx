import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDownUp, PackagePlus, Search, SlidersHorizontal } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { NavTab, Product } from '../../types/finance';
import { formatCurrency, formatDate, formatNumber } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

interface InventoryViewProps {
  onNavigate: (tab: NavTab) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({ onNavigate }) => {
  const { db, metrics, adjustProductStock } = useFinance();

  const [filter, setFilter] = useState<'todos' | 'baixo' | 'esgotado'>('todos');
  const [search, setSearch] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [newQty, setNewQty] = useState<number>(0);
  const [adjustNotes, setAdjustNotes] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.products.filter((p) => {
      const min = p.minStockAlert > 0 ? p.minStockAlert : db.settings.defaultMinStock;
      if (filter === 'esgotado' && p.availableQty > 0) return false;
      if (filter === 'baixo' && (p.availableQty <= 0 || p.availableQty > min)) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [db.products, db.settings.defaultMinStock, filter, search]);

  const openAdjustModal = (p: Product) => {
    setAdjustTarget(p);
    setNewQty(p.availableQty);
    setAdjustNotes('');
  };

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    adjustProductStock(adjustTarget.id, newQty, adjustNotes);
    setAdjustTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Unidades Disponíveis</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-white">
            {formatNumber(metrics.totalAvailableUnits)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">
            Em {db.products.length} item(ns) no catálogo
          </div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/30 p-5">
          <div className="text-xs text-[#A99DC9]">Valor do Estoque (Custo)</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#F5D061]">
            {formatCurrency(metrics.inventoryCostValue)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">
            Potencial de venda: {formatCurrency(metrics.inventorySaleValue)}
          </div>
        </div>

        <div className="rounded-2xl bg-[#191224] border border-[#D4AF37]/35 p-5">
          <div className="text-xs text-[#F5D061]">Estoque Baixo</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#F5D061]">
            {metrics.lowStockProducts.length}
          </div>
          <div className="mt-1 text-xs text-[#C9BEE6]">Abaixo do mínimo configurado</div>
        </div>

        <div className="rounded-2xl bg-[#1A0E1B] border border-red-500/30 p-5">
          <div className="text-xs text-red-300">Produtos Esgotados</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-red-400">
            {metrics.outOfStockProducts.length}
          </div>
          <div className="mt-1 text-xs text-red-300/80">Necessitam reposição urgente</div>
        </div>
      </div>

      {/* Visual Stock Alerts */}
      {(metrics.outOfStockProducts.length > 0 || metrics.lowStockProducts.length > 0) && (
        <div className="rounded-2xl bg-[#150E24] border border-[#D4AF37]/35 p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#F5D061]" />
              <h2 className="font-display text-sm font-semibold text-white">
                Alertas de Reposição de Estoque
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('compras')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              <span>Registrar Compra</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {metrics.outOfStockProducts.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{p.name}</div>
                  <div className="text-xs text-red-300 font-medium mt-0.5">
                    Esgotado · 0 unidades disponíveis
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('compras')}
                  className="text-xs font-semibold text-white bg-red-600/80 hover:bg-red-600 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  Repor
                </button>
              </div>
            ))}
            {metrics.lowStockProducts.map((p) => (
              <div
                key={p.id}
                className="p-3.5 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{p.name}</div>
                  <div className="text-xs text-[#F5D061] mt-0.5 font-mono tabular-nums">
                    Estoque baixo · {p.availableQty} un. restantes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('compras')}
                  className="text-xs font-semibold text-[#090611] bg-[#D4AF37] hover:bg-[#E5C158] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  Repor
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8F80B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar itens do estoque..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0C0815] border border-[#A78BFA]/15 w-fit">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'baixo', label: 'Estoque Baixo' },
              { id: 'esgotado', label: 'Esgotados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.id ? 'bg-[#7C3AED] text-white' : 'text-[#B8AED2] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-[#9587B8]">
            Nenhum produto encontrado neste filtro de estoque.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                  <th className="py-3.5 px-4">Produto</th>
                  <th className="py-3.5 px-4 text-right">Disponível</th>
                  <th className="py-3.5 px-4 text-right">Alerta Mín.</th>
                  <th className="py-3.5 px-4 text-right">Valor em Estoque</th>
                  <th className="py-3.5 px-4">Situação</th>
                  <th className="py-3.5 px-4 text-right">Ajuste</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                {filteredProducts.map((p) => {
                  const min = p.minStockAlert > 0 ? p.minStockAlert : db.settings.defaultMinStock;
                  const isOut = p.availableQty <= 0;
                  const isLow = !isOut && p.availableQty <= min;

                  return (
                    <tr key={p.id} className="hover:bg-[#19112B] transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-white">{p.name}</div>
                        <div className="text-xs text-[#9587B8] mt-0.5">{p.category}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-white">
                        {p.availableQty} un.
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#A99DC9]">
                        {min} un.
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#F5D061]">
                        {formatCurrency(p.availableQty * p.acquisitionCost)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium">
                        {isOut ? (
                          <span className="text-red-400">Esgotado</span>
                        ) : isLow ? (
                          <span className="text-[#F5D061]">Estoque baixo</span>
                        ) : (
                          <span className="text-[#C4B5FD]">Normal</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openAdjustModal(p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#1C1430] hover:bg-[#2A1E47] text-white border border-[#A78BFA]/20 transition-colors cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-[#F5D061]" />
                          <span>Ajustar Qtd</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Stock Movements */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ArrowDownUp className="w-4 h-4 text-[#A78BFA]" />
          <h2 className="font-display text-base font-semibold text-white">
            Histórico de Movimentações de Estoque
          </h2>
        </div>

        {db.movements.length === 0 ? (
          <p className="text-sm text-[#9587B8] py-4">
            As entradas por compra e saídas por venda aparecerão registradas aqui automaticamente.
          </p>
        ) : (
          <div className="divide-y divide-[#A78BFA]/10">
            {db.movements.slice(0, 15).map((m) => (
              <div
                key={m.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-medium text-white">{m.productName}</span>
                  <span className="text-xs text-[#A99DC9]">
                    {' '}
                    · {formatDate(m.date)} · {m.notes}
                  </span>
                </div>
                <div className="font-mono tabular-nums text-xs shrink-0">
                  <span
                    className={`font-semibold ${
                      m.quantityDelta >= 0 ? 'text-[#F5D061]' : 'text-red-300'
                    }`}
                  >
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} un.
                  </span>
                  <span className="text-[#9587B8]">
                    {' '}
                    ({m.previousQty} → {m.newQty})
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Adjustment Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Ajuste Manual de Estoque"
        subtitle={adjustTarget ? `Produto: ${adjustTarget.name}` : undefined}
        maxWidth="sm"
      >
        <form onSubmit={handleAdjustSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Nova Quantidade Disponível
            </label>
            <input
              type="number"
              min={0}
              required
              value={newQty}
              onChange={(e) => setNewQty(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Motivo do Ajuste
            </label>
            <input
              type="text"
              value={adjustNotes}
              onChange={(e) => setAdjustNotes(e.target.value)}
              placeholder="Ex: Conferência física, perda ou avaria..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="px-4 py-2 rounded-xl text-sm text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] cursor-pointer"
            >
              Salvar Ajuste
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
