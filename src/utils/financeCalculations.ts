import type {
  AppDatabase,
  DashboardMetrics,
  Installment,
  PaymentRecord,
  Product,
  Sale,
  SaleStatus,
} from '../types/finance';
import { getTodayISO } from './formatters';

export function getSaleReceivedAmount(sale: Sale, payments?: PaymentRecord[]): number {
  if (sale.status === 'cancelado') return 0;

  if (payments) {
    const salePayments = payments.filter((p) => p.saleId === sale.id);
    if (salePayments.length > 0 || sale.installments.length > 0 || sale.status === 'pendente') {
      const sum = salePayments.reduce((acc, p) => acc + p.amount, 0);
      return Math.min(sale.totalAmount, Number(sum.toFixed(2)));
    }
  }

  if (sale.installments.length > 0) {
    const paidInstallments = sale.installments.reduce(
      (acc, inst) => acc + (inst.paidAmount || 0),
      0
    );
    return Math.min(sale.totalAmount, Number(((sale.downPayment || 0) + paidInstallments).toFixed(2)));
  }

  if (sale.status === 'pago') return sale.totalAmount;
  if (sale.status === 'parcial') return Math.min(sale.totalAmount, sale.downPayment || 0);
  return 0;
}

export function getSalePendingAmount(sale: Sale, payments?: PaymentRecord[]): number {
  if (sale.status === 'cancelado') return 0;
  return Math.max(0, Number((sale.totalAmount - getSaleReceivedAmount(sale, payments)).toFixed(2)));
}

export function deriveSaleStatusFromPayments(
  saleTotal: number,
  receivedTotal: number,
  currentStatus: SaleStatus
): SaleStatus {
  if (currentStatus === 'cancelado') return 'cancelado';
  if (receivedTotal >= saleTotal - 0.01 && saleTotal > 0) return 'pago';
  if (receivedTotal > 0.009) return 'parcial';
  return 'pendente';
}

export function calculateProductMarginPercent(cost: number, price: number): number {
  if (price <= 0) return 0;
  return ((price - cost) / price) * 100;
}

export function calculateProductMarkupPercent(cost: number, price: number): number {
  if (cost <= 0) return price > 0 ? 100 : 0;
  return ((price - cost) / cost) * 100;
}

export function getSoldUnitsForProduct(productId: string, sales: Sale[]): number {
  return sales.reduce((acc, s) => {
    if (s.status !== 'cancelado' && s.productId === productId) {
      return acc + s.quantity;
    }
    return acc;
  }, 0);
}

export function getInstallmentRemainingAmount(inst: Installment): number {
  if (inst.status === 'pago') return 0;
  return Math.max(0, Number((inst.amount - (inst.paidAmount || 0)).toFixed(2)));
}

export function calculateDashboardMetrics(db: AppDatabase): DashboardMetrics {
  const today = getTodayISO();
  const activeSales = db.sales.filter((s) => s.status !== 'cancelado');

  const totalRevenue = activeSales.reduce((acc, s) => acc + s.totalAmount, 0);
  const totalReceived = activeSales.reduce(
    (acc, s) => acc + getSaleReceivedAmount(s, db.payments),
    0
  );
  const totalPending = Math.max(0, Number((totalRevenue - totalReceived).toFixed(2)));

  const initialInvestment = db.settings.initialInvestment || 0;
  const totalPurchasesInvested = db.purchases.reduce((acc, p) => acc + p.totalInvested, 0);
  const totalAdditionalPurchaseCosts = db.purchases.reduce((acc, p) => acc + p.additionalCosts, 0);

  // Use current product cost when linked so editing a product's cost recalculates profit accurately
  const productCostMap = new Map(db.products.map((p) => [p.id, p.acquisitionCost]));
  const totalCogs = activeSales.reduce((acc, s) => {
    const unitCost =
      s.productId && productCostMap.has(s.productId)
        ? productCostMap.get(s.productId)!
        : s.unitCostSnapshot;
    return acc + s.quantity * unitCost;
  }, 0);

  const grossProfit = totalRevenue - totalCogs;
  const totalExpenses = db.expenses.reduce((acc, e) => acc + e.amount, 0);
  const netProfit = grossProfit - totalExpenses - totalAdditionalPurchaseCosts;

  const inventoryCostValue = db.products.reduce(
    (acc, p) => acc + p.availableQty * p.acquisitionCost,
    0
  );
  const inventorySaleValue = db.products.reduce(
    (acc, p) => acc + p.availableQty * p.salePrice,
    0
  );

  const totalSoldUnits = activeSales.reduce((acc, s) => acc + s.quantity, 0);
  const totalAvailableUnits = db.products.reduce((acc, p) => acc + p.availableQty, 0);

  const outOfStockProducts: Product[] = [];
  const lowStockProducts: Product[] = [];

  for (const prod of db.products) {
    const threshold = prod.minStockAlert > 0 ? prod.minStockAlert : db.settings.defaultMinStock;
    if (prod.availableQty <= 0) {
      outOfStockProducts.push(prod);
    } else if (prod.availableQty <= threshold) {
      lowStockProducts.push(prod);
    }
  }

  let overdueInstallmentsCount = 0;
  let overdueInstallmentsTotal = 0;
  let upcomingInstallmentsTotal = 0;

  for (const sale of activeSales) {
    for (const inst of sale.installments) {
      if (inst.status !== 'pago') {
        const rem = getInstallmentRemainingAmount(inst);
        if (inst.dueDate && inst.dueDate < today) {
          overdueInstallmentsCount += 1;
          overdueInstallmentsTotal += rem;
        } else {
          upcomingInstallmentsTotal += rem;
        }
      }
    }
  }

  return {
    totalRevenue,
    totalReceived,
    totalPending,
    initialInvestment,
    totalPurchasesInvested,
    totalAdditionalPurchaseCosts,
    totalCogs,
    grossProfit,
    totalExpenses,
    netProfit,
    inventoryCostValue,
    inventorySaleValue,
    totalSoldUnits,
    totalAvailableUnits,
    lowStockProducts,
    outOfStockProducts,
    overdueInstallmentsCount,
    overdueInstallmentsTotal,
    upcomingInstallmentsTotal,
  };
}

export interface FlattenedInstallment {
  saleId: string;
  saleDate: string;
  customerName: string;
  productName: string;
  totalSaleAmount: number;
  installmentsCount: number;
  installment: Installment;
  remainingAmount: number;
  isOverdue: boolean;
}

export function getAllInstallments(sales: Sale[]): FlattenedInstallment[] {
  const today = getTodayISO();
  const list: FlattenedInstallment[] = [];

  for (const sale of sales) {
    if (sale.status === 'cancelado') continue;
    for (const inst of sale.installments) {
      const remainingAmount = getInstallmentRemainingAmount(inst);
      list.push({
        saleId: sale.id,
        saleDate: sale.saleDate,
        customerName: sale.customerName || 'Cliente não informado',
        productName: sale.productName,
        totalSaleAmount: sale.totalAmount,
        installmentsCount: sale.installments.length,
        installment: inst,
        remainingAmount,
        isOverdue: inst.status !== 'pago' && Boolean(inst.dueDate) && inst.dueDate < today,
      });
    }
  }

  // Sort: defined due dates chronologically first, undefined dates after pending, paid at end or chronological
  return list.sort((a, b) => {
    const da = a.installment.dueDate || '9999-12-31';
    const db = b.installment.dueDate || '9999-12-31';
    return da.localeCompare(db);
  });
}
