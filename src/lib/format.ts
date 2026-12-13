export const NPR = (value: number | null | undefined, opts: { decimals?: number; sign?: boolean } = {}) => {
  const n = Number(value ?? 0);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: opts.decimals ?? 0,
    maximumFractionDigits: opts.decimals ?? 0,
  }).format(Math.abs(n));
  const sign = n < 0 ? '−' : opts.sign && n > 0 ? '+' : '';
  return `${sign}Rs ${formatted}`;
};

export const number = (value: number | null | undefined, decimals = 0) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(Number(value ?? 0));

export const compact = (value: number) => {
  const n = Number(value ?? 0);
  if (Math.abs(n) >= 100000) return `${(n / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(Math.round(n));
};

export const percent = (value: number, decimals = 0) => `${Number(value ?? 0) > 0 ? '+' : ''}${Number(value ?? 0).toFixed(decimals)}%`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dateLabel = (iso: string | null | undefined) => {
  if (!iso) return '-';
  const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const shortDate = (iso: string) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

export const timeLabel = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const suffix = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
};

export const dateTimeLabel = (iso: string | null | undefined) => (iso ? `${dateLabel(iso)}, ${timeLabel(iso)}` : '-');

export const weekday = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });

export const todayISO = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const shiftISO = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export type BusinessType = 'retail' | 'cafe' | 'pharmacy' | 'wholesale' | 'service' | 'ecommerce';

export const BUSINESS_TYPES: { id: BusinessType; label: string; example: string }[] = [
  { id: 'retail', label: 'Kirana or retail shop', example: 'Groceries, snacks, household goods' },
  { id: 'pharmacy', label: 'Pharmacy', example: 'Medicines with batch and expiry' },
  { id: 'cafe', label: 'Cafe or restaurant', example: 'Menu items, plates and cups' },
  { id: 'wholesale', label: 'Wholesale or distribution', example: 'Cartons and sacks to shops' },
  { id: 'service', label: 'Service business', example: 'Repairs, salon, workshop' },
  { id: 'ecommerce', label: 'Online shop', example: 'Instagram or Daraz orders' },
];

export const businessMeta: Record<string, { label: string; short: string; itemsWord: string; itemWord: string; groupWord: string; unitHint: string; stockHint: string; addExample: string }> = {
  retail: { label: 'Kirana or retail shop', short: 'Retail', itemsWord: 'Products', itemWord: 'product', groupWord: 'Categories', unitHint: 'pcs, bag, kg', stockHint: 'How many are on the shelf', addExample: 'Wai Wai Chicken Noodles 75g' },
  cafe: { label: 'Cafe or restaurant', short: 'Cafe', itemsWord: 'Menu', itemWord: 'menu item', groupWord: 'Menu groups', unitHint: 'cup, plate, bowl', stockHint: 'How many servings you can make', addExample: 'Chicken Steamed Momo (10 pcs)' },
  pharmacy: { label: 'Pharmacy', short: 'Pharmacy', itemsWord: 'Medicines', itemWord: 'medicine', groupWord: 'Medicine groups', unitHint: 'strip, bottle, box', stockHint: 'How many packs are in the drawer', addExample: 'Paracetamol 500mg (strip of 10)' },
  wholesale: { label: 'Wholesale or distribution', short: 'Wholesale', itemsWord: 'Products', itemWord: 'product', groupWord: 'Categories', unitHint: 'carton, sack, dozen', stockHint: 'How many cartons are in the godown', addExample: 'Wai Wai carton (30 pcs)' },
  service: { label: 'Service business', short: 'Service', itemsWord: 'Services', itemWord: 'service', groupWord: 'Service groups', unitHint: 'job, hour, visit', stockHint: 'Leave high if there is no stock to count', addExample: 'Engine oil change (Castrol)' },
  ecommerce: { label: 'Online shop', short: 'Online', itemsWord: 'Products', itemWord: 'product', groupWord: 'Categories', unitHint: 'pcs, pack, pair', stockHint: 'How many are ready to ship', addExample: 'Handmade Lokta Notebook A5' },
};

export const statusTone = (status: string): 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
  switch (status) {
    case 'paid':
    case 'received':
    case 'accepted':
      return 'success';
    case 'credit':
    case 'partial':
    case 'pending':
      return 'warning';
    case 'refunded':
    case 'dismissed':
      return 'danger';
    case 'held':
      return 'info';
    default:
      return 'neutral';
  }
};

export const platformName = (platform: string) => platform;
