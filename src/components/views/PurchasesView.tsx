import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { Purchase } from '../../types/finance';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export const PurchasesView: React.FC = () => {
  const { db, metrics, addPurchase, deletePurchase, updateSettings } = useFinance();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [initialModalOpen, setInitialModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Purchase | null>(null);

  const [initialInput, setInitialInput] = useState<number>(db.settings.initialInvestment);

  const [isNewProduct, setIsNewProduct] = useState(db.products.length === 0);
  const [productId, setProductId] = useState('');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Ampolas');
  const [quantity, setQuantity] = useState<number>(1);
  const [unitCost, setUnitCost] = useState<number>(0);
  const [suggestedSalePrice, setSuggestedSalePrice] = useState<number>(0);
  const [additionalCosts, setAdditionalCosts] = useState<number>(0);
  const [supplier, setSupplier] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');

  const openNewPurchaseModal = () => {
    const firstProd = db.products[0];
    if (firstProd) {
      setIsNewProduct(false);
      setProductId(firstProd.id);
      setProductName(firstProd.name);
      setCategory(firstProd.category);
      setUnitCost(firstProd.acquisitionCost);
      setSuggestedSalePrice(firstProd.salePrice);
    } else {
      setIsNewProduct(true);
      setProductId('');
      setProductName('');
      setCategory('Ampolas');
      setUnitCost(0);
      setSuggestedSalePrice(0);
    }
    setQuantity(4);
    setAdditionalCosts(0);
    setSupplier('');
    setPurchaseDate(getTodayISO());
    setNotes('');
    setModalOpen(true);
  };

  const handleSelectExistingProduct = (id: string) => {
    setProductId(id);
    const prod = db.products.find((p) => p.id === id);
    if (prod) {
      setProductName(prod.name);
      setCategory(prod.category);
      setUnitCost(prod.acquisitionCost);
      setSuggestedSalePrice(prod.salePrice);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;

    addPurchase({
      productId: isNewProduct ? null : productId || null,
      createProductIfMissing: isNewProduct,
      suggestedSalePrice,
      productName,
      category,
      quantity,
      unitCost,
      additionalCosts,
      supplier,
      purchaseDate,
      notes,
    });
    setModalOpen(false);
  };

  const filteredPurchases = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return db.purchases;
    return db.purchases.filter(
      (p) =>
        p.productName.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [db.purchases, search]);

  const nonInitialPurchasesTotal = useMemo(
    () => db.purchases.filter((p) => !p.isInitialLot).reduce((acc, p) => acc + p.totalInvested, 0),
    [db.purchases]
  );

  const totalInvestmentAll = metrics.initialInvestment + nonInitialPurchasesTotal;

  return (
    <div className="space-y-6">
      {/* Investment Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#A99DC9]">Investimento Inicial</span>
            <button
              type="button"
              onClick={() => {
                setInitialInput(db.settings.initialInvestment);
                setInitialModalOpen(true);
              }}
              className="text-xs font-medium text-[#F5D061] hover:underline cursor-pointer"
            >
              Alterar
            </button>
          </div>
          <div className="text-2xl font-display font-bold tabular-nums text-white">
            {formatCurrency(metrics.initialInvestment)}
          </div>
          <div className="text-xs text-[#9587B8]">Lote inicial de 8 ampolas</div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Total em Compras Registradas</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-white">
            {formatCurrency(metrics.totalPurchasesInvested)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">
            {db.purchases.length} compra(s) registrada(s)
          </div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5">
          <div className="text-xs text-[#A99DC9]">Custos Adicionais (Frete/Taxas)</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#C4B5FD]">
            {formatCurrency(metrics.totalAdditionalPurchaseCosts)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">Descontados do lucro líquido</div>
        </div>

        <div className="rounded-2xl bg-[#120C1F] border border-[#D4AF37]/35 p-5">
          <div className="text-xs text-[#A99DC9]">Investimento Total Acumulado</div>
          <div className="mt-1.5 text-2xl font-display font-bold tabular-nums text-[#F5D061]">
            {formatCurrency(totalInvestmentAll)}
          </div>
          <div className="mt-1 text-xs text-[#9587B8]">Capital inicial + reposições</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8F80B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar compra por mercadoria ou fornecedor..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <button
          type="button"
          onClick={openNewPurchaseModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Compra</span>
        </button>
      </div>

      {/* Purchases History Table */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 overflow-hidden">
        {filteredPurchases.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <p className="text-base font-medium text-white">Nenhuma compra encontrada</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#A78BFA]/12 bg-[#160F26] text-xs font-medium text-[#A99DC9]">
                  <th className="py-3.5 px-4">Data</th>
                  <th className="py-3.5 px-4">Mercadoria / Categoria</th>
                  <th className="py-3.5 px-4">Fornecedor</th>
                  <th className="py-3.5 px-4 text-right">Qtd</th>
                  <th className="py-3.5 px-4 text-right">Custo Unit.</th>
                  <th className="py-3.5 px-4 text-right">Adicionais</th>
                  <th className="py-3.5 px-4 text-right">Total Investido</th>
                  <th className="py-3.5 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78BFA]/10 text-sm">
                {filteredPurchases.map((p) => (
                  <tr key={p.id} className="hover:bg-[#19112B] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs text-[#C9BEE6] whitespace-nowrap">
                      {formatDate(p.purchaseDate)}
                    </td>
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="font-medium text-white">{p.productName}</div>
                      <div className="text-xs text-[#9587B8] mt-0.5">
                        {p.category}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[#D8D0EC] whitespace-nowrap">{p.supplier}</td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-white">
                      {p.quantity}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#D8D0EC] whitespace-nowrap">
                      {formatCurrency(p.unitCost)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#C4B5FD] whitespace-nowrap">
                      {formatCurrency(p.additionalCosts)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#F5D061] whitespace-nowrap">
                      {formatCurrency(p.totalInvested)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        title="Excluir compra"
                        onClick={() => setConfirmDelete(p)}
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

      {/* Purchase Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Registrar Compra de Mercadoria"
        subtitle="A compra aumenta automaticamente o estoque disponível e entra no histórico de investimentos."
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {db.products.length > 0 && (
            <div className="flex items-center gap-2 p-1 rounded-xl bg-[#0C0815] border border-[#A78BFA]/15 w-fit">
              <button
                type="button"
                onClick={() => setIsNewProduct(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  !isNewProduct ? 'bg-[#7C3AED] text-white' : 'text-[#B8AED2] hover:text-white'
                }`}
              >
                Repor Produto Existente
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsNewProduct(true);
                  setProductId('');
                  setProductName('');
                  setCategory('Ampolas');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  isNewProduct ? 'bg-[#7C3AED] text-white' : 'text-[#B8AED2] hover:text-white'
                }`}
              >
                Novo Produto
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isNewProduct && db.products.length > 0 ? (
              <div>
                <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                  Produto para Reposição
                </label>
                <select
                  value={productId}
                  onChange={(e) => handleSelectExistingProduct(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  {db.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Atual: {p.availableQty} un.)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                  Nome da Mercadoria
                </label>
                <input
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Nome do produto"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}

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
                Quantidade Adquirida
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Custo Unitário (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={unitCost}
                onChange={(e) => setUnitCost(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Custos Adicionais (Frete/Taxas)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={additionalCosts}
                onChange={(e) => setAdditionalCosts(Math.max(0, Number(e.target.value)))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {isNewProduct && (
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Preço de Venda Sugerido no Catálogo (R$)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={suggestedSalePrice}
                onChange={(e) => setSuggestedSalePrice(Math.max(0, Number(e.target.value)))}
                className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Fornecedor</label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Nome do fornecedor"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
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

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Observações</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Nota fiscal, lote ou condições de pagamento..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#A78BFA]/12">
            <div className="text-sm">
              <span className="text-[#A99DC9]">Valor Total Investido: </span>
              <span className="font-mono tabular-nums font-bold text-[#F5D061]">
                {formatCurrency(quantity * unitCost + additionalCosts)}
              </span>
            </div>

            <div className="flex items-center gap-3">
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
                Confirmar Compra
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={initialModalOpen}
        onClose={() => setInitialModalOpen(false)}
        title="Investimento Inicial do Negócio"
        subtitle="Edite o valor do investimento inicial registrado."
        maxWidth="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateSettings({ initialInvestment: Math.max(0, initialInput) });
            setInitialModalOpen(false);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Investimento Inicial (R$)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={initialInput}
              onChange={(e) => setInitialInput(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setInitialModalOpen(false)}
              className="px-4 py-2 rounded-xl text-sm text-[#D8D0EC] bg-[#1C1430] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#D4AF37] text-[#090611] cursor-pointer"
            >
              Salvar Valor
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={(deductStock) => {
          if (confirmDelete) deletePurchase(confirmDelete.id, Boolean(deductStock));
        }}
        title="Excluir registro de compra?"
        description={
          confirmDelete
            ? `Deseja excluir a compra de "${confirmDelete.productName}" (${formatCurrency(
                confirmDelete.totalInvested
              )})?`
            : ''
        }
        confirmLabel="Excluir Compra"
        variant="danger"
        checkboxLabel={
          confirmDelete && confirmDelete.productId
            ? `Subtrair ${confirmDelete.quantity} unidade(s) do estoque do produto`
            : undefined
        }
        checkboxDefault={true}
      />
    </div>
  );
};
