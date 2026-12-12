export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR').format(safe);
}

export function formatPercent(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(1).replace('.', ',')}%`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return 'A definir';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatMonthYear(ym: string): string {
  const [year, month] = ym.split('-');
  if (!year || !month) return ym;
  const date = new Date(Number(year), Number(month) - 1, 1);
  const label = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1).replace('.', '');
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function addMonthsISO(baseDateStr: string, monthsToAdd: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  if (!y || !m || !d) return getTodayISO();
  const target = new Date(y, m - 1 + monthsToAdd, d);
  if (target.getMonth() !== ((m - 1 + monthsToAdd) % 12 + 12) % 12) {
    target.setDate(0);
  }
  const yy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function daysDifference(dateA: string, dateB: string): number {
  if (!dateA || !dateB) return 0;
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function paymentMethodLabel(method: string): string {
  switch (method) {
    case 'avista':
      return 'À vista';
    case 'pix':
      return 'PIX';
    case 'dinheiro':
      return 'Dinheiro';
    case 'cartao':
      return 'Cartão';
    case 'parcelado':
      return 'Parcelado';
    case 'boleto':
      return 'Boleto / Transf.';
    default:
      return method;
  }
}

export function saleStatusLabel(status: string): string {
  switch (status) {
    case 'pago':
      return 'Pago';
    case 'parcial':
      return 'Parcialmente pago';
    case 'pendente':
      return 'Pendente';
    case 'cancelado':
      return 'Cancelado';
    default:
      return status;
  }
}
