import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppDatabase,
  AppSettings,
  DashboardMetrics,
  Expense,
  ExpensePaymentMethod,
  Installment,
  PaymentRecord,
  Product,
  Purchase,
  Sale,
  StockMovement,
} from '../types/finance';
import {
  buildRealInitialDatabase,
  migrateInitialCustomerNames,
} from '../data/initialRealData';
import {
  calculateDashboardMetrics,
  deriveSaleStatusFromPayments,
} from '../utils/financeCalculations';
import { generateId, getTodayISO } from '../utils/formatters';

const LOCAL_CACHE_KEY = 'aureon_finance_db_v2';

interface NewProductInput {
  name: string;
  category: string;
  purchasedQty: number;
  availableQty: number;
  acquisitionCost: number;
  salePrice: number;
  minStockAlert: number;
  purchaseDate: string;
}

interface NewSaleInput {
  productId: string | null;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  unitCostSnapshot: number;
  totalAmount: number;
  customerName: string;
  saleDate: string;
  paymentMethod: Sale['paymentMethod'];
  status: Sale['status'];
  downPayment: number;
  installmentsCount: number;
  installments: Installment[];
  notes: string;
}

interface RegisterPaymentInput {
  saleId: string;
  installmentId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: ExpensePaymentMethod | 'avista';
  notes: string;
}

interface NewPurchaseInput {
  productId: string | null;
  createProductIfMissing?: boolean;
  suggestedSalePrice?: number;
  minStockAlert?: number;
  productName: string;
  category: string;
  quantity: number;
  unitCost: number;
  additionalCosts: number;
  supplier: string;
  purchaseDate: string;
  notes: string;
}

interface NewExpenseInput {
  description: string;
  category: string;
  amount: number;
  date: string;
  paymentMethod: Expense['paymentMethod'];
  notes: string;
}

interface FinanceContextValue {
  db: AppDatabase;
  loading: boolean;
  metrics: DashboardMetrics;
  addProduct: (input: NewProductInput) => Product;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  adjustProductStock: (productId: string, newQty: number, notes: string) => void;
  addSale: (input: NewSaleInput) => { ok: boolean; error?: string; sale?: Sale };
  updateSale: (id: string, input: NewSaleInput) => { ok: boolean; error?: string };
  updateSaleCustomerName: (saleId: string, customerName: string) => void;
  cancelSale: (id: string) => void;
  deleteSale: (id: string, restoreStock: boolean) => void;
  registerInstallmentPayment: (input: RegisterPaymentInput) => { ok: boolean; error?: string };
  updateInstallmentDetails: (
    saleId: string,
    installmentId: string,
    updates: { amount?: number; dueDate?: string; notes?: string }
  ) => void;
  deletePaymentRecord: (paymentId: string) => void;
  addPurchase: (input: NewPurchaseInput) => Purchase;
  deletePurchase: (id: string, deductStock: boolean) => void;
  addExpense: (input: NewExpenseInput) => Expense;
  updateExpense: (id: string, updates: Partial<Expense>) => void;
  deleteExpense: (id: string) => void;
  updateSettings: (updates: Partial<AppSettings>) => void;
  resetToRealInitial: () => Promise<void>;
  importDatabase: (data: AppDatabase) => { ok: boolean; error?: string };
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadLocalFallback(): AppDatabase {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return buildRealInitialDatabase();
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    const fallback = buildRealInitialDatabase();
    const assembled: AppDatabase = {
      products: Array.isArray(parsed.products) ? parsed.products : fallback.products,
      sales: Array.isArray(parsed.sales) ? parsed.sales : fallback.sales,
      payments: Array.isArray(parsed.payments) ? parsed.payments : fallback.payments,
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : fallback.purchases,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : fallback.expenses,
      movements: Array.isArray(parsed.movements) ? parsed.movements : fallback.movements,
      settings: {
        ...fallback.settings,
        ...(parsed.settings || {}),
      },
    };
    return migrateInitialCustomerNames(assembled).db;
  } catch {
    return buildRealInitialDatabase();
  }
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(loadLocalFallback);
  const [loading, setLoading] = useState<boolean>(true);
  const hasHydratedFromServer = useRef(false);

