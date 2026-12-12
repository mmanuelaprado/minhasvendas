import React from 'react';
import { Menu, Plus } from 'lucide-react';
import { NavTab } from '../../types/finance';

interface TopHeaderProps {
  activeTab: NavTab;
  onOpenMobileMenu: () => void;
  onQuickNewSale: () => void;
}

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Visão Geral Financeira',
    subtitle: 'Indicadores em tempo real de faturamento, caixa, lucro e estoque',
  },
  vendas: {
    title: 'Controle de Vendas',
    subtitle: 'Registre vendas à vista ou parceladas com baixa automática no estoque',
  },
  recebimentos: {
    title: 'Recebimentos e Parcelas',
    subtitle: 'Acompanhe entradas, vencimentos, atrasos e agenda financeira',
  },
  estoque: {
    title: 'Controle de Estoque',
    subtitle: 'Monitoramento de disponibilidade, alertas de reposição e movimentações',
  },
  produtos: {
    title: 'Catálogo de Produtos',
    subtitle: 'Custos de aquisição, preços de venda e margens de lucro por item',
  },
  compras: {
    title: 'Compras e Investimentos',
    subtitle: 'Registro de mercadorias, fornecedores, fretes e histórico investido',
  },
  despesas: {
    title: 'Despesas Operacionais',
    subtitle: 'Custos fixos e variáveis descontados automaticamente do lucro líquido',
  },
  relatorios: {
    title: 'Relatórios Financeiros',
    subtitle: 'Análises mensais, rentabilidade por produto e comparativo de investimentos',
  },
  configuracoes: {
    title: 'Configurações do Sistema',
    subtitle: 'Investimento inicial, alertas padrão, backup e dados demonstrativos',
  },
};

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeTab,
  onOpenMobileMenu,
  onQuickNewSale,
}) => {
  const info = TAB_TITLES[activeTab];

  return (
    <header className="sticky top-0 z-30 bg-[#07050C]/85 backdrop-blur-md border-b border-[#A78BFA]/12">
      <div className="flex items-center justify-between gap-4 px-4 sm:px-8 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Abrir menu lateral"
            className="lg:hidden p-2 rounded-xl bg-[#160F26] border border-[#A78BFA]/20 text-white hover:bg-[#23183C] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {info.title}
            </h1>
            <p className="hidden sm:block text-xs text-[#A99DC9] truncate">{info.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onQuickNewSale}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#8B5CF6] hover:to-[#7C3AED] text-white border border-[#D4AF37]/40 shadow-[0_4px_18px_rgba(124,58,237,0.35)] transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 text-[#F5D061]" />
          <span>Nova Venda</span>
        </button>
      </div>
    </header>
  );
};
