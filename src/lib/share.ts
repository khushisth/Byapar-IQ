import { NPR, dateLabel, timeLabel } from './format';

export const receiptText = (bill: any) => {
  const shop = bill?.settings;
  const lines = (bill?.items ?? []).map((it: any) => `${it.name} x${it.qty} - ${NPR(it.total)}`);
  return [
    shop?.business_name ?? 'ByaparIQ',
    shop?.address ?? '',
    `${bill?.bill_no} · ${dateLabel(bill?.created_at)}, ${timeLabel(bill?.created_at)}`,
    '--------------------------------',
    ...lines,
    '--------------------------------',
    `Subtotal ${NPR(bill?.subtotal)}`,
    Number(bill?.discount) ? `Discount ${NPR(bill?.discount)}` : '',
    Number(bill?.vat) ? `VAT ${NPR(bill?.vat)}` : '',
    `TOTAL ${NPR(bill?.total)}`,
    `Paid by ${bill?.payment === 'credit' ? 'credit (udharo)' : bill?.payment === 'qr' ? 'QR' : 'cash'}`,
    bill?.customer_name && bill.customer_name !== 'Walk-in' ? `Customer: ${bill.customer_name}` : '',
    'Thank you. Please come again.',
  ]
    .filter(Boolean)
    .join('\n');
};

export const whatsappLink = (text: string, phone?: string | null) => {
  const clean = (phone ?? '').replace(/[^0-9]/g, '');
  const target = clean ? (clean.startsWith('977') ? clean : `977${clean}`) : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
};

export const smsLink = (text: string, phone?: string | null) => `sms:${phone ?? ''}?&body=${encodeURIComponent(text)}`;
