import type { AppDatabase } from '../types/finance.ts';

export function buildRealInitialDatabase(): AppDatabase {
  const initDate = '2026-12-01';
  const initTimestamp = '2026-12-01T09:00:00.000Z';

  return {
    settings: {
      companyName: 'Aureon Gestão',
      initialInvestment: 1400,
      defaultMinStock: 2,
    },
    products: [
      {
        id: 'prod_tg',
        name: 'TG',
        category: 'Ampolas',
        purchasedQty: 4,
        availableQty: 1,
        acquisitionCost: 175,
        salePrice: 250,
        minStockAlert: 1,
        purchaseDate: initDate,
        createdAt: initTimestamp,
      },
      {
        id: 'prod_tizerc',
        name: 'Tizerc',
        category: 'Ampolas',
        purchasedQty: 4,
        availableQty: 3,
        acquisitionCost: 175,
        salePrice: 270,
        minStockAlert: 1,
        purchaseDate: initDate,
        createdAt: initTimestamp,
      },
    ],
    purchases: [
      {
        id: 'pur_inicial_tg',
        productId: 'prod_tg',
        productName: 'TG',
        category: 'Ampolas',
        quantity: 4,
        unitCost: 175,
        additionalCosts: 0,
        totalInvested: 700,
        supplier: 'Compra Inicial',
        purchaseDate: initDate,
        notes: 'Lote inicial de 4 ampolas de TG (parte do investimento inicial de R$ 1.400,00)',
        isInitialLot: true,
        createdAt: initTimestamp,
      },
      {
        id: 'pur_inicial_tizerc',
        productId: 'prod_tizerc',
        productName: 'Tizerc',
        category: 'Ampolas',
        quantity: 4,
        unitCost: 175,
        additionalCosts: 0,
        totalInvested: 700,
        supplier: 'Compra Inicial',
        purchaseDate: initDate,
        notes: 'Lote inicial de 4 ampolas de Tizerc (parte do investimento inicial de R$ 1.400,00)',
        isInitialLot: true,
        createdAt: initTimestamp,
      },
    ],
    sales: [
      // VENDA 1: TG - R$ 250,00 - À vista - Pago
      {
        id: 'sale_1',
        productId: 'prod_tg',
        productName: 'TG',
        category: 'Ampolas',
        quantity: 1,
        unitPrice: 250,
        unitCostSnapshot: 175,
        totalAmount: 250,
        customerName: 'RYAN',
        saleDate: '2026-12-05',
        paymentMethod: 'avista',
        status: 'pago',
        downPayment: 250,
        installmentsCount: 0,
        installments: [],
        notes: 'Venda 1 — pagamento à vista integralmente recebido',
        createdAt: '2026-12-05T10:00:00.000Z',
      },
      // VENDA 2: TG - R$ 250,00 - 3 parcelas (84 paga + 83 pendente sem data + 83 pendente 01/01/2027)
      {
        id: 'sale_2',
        productId: 'prod_tg',
        productName: 'TG',
        category: 'Ampolas',
        quantity: 1,
        unitPrice: 250,
        unitCostSnapshot: 175,
        totalAmount: 250,
        customerName: 'LIDY',
        saleDate: '2026-12-07',
        paymentMethod: 'parcelado',
        status: 'parcial',
        downPayment: 0,
        installmentsCount: 3,
        installments: [
          {
            id: 'inst_sale2_1',
            saleId: 'sale_2',
            number: 1,
            amount: 84,
            dueDate: '2026-12-07',
            status: 'pago',
            paidDate: '2026-12-07',
            paidAmount: 84,
            notes: '1ª parcela recebida',
          },
          {
            id: 'inst_sale2_2',
            saleId: 'sale_2',
            number: 2,
            amount: 83,
            dueDate: '', // Editável, ainda não informada
            status: 'pendente',
            paidAmount: 0,
            notes: 'Vencimento a definir',
          },
          {
            id: 'inst_sale2_3',
            saleId: 'sale_2',
            number: 3,
            amount: 83,
            dueDate: '2027-01-01',
            status: 'pendente',
            paidAmount: 0,
          },
        ],
        notes: 'Venda 2 — parcelado em 3x (1ª paga R$ 84,00; saldo pendente R$ 166,00)',
        createdAt: '2026-12-07T11:00:00.000Z',
      },
      // VENDA 3: Tizerc - R$ 270,00 - Entrada R$ 135,00 recebida + R$ 135,00 previsto para 01/01/2027
      {
        id: 'sale_3',
        productId: 'prod_tizerc',
        productName: 'Tizerc',
        category: 'Ampolas',
        quantity: 1,
        unitPrice: 270,
        unitCostSnapshot: 175,
        totalAmount: 270,
        customerName: 'ANDRIELLE',
        saleDate: '2026-12-09',
        paymentMethod: 'parcelado',
        status: 'parcial',
        downPayment: 135,
        installmentsCount: 1,
        installments: [
          {
            id: 'inst_sale3_1',
            saleId: 'sale_3',
            number: 1,
            amount: 135,
            dueDate: '2027-01-01',
            status: 'pendente',
            paidAmount: 0,
            notes: 'Saldo restante após entrada de R$ 135,00',
          },
        ],
        notes: 'Venda 3 — entrada de R$ 135,00 recebida; saldo pendente de R$ 135,00 para 01/01/2027',
        createdAt: '2026-12-09T14:00:00.000Z',
      },
      // VENDA 4: TG - R$ 239,00 - Recebido R$ 0,00 - Pendente p/ 15/12/2026
      {
        id: 'sale_4',
        productId: 'prod_tg',
        productName: 'TG',
        category: 'Ampolas',
        quantity: 1,
        unitPrice: 239,
        unitCostSnapshot: 175,
        totalAmount: 239,
        customerName: 'DIANE',
        saleDate: '2026-12-10',
        paymentMethod: 'parcelado',
        status: 'pendente',
        downPayment: 0,
        installmentsCount: 1,
        installments: [
          {
            id: 'inst_sale4_1',
            saleId: 'sale_4',
            number: 1,
            amount: 239,
            dueDate: '2026-12-15',
            status: 'pendente',
            paidAmount: 0,
            notes: 'Pagamento integral pendente previsto para 15/12/2026',
          },
        ],
        notes: 'Venda 4 — pagamento pendente para 15/12/2026',
        createdAt: '2026-12-10T16:00:00.000Z',
      },
    ],
    payments: [
      {
        id: 'pay_sale1_full',
        saleId: 'sale_1',
        installmentId: null,
        customerName: 'RYAN',
        productName: 'TG',
        amount: 250,
        paymentDate: '2026-12-05',
        paymentMethod: 'avista',
        notes: 'Pagamento à vista — Venda 1',
        createdAt: '2026-12-05T10:00:00.000Z',
      },
      {
        id: 'pay_sale2_p1',
        saleId: 'sale_2',
        installmentId: 'inst_sale2_1',
        customerName: 'LIDY',
        productName: 'TG',
        amount: 84,
        paymentDate: '2026-12-07',
        paymentMethod: 'pix',
        notes: '1ª parcela (1/3) — Venda 2',
        createdAt: '2026-12-07T11:00:00.000Z',
      },
      {
        id: 'pay_sale3_down',
        saleId: 'sale_3',
        installmentId: null,
        customerName: 'ANDRIELLE',
        productName: 'Tizerc',
        amount: 135,
        paymentDate: '2026-12-09',
        paymentMethod: 'pix',
        notes: 'Entrada recebida — Venda 3',
        createdAt: '2026-12-09T14:00:00.000Z',
      },
    ],
    expenses: [],
    movements: [
      {
        id: 'mov_init_tg',
        productId: 'prod_tg',
        productName: 'TG',
        type: 'entrada_compra',
        quantityDelta: 4,
        previousQty: 0,
        newQty: 4,
        date: initDate,
        referenceId: 'pur_inicial_tg',
        notes: 'Compra inicial — 4 ampolas de TG',
        createdAt: initTimestamp,
      },
      {
        id: 'mov_init_tizerc',
        productId: 'prod_tizerc',
        productName: 'Tizerc',
        type: 'entrada_compra',
        quantityDelta: 4,
        previousQty: 0,
        newQty: 4,
        date: initDate,
        referenceId: 'pur_inicial_tizerc',
        notes: 'Compra inicial — 4 ampolas de Tizerc',
        createdAt: initTimestamp,
      },
      {
        id: 'mov_sale_1',
        productId: 'prod_tg',
        productName: 'TG',
        type: 'saida_venda',
        quantityDelta: -1,
        previousQty: 4,
        newQty: 3,
        date: '2026-12-05',
        referenceId: 'sale_1',
        notes: 'Saída — Venda 1',
        createdAt: '2026-12-05T10:00:00.000Z',
      },
      {
        id: 'mov_sale_2',
        productId: 'prod_tg',
        productName: 'TG',
        type: 'saida_venda',
        quantityDelta: -1,
        previousQty: 3,
        newQty: 2,
        date: '2026-12-07',
        referenceId: 'sale_2',
        notes: 'Saída — Venda 2',
        createdAt: '2026-12-07T11:00:00.000Z',
      },
      {
        id: 'mov_sale_3',
        productId: 'prod_tizerc',
        productName: 'Tizerc',
        type: 'saida_venda',
        quantityDelta: -1,
        previousQty: 4,
        newQty: 3,
        date: '2026-12-09',
        referenceId: 'sale_3',
        notes: 'Saída — Venda 3',
        createdAt: '2026-12-09T14:00:00.000Z',
      },
      {
        id: 'mov_sale_4',
        productId: 'prod_tg',
        productName: 'TG',
        type: 'saida_venda',
        quantityDelta: -1,
        previousQty: 2,
        newQty: 1,
        date: '2026-12-10',
        referenceId: 'sale_4',
        notes: 'Saída — Venda 4',
        createdAt: '2026-12-10T16:00:00.000Z',
      },
    ],
  };
}

