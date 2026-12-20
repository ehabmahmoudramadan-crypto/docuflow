import type { Doc, DocStatus, LineItem } from './types';

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));

export const money = (n: number, currency = 'USD') => {
  const v = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(v);
  } catch {
    return `${currency} ${v.toFixed(2)}`;
  }
};

export const shortDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const relative = (iso?: string | null) => {
  if (!iso) return '—';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const mins = Math.round((Date.now() - then) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return shortDate(iso);
};

export const today = () => new Date().toISOString().slice(0, 10);

export const addDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

export interface Totals { subtotal: number; tax: number; discount: number; total: number; }

export function totals(items: LineItem[], discount = 0): Totals {
  const subtotal = items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unit_price) || 0), 0);
  const tax = items.reduce(
    (s, it) => s + (Number(it.qty) || 0) * (Number(it.unit_price) || 0) * ((Number(it.tax_rate) || 0) / 100),
    0,
  );
  const disc = Math.max(0, Number(discount) || 0);
  return { subtotal, tax, discount: disc, total: Math.max(0, subtotal + tax - disc) };
}

export const docTotal = (d: Doc) => totals(d.items ?? [], d.data?.discount ?? 0).total;

export const DOC_PREFIX: Record<string, string> = {
  Quotation: 'QT',
  Invoice: 'INV',
  'Purchase Order': 'PO',
  Proposal: 'PR',
  Contract: 'CT',
  'Delivery Note': 'DN',
  Report: 'RP',
  'Project Completion Certificate': 'PC',
};

export function nextNumber(type: string, existing: { number: string; type: string }[]) {
  const prefix = DOC_PREFIX[type] ?? 'DOC';
  const year = new Date().getFullYear();
  const nums = existing
    .filter((d) => d.type === type && d.number?.includes(`-${year}-`))
    .map((d) => Number(d.number.split('-').pop()))
    .filter((n) => Number.isFinite(n)) as number[];
  const next = (nums.length ? Math.max(...nums) : 0) + 1;
  return `${prefix}-${year}-${String(next).padStart(4, '0')}`;
}

export const FLOW: DocStatus[] = ['draft', 'in_review', 'manager_approved', 'sent', 'client_approved'];

export function flowIndex(status: DocStatus) {
  const i = FLOW.indexOf(status);
  return i === -1 ? 0 : i;
}

export const FLOW_LABELS = ['Draft', 'Review', 'Manager', 'Client', 'Final'];

export const canEdit = (role: string) => role !== 'viewer';
export const canApprove = (role: string) => role === 'owner' || role === 'admin' || role === 'manager';
export const isAdmin = (role: string) => role === 'owner' || role === 'admin';

export function csvEscape(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function downloadText(name: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let cur: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { cur.push(cell); cell = ''; }
    else if (ch === '\n') { cur.push(cell); rows.push(cur); cur = []; cell = ''; }
    else if (ch === '\r') { /* skip */ }
    else cell += ch;
  }
  if (cell.length || cur.length) { cur.push(cell); rows.push(cur); }
  const clean = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (!clean.length) return [];
  const head = clean[0].map((h) => h.trim());
  return clean.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