  // Hydrate from persistent server database on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (res.ok) {
          const serverDb = (await res.json()) as AppDatabase;
          if (active && Array.isArray(serverDb.products) && Array.isArray(serverDb.sales)) {
            const { db: migratedDb } = migrateInitialCustomerNames(serverDb);
            hasHydratedFromServer.current = true;
            setDb(migratedDb);
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(migratedDb));
          }
        }
      } catch (err) {
        console.warn('Servidor indisponível no momento; usando cache local:', err);
      } finally {
        if (active) {
          hasHydratedFromServer.current = true;
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const persistDb = (nextDb: AppDatabase) => {
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(nextDb));
    } catch {
      // ignore localStorage quota errors
    }

    if (hasHydratedFromServer.current) {
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextDb),
        keepalive: true,
      }).catch((err) => {
        console.error('Erro ao sincronizar banco no servidor:', err);
      });
    }
  };

  const commit = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      persistDb(next);
      return next;
    });
  };

  const metrics = useMemo(() => calculateDashboardMetrics(db), [db]);

  const addProduct = (input: NewProductInput): Product => {
    const now = new Date().toISOString();
    const product: Product = {
      id: generateId('prod'),
      name: input.name.trim(),
      category: input.category.trim() || 'Ampolas',
      purchasedQty: Math.max(0, Number(input.purchasedQty) || 0),
      availableQty: Math.max(0, Number(input.availableQty) || 0),
      acquisitionCost: Math.max(0, Number(input.acquisitionCost) || 0),
      salePrice: Math.max(0, Number(input.salePrice) || 0),
      minStockAlert: Math.max(0, Number(input.minStockAlert) || db.settings.defaultMinStock),
      purchaseDate: input.purchaseDate || getTodayISO(),
      createdAt: now,
    };

    const initialMov: StockMovement | null =
      product.availableQty > 0
        ? {
            id: generateId('mov'),
            productId: product.id,
            productName: product.name,
            type: 'entrada_compra',
            quantityDelta: product.availableQty,
            previousQty: 0,
            newQty: product.availableQty,
            date: product.purchaseDate,
            notes: 'Cadastro inicial do produto',
            createdAt: now,
          }
        : null;

    commit((prev) => ({
      ...prev,
      products: [product, ...prev.products],
      movements: initialMov ? [initialMov, ...prev.movements] : prev.movements,
    }));

    return product;
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    commit((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, ...updates } : p)),
    }));
  };

  const deleteProduct = (id: string) => {
    commit((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
    }));
  };

  const adjustProductStock = (productId: string, newQty: number, notes: string) => {
    const safeNewQty = Math.max(0, Math.round(newQty));
    const now = new Date().toISOString();
    commit((prev) => {
      const target = prev.products.find((p) => p.id === productId);
      if (!target) return prev;
      const delta = safeNewQty - target.availableQty;
      if (delta === 0) return prev;

      const mov: StockMovement = {
        id: generateId('mov'),
        productId: target.id,
        productName: target.name,
        type: 'ajuste_manual',
        quantityDelta: delta,
        previousQty: target.availableQty,
        newQty: safeNewQty,
        date: getTodayISO(),
        notes: notes.trim() || 'Ajuste manual de inventário',
        createdAt: now,
      };

      return {
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId ? { ...p, availableQty: safeNewQty } : p
        ),
        movements: [mov, ...prev.movements],
      };
    });
  };

  const addSale = (input: NewSaleInput): { ok: boolean; error?: string; sale?: Sale } => {
    const qty = Math.max(1, Number(input.quantity) || 1);
    const linkedProduct = input.productId
      ? db.products.find((p) => p.id === input.productId)
      : undefined;

    if (linkedProduct && qty > linkedProduct.availableQty) {
      return {
        ok: false,
        error: `Estoque insuficiente para "${linkedProduct.name}". Disponível: ${linkedProduct.availableQty} un.`,
      };
    }

    const now = new Date().toISOString();
    const saleId = generateId('sale');

    const normalizedInstallments: Installment[] = input.installments.map((inst, idx) => ({
      ...inst,
      id: inst.id || generateId('inst'),
      saleId,
      number: idx + 1,
      paidAmount: inst.status === 'pago' ? inst.paidAmount || inst.amount : inst.paidAmount || 0,
    }));

    // Build initial payment records cleanly (never double-counting)
    const initialPayments: PaymentRecord[] = [];
    const mappedMethod: PaymentRecord['paymentMethod'] =
      input.paymentMethod === 'parcelado' ? 'pix' : input.paymentMethod;

    if (input.paymentMethod !== 'parcelado') {
      if (input.status === 'pago' && input.totalAmount > 0) {
        initialPayments.push({
          id: generateId('pay'),
          saleId,
          installmentId: null,
          customerName: input.customerName.trim() || 'Cliente não informado',
          productName: input.productName.trim(),
          amount: input.totalAmount,
          paymentDate: input.saleDate || getTodayISO(),
          paymentMethod: mappedMethod,
          notes: 'Recebimento integral da venda',
          createdAt: now,
        });
      } else if (input.status === 'parcial' && input.downPayment > 0) {
        initialPayments.push({
          id: generateId('pay'),
          saleId,
          installmentId: null,
          customerName: input.customerName.trim() || 'Cliente não informado',
          productName: input.productName.trim(),
          amount: input.downPayment,
          paymentDate: input.saleDate || getTodayISO(),
          paymentMethod: mappedMethod,
          notes: 'Entrada / pagamento parcial inicial',
          createdAt: now,
        });
      }
    } else {
      if (input.downPayment > 0) {
        initialPayments.push({
          id: generateId('pay'),
          saleId,
          installmentId: null,
          customerName: input.customerName.trim() || 'Cliente não informado',
          productName: input.productName.trim(),
          amount: input.downPayment,
          paymentDate: input.saleDate || getTodayISO(),
          paymentMethod: 'pix',
          notes: 'Entrada recebida na venda parcelada',
          createdAt: now,
        });
      }
      for (const inst of normalizedInstallments) {
        if (inst.paidAmount > 0) {
          initialPayments.push({
            id: generateId('pay'),
            saleId,
            installmentId: inst.id,
            customerName: input.customerName.trim() || 'Cliente não informado',
            productName: input.productName.trim(),
            amount: inst.paidAmount,
            paymentDate: inst.paidDate || input.saleDate || getTodayISO(),
            paymentMethod: 'pix',
            notes: `Parcela ${inst.number}/${normalizedInstallments.length}`,
            createdAt: now,
          });
        }
      }
    }

    const totalPaid = initialPayments.reduce((acc, p) => acc + p.amount, 0);
    const derivedStatus = deriveSaleStatusFromPayments(input.totalAmount, totalPaid, input.status);

    const newSale: Sale = {
      id: saleId,
      productId: input.productId,
      productName: input.productName.trim(),
      category: input.category.trim() || 'Ampolas',
      quantity: qty,
      unitPrice: Math.max(0, Number(input.unitPrice) || 0),
      unitCostSnapshot:
        linkedProduct?.acquisitionCost ?? Math.max(0, Number(input.unitCostSnapshot) || 0),
      totalAmount: Math.max(0, Number(input.totalAmount) || 0),
      customerName: input.customerName.trim(),
      saleDate: input.saleDate || getTodayISO(),
      paymentMethod: input.paymentMethod,
      status: derivedStatus,
      downPayment: Math.max(0, Number(input.downPayment) || 0),
      installmentsCount: normalizedInstallments.length,
      installments: normalizedInstallments,
      notes: input.notes.trim(),
      createdAt: now,
    };

    commit((prev) => {
      let nextProducts = prev.products;
      let nextMovements = prev.movements;

      if (linkedProduct) {
        const prevQty = linkedProduct.availableQty;
        const newQty = Math.max(0, prevQty - qty);
        nextProducts = prev.products.map((p) =>
          p.id === linkedProduct.id ? { ...p, availableQty: newQty } : p
        );
        const mov: StockMovement = {
          id: generateId('mov'),
          productId: linkedProduct.id,
          productName: linkedProduct.name,
          type: 'saida_venda',
          quantityDelta: -qty,
          previousQty: prevQty,
          newQty,
          date: newSale.saleDate,
          referenceId: saleId,
          notes: newSale.customerName
            ? `Venda para ${newSale.customerName}`
            : 'Saída por venda confirmada',
          createdAt: now,
        };
        nextMovements = [mov, ...prev.movements];
      }

      return {
        ...prev,
        products: nextProducts,
        sales: [newSale, ...prev.sales],
        payments: [...initialPayments, ...prev.payments],
        movements: nextMovements,
      };
    });

    return { ok: true, sale: newSale };
  };

  const updateSale = (id: string, input: NewSaleInput): { ok: boolean; error?: string } => {
    const existing = db.sales.find((s) => s.id === id);
    if (!existing) return { ok: false, error: 'Venda não encontrada.' };

    const newQty = Math.max(1, Number(input.quantity) || 1);
    const sameProduct = existing.productId === input.productId;

    if (existing.status !== 'cancelado' && input.productId) {
      const targetProd = db.products.find((p) => p.id === input.productId);
      if (targetProd) {
        const availableWithReversal = sameProduct
          ? targetProd.availableQty + existing.quantity
          : targetProd.availableQty;
        if (newQty > availableWithReversal) {
          return {
            ok: false,
            error: `Estoque insuficiente para "${targetProd.name}". Disponível: ${availableWithReversal} un.`,
          };
        }
      }
    }

    const now = new Date().toISOString();

    commit((prev) => {
      let nextProducts = [...prev.products];
      const nextMovements = [...prev.movements];

      if (existing.status !== 'cancelado') {
        if (existing.productId) {
          nextProducts = nextProducts.map((p) =>
            p.id === existing.productId
              ? { ...p, availableQty: p.availableQty + existing.quantity }
              : p
          );
        }
        if (input.productId) {
          nextProducts = nextProducts.map((p) =>
            p.id === input.productId
              ? { ...p, availableQty: Math.max(0, p.availableQty - newQty) }
              : p
          );
        }

        if (!sameProduct || existing.quantity !== newQty) {
          const targetProd = nextProducts.find(
            (p) => p.id === (input.productId || existing.productId)
          );
          if (targetProd) {
            nextMovements.unshift({
              id: generateId('mov'),
              productId: targetProd.id,
              productName: targetProd.name,
              type: 'ajuste_manual',
              quantityDelta: sameProduct ? existing.quantity - newQty : -newQty,
              previousQty:
                targetProd.availableQty + (sameProduct ? newQty - existing.quantity : newQty),
              newQty: targetProd.availableQty,
              date: input.saleDate || getTodayISO(),
              referenceId: existing.id,
              notes: 'Atualização de quantidade em venda editada',
              createdAt: now,
            });
          }
        }
      }

      const linkedProd = nextProducts.find((p) => p.id === input.productId);

      // Keep existing payment records tied to installments if installments were preserved,
      // and sync non-installment payments (downPayment / full cash payment) cleanly
      const existingSalePayments = prev.payments.filter((p) => p.saleId === id);
      const otherPayments = prev.payments.filter((p) => p.saleId !== id);

      const normalizedInstallments: Installment[] = input.installments.map((inst, idx) => ({
        ...inst,
        id: inst.id || generateId('inst'),
        saleId: id,
        number: idx + 1,
        paidAmount: inst.paidAmount || 0,
      }));

      let nextSalePayments: PaymentRecord[] = [];
      const mappedMethod: PaymentRecord['paymentMethod'] =
        input.paymentMethod === 'parcelado' ? 'pix' : input.paymentMethod;

      if (input.paymentMethod !== 'parcelado' && normalizedInstallments.length === 0) {
        if (input.status === 'pago' && input.totalAmount > 0) {
          nextSalePayments = [
            {
              id: existingSalePayments[0]?.id || generateId('pay'),
              saleId: id,
              installmentId: null,
              customerName: input.customerName.trim() || 'Cliente não informado',
              productName: input.productName.trim(),
              amount: input.totalAmount,
              paymentDate: existingSalePayments[0]?.paymentDate || input.saleDate,
              paymentMethod: mappedMethod,
              notes: 'Pagamento integral atualizado na edição da venda',
              createdAt: now,
            },
          ];
        } else if (input.status === 'parcial' && input.downPayment > 0) {
          nextSalePayments = [
            {
              id: existingSalePayments[0]?.id || generateId('pay'),
              saleId: id,
              installmentId: null,
              customerName: input.customerName.trim() || 'Cliente não informado',
              productName: input.productName.trim(),
              amount: input.downPayment,
              paymentDate: existingSalePayments[0]?.paymentDate || input.saleDate,
              paymentMethod: mappedMethod,
              notes: 'Entrada / pagamento parcial atualizado',
              createdAt: now,
            },
          ];
        }
      } else {
        // Preserve installment payments that match preserved installment IDs
        const preservedInstIds = new Set(normalizedInstallments.map((i) => i.id));
        const keptInstPayments = existingSalePayments
          .filter((p) => p.installmentId && preservedInstIds.has(p.installmentId))
          .map((p) => ({
            ...p,
            customerName: input.customerName.trim() || 'Cliente não informado',
            productName: input.productName.trim(),
          }));

        nextSalePayments = [...keptInstPayments];

        if (input.downPayment > 0) {
          const prevDown = existingSalePayments.find((p) => p.installmentId === null);
          nextSalePayments.unshift({
            id: prevDown?.id || generateId('pay'),
            saleId: id,
            installmentId: null,
            customerName: input.customerName.trim() || 'Cliente não informado',
            productName: input.productName.trim(),
            amount: input.downPayment,
            paymentDate: prevDown?.paymentDate || input.saleDate,
            paymentMethod: prevDown?.paymentMethod || 'pix',
            notes: 'Entrada recebida',
            createdAt: prevDown?.createdAt || now,
          });
        }
      }

      const paidSum = nextSalePayments.reduce((acc, p) => acc + p.amount, 0);
      const derivedStatus =
        existing.status === 'cancelado'
          ? 'cancelado'
          : deriveSaleStatusFromPayments(input.totalAmount, paidSum, input.status);

      const updatedSale: Sale = {
        ...existing,
        productId: input.productId,
        productName: input.productName.trim(),
        category: input.category.trim() || 'Ampolas',
        quantity: newQty,
        unitPrice: Math.max(0, Number(input.unitPrice) || 0),
        unitCostSnapshot:
          linkedProd?.acquisitionCost ??
          Math.max(0, Number(input.unitCostSnapshot) || existing.unitCostSnapshot),
        totalAmount: Math.max(0, Number(input.totalAmount) || 0),
        customerName: input.customerName.trim(),
        saleDate: input.saleDate,
        paymentMethod: input.paymentMethod,
        status: derivedStatus,
        downPayment: Math.max(0, Number(input.downPayment) || 0),
        installmentsCount: normalizedInstallments.length,
        installments: normalizedInstallments,
        notes: input.notes.trim(),
      };

      return {
        ...prev,
        products: nextProducts,
        sales: prev.sales.map((s) => (s.id === id ? updatedSale : s)),
        payments: [...nextSalePayments, ...otherPayments],
        movements: nextMovements,
      };
    });

    return { ok: true };
  };

  const updateSaleCustomerName = (saleId: string, customerName: string) => {
    const trimmed = customerName.trim();
    commit((prev) => ({
      ...prev,
      sales: prev.sales.map((s) =>
        s.id === saleId ? { ...s, customerName: trimmed } : s
      ),
      payments: prev.payments.map((p) =>
        p.saleId === saleId
          ? { ...p, customerName: trimmed || 'Cliente não informado' }
          : p
      ),
    }));
  };

  const cancelSale = (id: string) => {
    const now = new Date().toISOString();
    commit((prev) => {
      const target = prev.sales.find((s) => s.id === id);
      if (!target || target.status === 'cancelado') return prev;

      let nextProducts = prev.products;
      let nextMovements = prev.movements;

      if (target.productId) {
        const prod = prev.products.find((p) => p.id === target.productId);
        if (prod) {
          const prevQty = prod.availableQty;
          const newQty = prevQty + target.quantity;
          nextProducts = prev.products.map((p) =>
            p.id === prod.id ? { ...p, availableQty: newQty } : p
          );
          nextMovements = [
            {
              id: generateId('mov'),
              productId: prod.id,
              productName: prod.name,
              type: 'estorno_cancelamento',
              quantityDelta: target.quantity,
              previousQty: prevQty,
              newQty,
              date: getTodayISO(),
              referenceId: target.id,
              notes: `Estorno por cancelamento de venda${target.customerName ? ` (${target.customerName})` : ''}`,
              createdAt: now,
            },
            ...prev.movements,
          ];
        }
      }

      return {
        ...prev,
        products: nextProducts,
        movements: nextMovements,
        payments: prev.payments.filter((p) => p.saleId !== id),
        sales: prev.sales.map((s) =>
          s.id === id ? { ...s, status: 'cancelado', canceledAt: now } : s
        ),
      };
    });
  };

  const deleteSale = (id: string, restoreStock: boolean) => {
    const now = new Date().toISOString();
    commit((prev) => {
      const target = prev.sales.find((s) => s.id === id);
      if (!target) return prev;

      let nextProducts = prev.products;
      let nextMovements = prev.movements;

      if (restoreStock && target.status !== 'cancelado' && target.productId) {
        const prod = prev.products.find((p) => p.id === target.productId);
        if (prod) {
          const prevQty = prod.availableQty;
          const newQty = prevQty + target.quantity;
          nextProducts = prev.products.map((p) =>
            p.id === prod.id ? { ...p, availableQty: newQty } : p
          );
          nextMovements = [
            {
              id: generateId('mov'),
              productId: prod.id,
              productName: prod.name,
              type: 'estorno_cancelamento',
              quantityDelta: target.quantity,
              previousQty: prevQty,
              newQty,
              date: getTodayISO(),
              referenceId: target.id,
              notes: 'Estorno por exclusão de venda',
              createdAt: now,
            },
            ...prev.movements,
          ];
        }
      }

      return {
        ...prev,
        products: nextProducts,
        movements: nextMovements,
        payments: prev.payments.filter((p) => p.saleId !== id),
        sales: prev.sales.filter((s) => s.id !== id),
      };
    });
  };

  const registerInstallmentPayment = (
    input: RegisterPaymentInput
  ): { ok: boolean; error?: string } => {
    const sale = db.sales.find((s) => s.id === input.saleId);
    if (!sale) return { ok: false, error: 'Venda não encontrada.' };
    const inst = sale.installments.find((i) => i.id === input.installmentId);
    if (!inst) return { ok: false, error: 'Parcela não encontrada.' };

    const remaining = Math.max(0, Number((inst.amount - (inst.paidAmount || 0)).toFixed(2)));
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'Informe um valor recebido maior que zero.' };
    }
    if (amount > remaining + 0.01) {
      return {
        ok: false,
        error: `O valor informado (${amount.toFixed(2)}) excede o saldo restante desta parcela (${remaining.toFixed(2)}).`,
      };
    }

    const now = new Date().toISOString();
    const paymentRecord: PaymentRecord = {
      id: generateId('pay'),
      saleId: sale.id,
      installmentId: inst.id,
      customerName: sale.customerName || 'Cliente não informado',
      productName: sale.productName,
      amount,
      paymentDate: input.paymentDate || getTodayISO(),
      paymentMethod: input.paymentMethod,
      notes:
        input.notes.trim() ||
        `Baixa da parcela ${inst.number}/${sale.installments.length}`,
      createdAt: now,
    };

    commit((prev) => {
      const nextPayments = [paymentRecord, ...prev.payments];
      const nextSales = prev.sales.map((s) => {
        if (s.id !== sale.id) return s;

        const nextInsts = s.installments.map((item) => {
          if (item.id !== inst.id) return item;
          const nextPaid = Number(((item.paidAmount || 0) + amount).toFixed(2));
          const isFull = nextPaid >= item.amount - 0.01;
          return {
            ...item,
            paidAmount: Math.min(item.amount, nextPaid),
            status: isFull ? ('pago' as const) : ('parcial' as const),
            paidDate: input.paymentDate || getTodayISO(),
          };
        });

        const totalPaidForSale = nextPayments
          .filter((p) => p.saleId === s.id)
          .reduce((acc, p) => acc + p.amount, 0);

        return {
          ...s,
          installments: nextInsts,
          status: deriveSaleStatusFromPayments(s.totalAmount, totalPaidForSale, s.status),
        };
      });

      return {
        ...prev,
        payments: nextPayments,
        sales: nextSales,
      };
    });

    return { ok: true };
  };

  const updateInstallmentDetails = (
    saleId: string,
    installmentId: string,
    updates: { amount?: number; dueDate?: string; notes?: string }
  ) => {
    commit((prev) => ({
      ...prev,
      sales: prev.sales.map((s) => {
        if (s.id !== saleId) return s;

        const nextInsts = s.installments.map((inst) => {
          if (inst.id !== installmentId) return inst;
          const nextAmount =
            updates.amount !== undefined ? Math.max(0, updates.amount) : inst.amount;
          const nextPaid = Math.min(nextAmount, inst.paidAmount || 0);
          const nextStatus: Installment['status'] =
            nextPaid >= nextAmount - 0.01 && nextAmount > 0
              ? 'pago'
              : nextPaid > 0
                ? 'parcial'
                : 'pendente';

          return {
            ...inst,
            amount: nextAmount,
            dueDate: updates.dueDate !== undefined ? updates.dueDate : inst.dueDate,
            notes: updates.notes !== undefined ? updates.notes : inst.notes,
            paidAmount: nextPaid,
            status: nextStatus,
          };
        });

        const nextTotal =
          updates.amount !== undefined
            ? Number(
                (
                  (s.downPayment || 0) + nextInsts.reduce((acc, item) => acc + item.amount, 0)
                ).toFixed(2)
              )
            : s.totalAmount;

        const paidForSale = prev.payments
          .filter((p) => p.saleId === s.id)
          .reduce((acc, p) => acc + p.amount, 0);

        return {
          ...s,
          totalAmount: nextTotal,
          installments: nextInsts,
          status: deriveSaleStatusFromPayments(nextTotal, paidForSale, s.status),
        };
      }),
    }));
  };

  const deletePaymentRecord = (paymentId: string) => {
    commit((prev) => {
      const target = prev.payments.find((p) => p.id === paymentId);
      if (!target) return prev;

      const nextPayments = prev.payments.filter((p) => p.id !== paymentId);
      const nextSales = prev.sales.map((s) => {
        if (s.id !== target.saleId) return s;

        const nextInsts = s.installments.map((inst) => {
          if (!target.installmentId || inst.id !== target.installmentId) return inst;
          const paidRemaining = nextPayments
            .filter((p) => p.saleId === s.id && p.installmentId === inst.id)
            .reduce((acc, p) => acc + p.amount, 0);
          return {
            ...inst,
            paidAmount: Number(paidRemaining.toFixed(2)),
            status:
              paidRemaining >= inst.amount - 0.01
                ? ('pago' as const)
                : paidRemaining > 0
                  ? ('parcial' as const)
                  : ('pendente' as const),
            paidDate: paidRemaining > 0 ? inst.paidDate : undefined,
          };
        });

        const nextDownPayment =
          target.installmentId === null
            ? Math.max(0, Number((s.downPayment - target.amount).toFixed(2)))
            : s.downPayment;

        const totalPaidForSale = nextPayments
          .filter((p) => p.saleId === s.id)
          .reduce((acc, p) => acc + p.amount, 0);

        return {
          ...s,
          downPayment: nextDownPayment,
          installments: nextInsts,
          status: deriveSaleStatusFromPayments(s.totalAmount, totalPaidForSale, s.status),
        };
      });

      return {
        ...prev,
        payments: nextPayments,
        sales: nextSales,
      };
    });
  };

  const addPurchase = (input: NewPurchaseInput): Purchase => {
    const now = new Date().toISOString();
    const qty = Math.max(1, Number(input.quantity) || 1);
    const unitCost = Math.max(0, Number(input.unitCost) || 0);
    const additionalCosts = Math.max(0, Number(input.additionalCosts) || 0);
    const totalInvested = qty * unitCost + additionalCosts;

    let resolvedProductId = input.productId;
    let createdProd: Product | null = null;

    if (!resolvedProductId && input.createProductIfMissing) {
      resolvedProductId = generateId('prod');
      createdProd = {
        id: resolvedProductId,
        name: input.productName.trim(),
        category: input.category.trim() || 'Ampolas',
        purchasedQty: qty,
        availableQty: qty,
        acquisitionCost: unitCost,
        salePrice: Math.max(unitCost, Number(input.suggestedSalePrice) || unitCost * 1.5),
        minStockAlert: Math.max(0, Number(input.minStockAlert) || db.settings.defaultMinStock),
        purchaseDate: input.purchaseDate || getTodayISO(),
        createdAt: now,
      };
    }

    const purchase: Purchase = {
      id: generateId('pur'),
      productId: resolvedProductId,
      productName: input.productName.trim(),
      category: input.category.trim() || 'Ampolas',
      quantity: qty,
      unitCost,
      additionalCosts,
      totalInvested,
      supplier: input.supplier.trim() || 'Fornecedor não informado',
      purchaseDate: input.purchaseDate || getTodayISO(),
      notes: input.notes.trim(),
      isInitialLot: false,
      createdAt: now,
    };

    commit((prev) => {
      let nextProducts = [...prev.products];
      const nextMovements = [...prev.movements];

      if (createdProd) {
        nextProducts = [createdProd, ...nextProducts];
        nextMovements.unshift({
          id: generateId('mov'),
          productId: createdProd.id,
          productName: createdProd.name,
          type: 'entrada_compra',
          quantityDelta: qty,
          previousQty: 0,
          newQty: qty,
          date: purchase.purchaseDate,
          referenceId: purchase.id,
          notes: `Compra · ${purchase.supplier}`,
          createdAt: now,
        });
      } else if (resolvedProductId) {
        const existingProd = nextProducts.find((p) => p.id === resolvedProductId);
        if (existingProd) {
          const prevQty = existingProd.availableQty;
          const newQty = prevQty + qty;
          nextProducts = nextProducts.map((p) =>
            p.id === resolvedProductId
              ? {
                  ...p,
                  purchasedQty: p.purchasedQty + qty,
                  availableQty: newQty,
                  acquisitionCost: unitCost > 0 ? unitCost : p.acquisitionCost,
                  purchaseDate: purchase.purchaseDate,
                }
              : p
          );
          nextMovements.unshift({
            id: generateId('mov'),
            productId: existingProd.id,
            productName: existingProd.name,
            type: 'entrada_compra',
            quantityDelta: qty,
            previousQty: prevQty,
            newQty,
            date: purchase.purchaseDate,
            referenceId: purchase.id,
            notes: `Reposição · ${purchase.supplier}`,
            createdAt: now,
          });
        }
      }

      return {
        ...prev,
        products: nextProducts,
        purchases: [purchase, ...prev.purchases],
        movements: nextMovements,
      };
    });

    return purchase;
  };

  const deletePurchase = (id: string, deductStock: boolean) => {
    const now = new Date().toISOString();
    commit((prev) => {
      const target = prev.purchases.find((p) => p.id === id);
      if (!target) return prev;

      let nextProducts = prev.products;
      let nextMovements = prev.movements;

      if (deductStock && target.productId) {
        const prod = prev.products.find((p) => p.id === target.productId);
        if (prod) {
          const prevQty = prod.availableQty;
          const newQty = Math.max(0, prevQty - target.quantity);
          nextProducts = prev.products.map((p) =>
            p.id === prod.id
              ? {
                  ...p,
                  purchasedQty: Math.max(0, p.purchasedQty - target.quantity),
                  availableQty: newQty,
                }
              : p
          );
          nextMovements = [
            {
              id: generateId('mov'),
              productId: prod.id,
              productName: prod.name,
              type: 'ajuste_manual',
              quantityDelta: -(prevQty - newQty),
              previousQty: prevQty,
              newQty,
              date: getTodayISO(),
              referenceId: target.id,
              notes: 'Estorno por exclusão de compra',
              createdAt: now,
            },
            ...prev.movements,
          ];
        }
      }

      return {
        ...prev,
        products: nextProducts,
        movements: nextMovements,
        purchases: prev.purchases.filter((p) => p.id !== id),
      };
    });
  };

  const addExpense = (input: NewExpenseInput): Expense => {
    const expense: Expense = {
      id: generateId('exp'),
      description: input.description.trim(),
      category: input.category.trim() || 'Operacional',
      amount: Math.max(0, Number(input.amount) || 0),
      date: input.date || getTodayISO(),
      paymentMethod: input.paymentMethod,
      notes: input.notes.trim(),
      createdAt: new Date().toISOString(),
    };
    commit((prev) => ({
      ...prev,
      expenses: [expense, ...prev.expenses],
    }));
    return expense;
  };

  const updateExpense = (id: string, updates: Partial<Expense>) => {
    commit((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...updates } : e)),
    }));
  };

  const deleteExpense = (id: string) => {
    commit((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const updateSettings = (updates: Partial<AppSettings>) => {
    commit((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...updates },
    }));
  };

  const resetToRealInitial = async () => {
    try {
      const res = await fetch('/api/reset-initial', { method: 'POST' });
      if (res.ok) {
        const fresh = (await res.json()) as AppDatabase;
        setDb(fresh);
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(fresh));
        return;
      }
    } catch {
      // fallback
    }
    const fresh = buildRealInitialDatabase();
    setDb(fresh);
    persistDb(fresh);
  };

  const importDatabase = (data: AppDatabase): { ok: boolean; error?: string } => {
    if (!data || !Array.isArray(data.products) || !Array.isArray(data.sales)) {
      return { ok: false, error: 'Arquivo de backup inválido ou corrompido.' };
    }
    const next: AppDatabase = {
      products: data.products,
      sales: data.sales,
      payments: Array.isArray(data.payments) ? data.payments : [],
      purchases: Array.isArray(data.purchases) ? data.purchases : [],
      expenses: Array.isArray(data.expenses) ? data.expenses : [],
      movements: Array.isArray(data.movements) ? data.movements : [],
      settings: {
        ...buildRealInitialDatabase().settings,
        ...(data.settings || {}),
      },
    };
    commit(() => next);
    return { ok: true };
  };

  return (
    <FinanceContext.Provider
      value={{
        db,
        loading,
        metrics,
        addProduct,
        updateProduct,
        deleteProduct,
        adjustProductStock,
        addSale,
        updateSale,
        updateSaleCustomerName,
        cancelSale,
        deleteSale,
        registerInstallmentPayment,
        updateInstallmentDetails,
        deletePaymentRecord,
        addPurchase,
        deletePurchase,
        addExpense,
        updateExpense,
        deleteExpense,
        updateSettings,
        resetToRealInitial,
        importDatabase,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance deve ser usado dentro de FinanceProvider');
  }
  return ctx;
}
