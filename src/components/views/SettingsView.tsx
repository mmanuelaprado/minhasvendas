import React, { useRef, useState } from 'react';
import { Check, Download, RotateCcw, Upload } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import type { AppDatabase } from '../../types/finance';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export const SettingsView: React.FC = () => {
  const { db, updateSettings, resetToRealInitial, importDatabase } = useFinance();

  const [companyName, setCompanyName] = useState(db.settings.companyName);
  const [initialInvestment, setInitialInvestment] = useState(db.settings.initialInvestment);
  const [defaultMinStock, setDefaultMinStock] = useState(db.settings.defaultMinStock);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      companyName: companyName.trim() || 'Aureon Gestão',
      initialInvestment: Math.max(0, Number(initialInvestment) || 0),
      defaultMinStock: Math.max(0, Math.round(Number(defaultMinStock) || 0)),
    });
    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aureon_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        const res = importDatabase(parsed);
        if (res.ok) {
          setCompanyName(parsed.settings?.companyName || 'Aureon Gestão');
          setInitialInvestment(parsed.settings?.initialInvestment || 1400);
          setDefaultMinStock(parsed.settings?.defaultMinStock ?? 2);
          setImportFeedback({ ok: true, msg: 'Backup restaurado com sucesso!' });
        } else {
          setImportFeedback({ ok: false, msg: res.error || 'Arquivo inválido.' });
        }
      } catch {
        setImportFeedback({ ok: false, msg: 'Não foi possível ler o arquivo JSON.' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Business Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-5"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Parâmetros do Negócio
          </h2>
          <p className="text-xs text-[#A99DC9] mt-0.5">
            Personalize o nome exibido, o investimento inicial e o limite padrão de alertas de
            estoque
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Nome da Empresa / Operação
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Investimento Inicial (R$)
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={initialInvestment}
              onChange={(e) => setInitialInvestment(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#C9BEE6] mb-1.5">
              Alerta Padrão de Estoque Baixo (un.)
            </label>
            <input
              type="number"
              min={0}
              value={defaultMinStock}
              onChange={(e) => setDefaultMinStock(Math.max(0, Number(e.target.value)))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0D0817] border border-[#A78BFA]/20 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#A78BFA]/10">
          {savedFeedback ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5D061]">
              <Check className="w-4 h-4" />
              Configurações salvas!
            </span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#D4AF37] hover:bg-[#E5C158] text-[#090611] transition-colors cursor-pointer"
          >
            Salvar Alterações
          </button>
        </div>
      </form>

      {/* Backup & Server Storage Info */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Persistência e Backup de Segurança
          </h2>
          <p className="text-xs text-[#A99DC9] mt-0.5 leading-relaxed">
            Todos os seus registros (produtos, compras, vendas, parcelas, pagamentos e despesas)
            são gravados automaticamente no banco persistente do servidor. Você também pode baixar
            cópias de segurança em `.json` a qualquer momento.
          </p>
        </div>

        {importFeedback && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              importFeedback.ok
                ? 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#F5D061]'
                : 'bg-red-500/10 border-red-500/30 text-red-300'
            }`}
          >
            {importFeedback.msg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#1C1430] hover:bg-[#2A1E47] text-white border border-[#A78BFA]/20 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#F5D061]" />
            <span>Exportar Backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-[#1C1430] hover:bg-[#2A1E47] text-white border border-[#A78BFA]/20 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#A78BFA]" />
            <span>Importar Backup (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {/* Restore initial real snapshot */}
      <div className="rounded-2xl bg-[#120C1F] border border-[#A78BFA]/15 p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Restauração do Ponto Inicial
          </h2>
          <p className="text-xs text-[#A99DC9] mt-0.5">
            Caso queira recomeçar exatamente a partir dos registros iniciais cadastrados (8 ampolas
            TG/Tizerc e Vendas 1 a 4), utilize a opção abaixo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restaurar Ponto Inicial Real</span>
        </button>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={async () => {
          await resetToRealInitial();
          setCompanyName('Aureon Gestão');
          setInitialInvestment(1400);
          setDefaultMinStock(2);
        }}
        title="Restaurar registros para o ponto inicial?"
        description="Todas as alterações feitas após a carga inicial (novas vendas, baixas de parcelas, despesas ou edições) serão substituídas pelos dados iniciais originais."
        confirmLabel="Sim, Restaurar"
        variant="warning"
      />
    </div>
  );
};
