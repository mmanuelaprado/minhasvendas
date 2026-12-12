import React, { useState } from 'react';
import { FinanceProvider } from './context/FinanceContext';
import { NavTab } from './types/finance';
import { Sidebar } from './components/layout/Sidebar';
import { TopHeader } from './components/layout/TopHeader';
import { DashboardView } from './components/views/DashboardView';
import { SalesView } from './components/views/SalesView';
import { ReceivablesView } from './components/views/ReceivablesView';
import { InventoryView } from './components/views/InventoryView';
import { ProductsView } from './components/views/ProductsView';
import { PurchasesView } from './components/views/PurchasesView';
import { ExpensesView } from './components/views/ExpensesView';
import { ReportsView } from './components/views/ReportsView';
import { SettingsView } from './components/views/SettingsView';
import { SaleFormModal } from './components/modals/SaleFormModal';

const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickSaleModalOpen, setQuickSaleModalOpen] = useState(false);

  const renderView = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardView
            onNavigate={setActiveTab}
            onQuickNewSale={() => setQuickSaleModalOpen(true)}
          />
        );
      case 'vendas':
        return <SalesView />;
      case 'recebimentos':
        return <ReceivablesView />;
      case 'estoque':
        return <InventoryView onNavigate={setActiveTab} />;
      case 'produtos':
        return <ProductsView />;
      case 'compras':
        return <PurchasesView />;
      case 'despesas':
        return <ExpensesView />;
      case 'relatorios':
        return <ReportsView />;
      case 'configuracoes':
        return <SettingsView />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#07050C] text-white">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopHeader
          activeTab={activeTab}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickNewSale={() => setQuickSaleModalOpen(true)}
        />

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {renderView()}
        </main>
      </div>

      <SaleFormModal
        open={quickSaleModalOpen}
        onClose={() => setQuickSaleModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <FinanceProvider>
      <AppShell />
    </FinanceProvider>
  );
}
