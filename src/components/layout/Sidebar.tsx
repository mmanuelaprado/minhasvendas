import React from 'react';
import {
  BarChart3,
  Boxes,
  CalendarClock,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  TrendingUp,
  X,
} from 'lucide-react';
import { NavTab } from '../../types/finance';
import { useFinance } from '../../context/FinanceContext';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'vendas', label: 'Vendas', icon: TrendingUp },
  { id: 'recebimentos', label: 'Recebimentos', icon: CalendarClock },
  { id: 'estoque', label: 'Estoque', icon: Boxes },
  { id: 'produtos', label: 'Produtos', icon: Package },
  { id: 'compras', label: 'Compras', icon: ShoppingBag },
  { id: 'despesas', label: 'Despesas', icon: Receipt },
  { id: 'relatorios', label: 'Relatórios', icon: BarChart3 },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  mobileOpen,
  onCloseMobile,
}) => {
  const { db, metrics } = useFinance();

  const stockAlertCount = metrics.outOfStockProducts.length + metrics.lowStockProducts.length;

  const renderNavContent = () => (
    <div className="flex flex-col h-full bg-[#0D0817] border-r border-[#A78BFA]/12">
      {/* Brand mark */}
      <div className="flex items-center justify-between px-6 py-6 border-b border-[#A78BFA]/10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7C3AED] to-[#4C1D95] border border-[#D4AF37]/45 flex items-center justify-center shadow-[0_4px_16px_rgba(124,58,237,0.35)] shrink-0">
            <span className="font-display font-bold text-base text-[#F5D061]">A</span>
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-base tracking-tight text-white truncate">
              Aureon
            </div>
            <div className="text-xs text-[#A99DC9] truncate">{db.settings.companyName}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fechar menu"
          className="lg:hidden p-1.5 rounded-lg text-[#B8AED2] hover:text-white hover:bg-[#1E1535] cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 px-3.5 py-5 space-y-1 overflow-y-auto" aria-label="Menu principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const alertCount =
            item.id === 'recebimentos'
              ? metrics.overdueInstallmentsCount
              : item.id === 'estoque'
                ? stockAlertCount
                : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-gradient-to-r from-[#7C3AED]/30 to-[#4C1D95]/20 text-white border border-[#D4AF37]/35 shadow-[0_4px_20px_rgba(124,58,237,0.18)]'
                  : 'text-[#B8AED2] hover:text-white hover:bg-[#19112B] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#F5D061]' : 'text-[#8F80B8]'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {alertCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums font-semibold px-1.5 py-0.5 rounded-md ${
                    item.id === 'recebimentos'
                      ? 'text-red-300 bg-red-500/15'
                      : 'text-[#F5D061] bg-[#D4AF37]/15'
                  }`}
                >
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer note */}
      <div className="p-4 border-t border-[#A78BFA]/10">
        <div className="px-2 py-1 text-xs text-[#9587B8]">
          Salvamento automático ativo · Backup disponível em Configurações
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[260px] shrink-0 h-screen sticky top-0">
        {renderNavContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[275px] max-w-[85vw] h-full z-10">{renderNavContent()}</aside>
        </div>
      )}
    </>
  );
};
