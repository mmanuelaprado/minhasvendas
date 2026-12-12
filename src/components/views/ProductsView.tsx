import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { Product } from '../../types/finance';
import { formatCurrency, formatDate, formatPercent, getTodayISO } from '../../utils/formatters';
import {
  calculateProductMarginPercent,
  calculateProductMarkupPercent,
  getSoldUnitsForProduct,
} from '../../utils/financeCalculations';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export const ProductsView: React.FC = () => {
  const { db, addProduct, updateProduct, deleteProduct } = useFinance();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Product | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [purchasedQty, setPurchasedQty] = useState<number>(1);
  const [availableQty, setAvailableQty] = useState<number>(1);
  const [acquisitionCost, setAcquisitionCost] = useState<number>(0);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [minStockAlert, setMinStockAlert] = useState<number>(db.settings.defaultMinStock);
  const [purchaseDate, setPurchaseDate] = useState(getTodayISO());

  const openNewModal = () => {
    setEditing(null);
    setName('');
    setCategory('Ampolas');
    setPurchasedQty(1);
    setAvailableQty(1);
    setAcquisitionCost(0);
    setSalePrice(0);
    setMinStockAlert(db.settings.defaultMinStock);
    setPurchaseDate(getTodayISO());
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setPurchasedQty(p.purchasedQty);
    setAvailableQty(p.availableQty);
    setAcquisitionCost(p.acquisitionCost);
    setSalePrice(p.salePrice);
    setMinStockAlert(p.minStockAlert);
    setPurchaseDate(p.purchaseDate);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    if (editing) {
      updateProduct(editing.id, {
        name: name.trim(),
        category: category.trim() || 'Ampolas',
        purchasedQty: Math.max(0, purchasedQty),
        availableQty: Math.max(0, availableQty),
        acquisitionCost: Math.max(0, acquisitionCost),
        salePrice: Math.max(0, salePrice),
        minStockAlert: Math.max(0, minStockAlert),
        purchaseDate,
      });
    } else {
      addProduct({
        name,
        category,
        purchasedQty,
        availableQty,
        acquisitionCost,
        salePrice,
        minStockAlert,
        purchaseDate,
      });
    }
    setModalOpen(false);
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return db.products;
    return db.products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [db.products, search]);

  const formMarginPct = calculateProductMarginPercent(acquisitionCost, salePrice);
  const formUnitProfit = salePrice - acquisitionCost;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8F80B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto por nome ou categoria..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Produto</span>
        </button>
      </div>

      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
        {filteredProducts.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <p className="text-base font-medium text-white">Nenhum produto encontrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                  <th className="py-3.5 px-4">Produto / Categoria</th>
                  <th className="py-3.5 px-4">Data Compra</th>
                  <th className="py-3.5 px-4 text-right">Comprada</th>
                  <th className="py-3.5 px-4 text-right">Vendida</th>
                  <th className="py-3.5 px-4 text-right">Disponível</th>
                  <th className="py-3.5 px-4 text-right">Custo Aquisição</th>
                  <th className="py-3.5 px-4 text-right">Preço Venda</th>
                  <th className="py-3.5 px-4 text-right">Margem Lucro</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                {filteredProducts.map((p) => {
                  const soldQty = getSoldUnitsForProduct(p.id, db.sales);
                  const marginPct = calculateProductMarginPercent(p.acquisitionCost, p.salePrice);
                  const markupPct = calculateProductMarkupPercent(p.acquisitionCost, p.salePrice);
                  const unitProfit = p.salePrice - p.acquisitionCost;

                  return (
                    <tr key={p.id} className="hover:bg-[#19112B] transition-colors">
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <div className="font-medium text-white">{p.name}</div>
                        <div className="text-xs text-[#9587B8] mt-0.5">{p.category}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#C9BEE6] whitespace-nowrap">
                        {formatDate(p.purchaseDate)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#C9BEE6]">
                        {p.purchasedQty}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#C4B5FD]">
                        {soldQty}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                        <span
                          className={
                            p.availableQty <= 0
                              ? 'text-red-400'
                              : p.availableQty <= p.minStockAlert
                                ? 'text-[#F5D061]'
                                : 'text-white'
                          }
                        >
                          {p.availableQty}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#D8D0EC] whitespace-nowrap">
                        {formatCurrency(p.acquisitionCost)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                        {formatCurrency(p.salePrice)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-[#F5D061]">
                          {formatPercent(marginPct)}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#9587B8]">
                          {formatCurrency(unitProfit)} · Markup {formatPercent(markupPct)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            title="Editar produto"
                            onClick={() => openEditModal(p)}
                            className="p-2 rounded-lg text-[#B8AED2] hover:text-white hover:bg-[#271B42] transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            title="Excluir produto"
                            onClick={() => setConfirmDelete(p)}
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

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Produto' : 'Cadastrar Novo Produto'}
        subtitle="Edite custo de aquisição individual, preço de venda ou quantidades."
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Nome do Produto
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: TG, Tizerc..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Categoria</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex: Ampolas"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Qtd. Comprada
              </label>
              <input
                type="number"
                min={0}
                value={purchasedQty}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setPurchasedQty(val);
                  if (!editing) setAvailableQty(val);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Qtd. Disponível
              </label>
              <input
                type="number"
                min={0}
                value={availableQty}
                onChange={(e) => setAvailableQty(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Alerta Estoque Mín.
              </label>
              <input
                type="number"
                min={0}
                value={minStockAlert}
                onChange={(e) => setMinStockAlert(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Custo de Aquisição (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={acquisitionCost}
                onChange={(e) => setAcquisitionCost(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Preço de Venda (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={salePrice}
                onChange={(e) => setSalePrice(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Data da Compra
              </label>
              <input
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#18102A] border border-[#D4AF37]/25 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div>
              <span className="text-[#A99DC9]">Lucro unitário: </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  formUnitProfit >= 0 ? 'text-[#F5D061]' : 'text-red-400'
                }`}
              >
                {formatCurrency(formUnitProfit)}
              </span>
            </div>
            <div>
              <span className="text-[#A99DC9]">Margem sobre venda: </span>
              <span className="font-mono tabular-nums font-semibold text-white">
                {formatPercent(formMarginPct)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#A78BFA]/10">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] border border-[#A78BFA]/15 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer"
            >
              {editing ? 'Salvar Produto' : 'Cadastrar Produto'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteProduct(confirmDelete.id);
        }}
        title="Excluir produto do catálogo?"
        description={
          confirmDelete
            ? `Tem certeza que deseja excluir "${confirmDelete.name}"? O histórico de vendas antigas permanecerá preservado.`
            : ''
        }
        confirmLabel="Excluir Produto"
        variant="danger"
      />
    </div>
  );
};
