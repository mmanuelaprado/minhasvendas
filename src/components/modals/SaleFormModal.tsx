import React, { useEffect, useMemo, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import type { Installment, PaymentMethod, Sale, SaleStatus } from '../../types/finance';
import { addMonthsISO, formatCurrency, generateId, getTodayISO } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

interface SaleFormModalProps {
  open: boolean;
  onClose: () => void;
  editingSale?: Sale | null;
}

function buildInstallments(
  saleId: string,
  totalAmount: number,
  downPayment: number,
  count: number,
  firstDueDate: string,
  existing?: Installment[]
): Installment[] {
  const safeCount = Math.max(1, Math.min(36, Math.round(count) || 1));
  const remaining = Math.max(0, Number((totalAmount - downPayment).toFixed(2)));
  const baseValue = Math.floor((remaining / safeCount) * 100) / 100;
  const remainder = Number((remaining - baseValue * safeCount).toFixed(2));

  return Array.from({ length: safeCount }, (_, idx) => {
    const prev = existing?.[idx];
    const amount = idx === safeCount - 1 ? Number((baseValue + remainder).toFixed(2)) : baseValue;
    return {
      id: prev?.id || generateId('inst'),
      saleId,
      number: idx + 1,
      amount,
      dueDate: prev ? prev.dueDate : firstDueDate ? addMonthsISO(firstDueDate, idx) : '',
      status: prev?.status || 'pendente',
      paidDate: prev?.paidDate,
      paidAmount: prev?.paidAmount || 0,
      notes: prev?.notes,
    };
  });
}

export const SaleFormModal: React.FC<SaleFormModalProps> = ({ open, onClose, editingSale }) => {
  const { db, addSale, updateSale } = useFinance();

  const [useCatalogProduct, setUseCatalogProduct] = useState(true);
  const [productId, setProductId] = useState<string>('');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('');
  const [quantity, setQuantity] = useState<number>(1);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [unitCostSnapshot, setUnitCostSnapshot] = useState<number>(0);
  const [totalAmount, setTotalAmount] = useState<number>(0);
  const [customerName, setCustomerName] = useState('');
  const [saleDate, setSaleDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('avista');
  const [status, setStatus] = useState<SaleStatus>('pago');
  const [downPayment, setDownPayment] = useState<number>(0);
  const [installmentsCount, setInstallmentsCount] = useState<number>(2);
  const [firstDueDate, setFirstDueDate] = useState<string>(addMonthsISO(getTodayISO(), 1));
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');

    if (editingSale) {
      const hasCatalog = Boolean(editingSale.productId);
      setUseCatalogProduct(hasCatalog);
      setProductId(editingSale.productId || '');
      setProductName(editingSale.productName);
      setCategory(editingSale.category);
      setQuantity(editingSale.quantity);
      setUnitPrice(editingSale.unitPrice);
      setUnitCostSnapshot(editingSale.unitCostSnapshot);
      setTotalAmount(editingSale.totalAmount);
      setCustomerName(editingSale.customerName);
      setSaleDate(editingSale.saleDate);
      setPaymentMethod(editingSale.paymentMethod);
      setStatus(editingSale.status);
      setDownPayment(editingSale.downPayment);
      setInstallmentsCount(Math.max(1, editingSale.installments.length || 2));
      setFirstDueDate(editingSale.installments[0]?.dueDate || '');
      setInstallments(editingSale.installments);
      setNotes(editingSale.notes);
      return;
    }

    const firstAvailable = db.products.find((p) => p.availableQty > 0) || db.products[0];
    if (firstAvailable) {
      setUseCatalogProduct(true);
      setProductId(firstAvailable.id);
      setProductName(firstAvailable.name);
      setCategory(firstAvailable.category);
      setQuantity(1);
      setUnitPrice(firstAvailable.salePrice);
      setUnitCostSnapshot(firstAvailable.acquisitionCost);
      setTotalAmount(firstAvailable.salePrice);
    } else {
      setUseCatalogProduct(false);
      setProductId('');
      setProductName('');
      setCategory('');
      setQuantity(1);
      setUnitPrice(0);
      setUnitCostSnapshot(0);
      setTotalAmount(0);
    }

    const today = getTodayISO();
    setCustomerName('');
    setSaleDate(today);
    setPaymentMethod('avista');
    setStatus('pago');
    setDownPayment(0);
    setInstallmentsCount(2);
    setFirstDueDate(addMonthsISO(today, 1));
    setInstallments([]);
    setNotes('');
  }, [open, editingSale, db.products]);

  const selectedCatalogProduct = useMemo(
    () => db.products.find((p) => p.id === productId),
    [db.products, productId]
  );

  const handleSelectProduct = (newId: string) => {
    setProductId(newId);
    const prod = db.products.find((p) => p.id === newId);
    if (prod) {
      setProductName(prod.name);
      setCategory(prod.category);
      setUnitPrice(prod.salePrice);
      setUnitCostSnapshot(prod.acquisitionCost);
      const nextTotal = Number((quantity * prod.salePrice).toFixed(2));
      setTotalAmount(nextTotal);
      if (paymentMethod === 'parcelado') {
        setInstallments(
          buildInstallments(
            editingSale?.id || '',
            nextTotal,
            downPayment,
            installmentsCount,
            firstDueDate,
            installments
          )
        );
      }
    }
  };

  const handleQuantityOrPriceChange = (nextQty: number, nextUnitPrice: number) => {
    const safeQty = Math.max(1, nextQty || 1);
    const safePrice = Math.max(0, nextUnitPrice || 0);
    setQuantity(safeQty);
    setUnitPrice(safePrice);
    const nextTotal = Number((safeQty * safePrice).toFixed(2));
    setTotalAmount(nextTotal);
    if (paymentMethod === 'parcelado') {
      setInstallments(
        buildInstallments(
          editingSale?.id || '',
          nextTotal,
          downPayment,
          installmentsCount,
          firstDueDate
        )
      );
    }
  };

  const handlePaymentMethodChange = (method: PaymentMethod) => {
    setPaymentMethod(method);
    if (method === 'parcelado') {
      setStatus(downPayment > 0 ? 'parcial' : 'pendente');
      setInstallments(
        buildInstallments(
          editingSale?.id || '',
          totalAmount,
          downPayment,
          installmentsCount,
          firstDueDate
        )
      );
    } else {
      setInstallments([]);
      if (status !== 'pendente' && status !== 'parcial') {
        setStatus('pago');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!productName.trim()) {
      setErrorMsg('Informe o nome do produto vendido.');
      return;
    }

    if (totalAmount <= 0) {
      setErrorMsg('O valor total da venda deve ser maior que zero.');
      return;
    }

    // If user created a non-parcelado sale with status pendente or parcial, generate 1 installment for the remaining balance so it appears in Recebimentos
    let finalInstallments = paymentMethod === 'parcelado' ? installments : [];
    const resolvedDownPayment =
      paymentMethod === 'parcelado'
        ? downPayment
        : status === 'pago'
          ? totalAmount
          : status === 'parcial'
            ? downPayment
            : 0;

    if (paymentMethod !== 'parcelado' && (status === 'pendente' || status === 'parcial')) {
      const rem = Math.max(0, Number((totalAmount - resolvedDownPayment).toFixed(2)));
      if (rem > 0) {
        finalInstallments = [
          {
            id: editingSale?.installments[0]?.id || generateId('inst'),
            saleId: editingSale?.id || '',
            number: 1,
            amount: rem,
            dueDate: firstDueDate || '',
            status: 'pendente',
            paidAmount: 0,
          },
        ];
      }
    }

    const payload = {
      productId: useCatalogProduct && productId ? productId : null,
      productName: productName.trim(),
      category: category.trim() || 'Ampolas',
      quantity,
      unitPrice,
      unitCostSnapshot,
      totalAmount,
      customerName,
      saleDate,
      paymentMethod,
      status,
      downPayment: resolvedDownPayment,
      installmentsCount: finalInstallments.length,
      installments: finalInstallments,
      notes,
    };

    const res = editingSale ? updateSale(editingSale.id, payload) : addSale(payload);
    if (!res.ok) {
      setErrorMsg(res.error || 'Não foi possível salvar a venda.');
      return;
    }
    onClose();
  };

  const estimatedGrossProfit = totalAmount - quantity * unitCostSnapshot;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingSale ? 'Editar Venda' : 'Registrar Nova Venda'}
      subtitle="Estoque, faturamento e contas a receber são atualizados automaticamente."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/35 text-sm text-red-200">
            {errorMsg}
          </div>
        )}

        {db.products.length > 0 && (
          <div className="flex items-center gap-2 p-1 rounded-xl bg-[#0C0815] border border-[#A78BFA]/15 w-fit">
            <button
              type="button"
              onClick={() => setUseCatalogProduct(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                useCatalogProduct
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#B8AED2] hover:text-white'
              }`}
            >
              Selecionar do Estoque
            </button>
            <button
              type="button"
              onClick={() => {
                setUseCatalogProduct(false);
                setProductId('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                !useCatalogProduct
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-[#B8AED2] hover:text-white'
              }`}
            >
              Item Avulso
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {useCatalogProduct && db.products.length > 0 ? (
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Produto do Estoque
              </label>
              <select
                value={productId}
                onChange={(e) => handleSelectProduct(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
              >
                <option value="">Selecione um produto...</option>
                {db.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.availableQty} disp. · {formatCurrency(p.salePrice)})
                  </option>
                ))}
              </select>
              {selectedCatalogProduct && (
                <p className="mt-1 text-xs text-[#A99DC9]">
                  Disponível:{' '}
                  <span
                    className={
                      selectedCatalogProduct.availableQty <= 0
                        ? 'text-red-400 font-semibold'
                        : 'text-[#F5D061] font-semibold'
                    }
                  >
                    {selectedCatalogProduct.availableQty} un.
                  </span>{' '}
                  · Custo unit.: {formatCurrency(selectedCatalogProduct.acquisitionCost)}
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Nome do Produto
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Ex: TG, Tizerc..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Categoria ou Tipo
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ex: Ampolas"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Quantidade Vendida
            </label>
            <input
              type="number"
              min={1}
              step={1}
              required
              value={quantity}
              onChange={(e) => handleQuantityOrPriceChange(Number(e.target.value), unitPrice)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Valor Unitário (R$)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={unitPrice}
              onChange={(e) => handleQuantityOrPriceChange(quantity, Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Valor Total (R$)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              required
              value={totalAmount}
              onChange={(e) => {
                const nextTotal = Math.max(0, Number(e.target.value));
                setTotalAmount(nextTotal);
                if (paymentMethod === 'parcelado') {
                  setInstallments(
                    buildInstallments(
                      editingSale?.id || '',
                      nextTotal,
                      downPayment,
                      installmentsCount,
                      firstDueDate
                    )
                  );
                }
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#D4AF37]/40 text-sm font-mono tabular-nums font-semibold text-[#F5D061] focus:outline-none focus:border-[#F5D061]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Nome do Cliente
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ex: Ryan, Lidy, Andrielle..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Data da Venda</label>
            <input
              type="date"
              required
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Forma de Pagamento
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => handlePaymentMethodChange(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="avista">À vista</option>
              <option value="pix">PIX</option>
              <option value="dinheiro">Dinheiro</option>
              <option value="cartao">Cartão</option>
              <option value="parcelado">Parcelado</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Status do Pagamento
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as SaleStatus)}
              disabled={paymentMethod === 'parcelado'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37] disabled:opacity-65"
            >
              <option value="pago">Pago</option>
              <option value="parcial">Parcialmente pago</option>
              <option value="pendente">Pendente</option>
            </select>
          </div>
        </div>

        {paymentMethod !== 'parcelado' && (status === 'parcial' || status === 'pendente') && (
          <div className="p-4 rounded-xl bg-[#18102A] border border-[#A78BFA]/20 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {status === 'parcial' && (
              <div>
                <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                  Valor da Entrada Recebida (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalAmount}
                  step="0.01"
                  value={downPayment}
                  onChange={(e) => setDownPayment(Math.max(0, Number(e.target.value)))}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
                Data Prevista para Recebimento
              </label>
              <input
                type="date"
                value={firstDueDate}
                onChange={(e) => setFirstDueDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>
        )}

        {paymentMethod === 'parcelado' && (
          <div className="p-4 rounded-xl bg-[#18102A] border border-[#D4AF37]/30 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#F5D061]">
                Configuração do Parcelamento
              </h3>
              <span className="text-xs font-mono tabular-nums text-[#C9BEE6]">
                Restante nas parcelas: {formatCurrency(Math.max(0, totalAmount - downPayment))}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#C9BEE6] mb-1">Valor da Entrada (R$)</label>
                <input
                  type="number"
                  min={0}
                  max={totalAmount}
                  step="0.01"
                  value={downPayment}
                  onChange={(e) => {
                    const val = Math.min(totalAmount, Math.max(0, Number(e.target.value)));
                    setDownPayment(val);
                    setInstallments(
                      buildInstallments(
                        editingSale?.id || '',
                        totalAmount,
                        val,
                        installmentsCount,
                        firstDueDate
                      )
                    );
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#C9BEE6] mb-1">Qtd. de Parcelas</label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  value={installmentsCount}
                  onChange={(e) => {
                    const cnt = Math.max(1, Math.min(36, Number(e.target.value) || 1));
                    setInstallmentsCount(cnt);
                    setInstallments(
                      buildInstallments(
                        editingSale?.id || '',
                        totalAmount,
                        downPayment,
                        cnt,
                        firstDueDate
                      )
                    );
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#C9BEE6] mb-1">
                  1º Vencimento (opcional)
                </label>
                <input
                  type="date"
                  value={firstDueDate}
                  onChange={(e) => {
                    setFirstDueDate(e.target.value);
                    setInstallments(
                      buildInstallments(
                        editingSale?.id || '',
                        totalAmount,
                        downPayment,
                        installmentsCount,
                        e.target.value
                      )
                    );
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {installments.length > 0 && (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {installments.map((inst, idx) => (
                  <div
                    key={inst.id}
                    className="grid grid-cols-12 gap-2 items-center text-xs bg-[#0F0A1B] p-2 rounded-lg border border-[#A78BFA]/12"
                  >
                    <span className="col-span-2 font-mono text-[#B8AED2] px-1">
                      {inst.number}/{installments.length}
                      {inst.status === 'pago' ? ' (Paga)' : ''}
                    </span>
                    <input
                      type="date"
                      value={inst.dueDate}
                      onChange={(e) => {
                        const copy = [...installments];
                        copy[idx] = { ...copy[idx], dueDate: e.target.value };
                        setInstallments(copy);
                      }}
                      className="col-span-5 px-2 py-1.5 rounded bg-[#18102A] border border-[#A78BFA]/15 font-mono text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={inst.amount}
                      onChange={(e) => {
                        const copy = [...installments];
                        copy[idx] = { ...copy[idx], amount: Math.max(0, Number(e.target.value)) };
                        setInstallments(copy);
                      }}
                      className="col-span-5 px-2 py-1.5 rounded bg-[#18102A] border border-[#A78BFA]/15 font-mono tabular-nums text-white text-right"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">Observações</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Detalhes sobre entrega, combinado com cliente ou desconto..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-[#A78BFA]/12">
          <div className="text-xs text-[#B8AED2] space-y-0.5">
            <div>
              Lucro bruto estimado:{' '}
              <span
                className={`font-mono tabular-nums font-semibold ${
                  estimatedGrossProfit >= 0 ? 'text-[#F5D061]' : 'text-red-400'
                }`}
              >
                {formatCurrency(estimatedGrossProfit)}
              </span>
            </div>
            {!useCatalogProduct && (
              <div className="flex items-center gap-2 pt-1">
                <span>Custo unitário p/ lucro:</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={unitCostSnapshot}
                  onChange={(e) => setUnitCostSnapshot(Math.max(0, Number(e.target.value)))}
                  className="w-24 px-2 py-1 rounded bg-[#0D0817] border border-[#A78BFA]/20 font-mono tabular-nums text-white text-xs"
                />
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-medium text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] border border-[#A78BFA]/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#8B5CF6] hover:to-[#7C3AED] text-white border border-[#D4AF37]/40 transition-all cursor-pointer whitespace-nowrap"
            >
              {editingSale ? 'Salvar Alterações' : 'Confirmar Venda'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
