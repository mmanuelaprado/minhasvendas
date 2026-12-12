import React, { useEffect, useState } from 'react';
import { useFinance } from '../../context/FinanceContext';
import type { ExpensePaymentMethod } from '../../types/finance';
import type { FlattenedInstallment } from '../../utils/financeCalculations';
import { formatCurrency, formatDate, getTodayISO } from '../../utils/formatters';
import { Modal } from '../ui/Modal';

interface RegisterPaymentModalProps {
  item: FlattenedInstallment | null;
  onClose: () => void;
}

export const RegisterPaymentModal: React.FC<RegisterPaymentModalProps> = ({ item, onClose }) => {
  const { registerInstallmentPayment } = useFinance();

  const [amount, setAmount] = useState<number>(0);
  const [paymentDate, setPaymentDate] = useState<string>(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('pix');
  const [notes, setNotes] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!item) return;
    setAmount(item.remainingAmount);
    setPaymentDate(getTodayISO());
    setPaymentMethod('pix');
    setNotes('');
    setErrorMsg('');
  }, [item]);

  if (!item) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const res = registerInstallmentPayment({
      saleId: item.saleId,
      installmentId: item.installment.id,
      amount,
      paymentDate,
      paymentMethod,
      notes,
    });

    if (!res.ok) {
      setErrorMsg(res.error || 'Erro ao registrar pagamento.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Registrar Pagamento"
      subtitle={`${item.customerName} · ${item.productName} (Parcela ${item.installment.number}/${item.installmentsCount})`}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/35 text-xs text-red-200">
            {errorMsg}
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-[#18102A] border border-[#A78BFA]/20 flex items-center justify-between text-xs">
          <div>
            <span className="text-[#A99DC9]">Vencimento: </span>
            <span className="font-mono text-white">{formatDate(item.installment.dueDate)}</span>
          </div>
          <div>
            <span className="text-[#A99DC9]">Saldo da parcela: </span>
            <span className="font-mono tabular-nums font-bold text-[#F5D061]">
              {formatCurrency(item.remainingAmount)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Valor Recebido (R$)
            </label>
            <input
              type="number"
              min={0.01}
              max={item.remainingAmount}
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#D4AF37]/40 text-sm font-mono tabular-nums font-semibold text-[#F5D061] focus:outline-none focus:border-[#F5D061]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Data do Recebimento
            </label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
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

        <div>
          <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
            Observações (opcional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Comprovante enviado no WhatsApp..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white placeholder-[#6F638E] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        {amount > 0 && amount < item.remainingAmount - 0.01 && (
          <div className="p-3 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-xs text-[#F5D061]">
            Pagamento parcial: restará{' '}
            <span className="font-mono font-bold">
              {formatCurrency(item.remainingAmount - amount)}
            </span>{' '}
            pendente nesta parcela.
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2 border-t border-[#A78BFA]/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm text-[#D8D0EC] bg-[#1C1430] hover:bg-[#2A1E47] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] cursor-pointer"
          >
            Confirmar Recebimento
          </button>
        </div>
      </form>
    </Modal>
  );
};
