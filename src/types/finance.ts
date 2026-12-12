export type PaymentMethod = 'avista' | 'pix' | 'dinheiro' | 'cartao' | 'parcelado';
export type ExpensePaymentMethod = 'pix' | 'dinheiro' | 'cartao' | 'boleto';
export type SaleStatus = 'pago' | 'parcial' | 'pendente' | 'cancelado';
export type InstallmentStatus = 'pendente' | 'parcial' | 'pago';

export type NavTab =
  | 'dashboard'
  | 'vendas'
  | 'recebimentos'
  | 'estoque'
  | 'produtos'
  | 'compras'
  | 'despesas'
  | 'relatorios'
  | 'configuracoes';

export interface Product {
  id: string;
  name: string;
  category: string;
  purchasedQty: number;
  availableQty: number;
  acquisitionCost: number;
  salePrice: number;
  minStockAlert: number;
  purchaseDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface Installment {
  id: string;
  saleId: string;
  number: number;
  amount: number;
  dueDate: string; // YYYY-MM-DD or '' when undefined
  status: InstallmentStatus;
  paidDate?: string;
  paidAmount: number;
  notes?: string;
}

export interface PaymentRecord {
  id: string;
  saleId: string;
  installmentId: string | null;
  customerName: string;
  productName: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: ExpensePaymentMethod | 'avista';
  notes: string;
  createdAt: string;
}

export interface Sale {
  id: string;
  productId: string | null;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  unitCostSnapshot: number;
  totalAmount: number;
  customerName: string;
  saleDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  downPayment: number;
  installmentsCount: number;
  installments: Installment[];
  notes: string;
  createdAt: string;
  canceledAt?: string;
}

export interface Purchase {
  id: string;
  productId: string | null;
  productName: string;
  category: string;
  quantity: number;
  unitCost: number;
  additionalCosts: number;
  totalInvested: number;
  supplier: string;
  purchaseDate: string; // YYYY-MM-DD
  notes: string;
  isInitialLot?: boolean;
  createdAt: string;
}

export interface Expense {
  id: string;
  description: string;
  category: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: ExpensePaymentMethod;
  notes: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: 'entrada_compra' | 'saida_venda' | 'estorno_cancelamento' | 'ajuste_manual';
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  date: string;
  referenceId?: string;
  notes: string;
  createdAt: string;
}

export interface AppSettings {
  companyName: string;
  initialInvestment: number;
  defaultMinStock: number;
}

export interface AppDatabase {
  products: Product[];
  sales: Sale[];
  payments: PaymentRecord[];
  purchases: Purchase[];
  expenses: Expense[];
  movements: StockMovement[];
  settings: AppSettings;
}

export interface DashboardMetrics {
  totalRevenue: number;
  totalReceived: number;
  totalPending: number;
  initialInvestment: number;
  totalPurchasesInvested: number;
  totalAdditionalPurchaseCosts: number;
  totalCogs: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  inventoryCostValue: number;
  inventorySaleValue: number;
  totalSoldUnits: number;
  totalAvailableUnits: number;
  lowStockProducts: Product[];
  outOfStockProducts: Product[];
  overdueInstallmentsCount: number;
  overdueInstallmentsTotal: number;
  upcomingInstallmentsTotal: number;
}