const INITIAL_CUSTOMER_PLACEHOLDERS: Record<string, { placeholder: string; target: string }> = {
  sale_1: { placeholder: 'Cliente Venda 1', target: 'RYAN' },
  sale_2: { placeholder: 'Cliente Venda 2', target: 'LIDY' },
  sale_3: { placeholder: 'Cliente Venda 3', target: 'ANDRIELLE' },
  sale_4: { placeholder: 'Cliente Venda 4', target: 'DIANE' },
};

/**
 * Atualiza os nomes dos clientes nos registros iniciais existentes sem duplicar vendas
 * e preservando qualquer edição personalizada feita posteriormente pelo usuário.
 */
export function migrateInitialCustomerNames(db: AppDatabase): { db: AppDatabase; changed: boolean } {
  let changed = false;

  const sales = db.sales.map((sale) => {
    const rule = INITIAL_CUSTOMER_PLACEHOLDERS[sale.id];
    if (rule && sale.customerName === rule.placeholder) {
      changed = true;
      return { ...sale, customerName: rule.target };
    }
    return sale;
  });

  const payments = db.payments.map((payment) => {
    const rule = INITIAL_CUSTOMER_PLACEHOLDERS[payment.saleId];
    if (rule && payment.customerName === rule.placeholder) {
      changed = true;
      return { ...payment, customerName: rule.target };
    }
    return payment;
  });

  if (!changed) {
    return { db, changed: false };
  }

  return {
    db: {
      ...db,
      sales,
      payments,
    },
    changed: true,
  };
}

