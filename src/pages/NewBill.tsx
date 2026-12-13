import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton,
  InputAdornment, MenuItem, Paper, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
  useMediaQuery,
} from '@mui/material';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import QrCodeScannerOutlined from '@mui/icons-material/QrCodeScannerOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import RemoveOutlined from '@mui/icons-material/RemoveOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import QrCode2Outlined from '@mui/icons-material/QrCode2Outlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import KeyboardArrowUpOutlined from '@mui/icons-material/KeyboardArrowUpOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import BackspaceOutlined from '@mui/icons-material/BackspaceOutlined';
import PauseCircleOutlineOutlined from '@mui/icons-material/PauseCircleOutlineOutlined';
import PlayCircleOutlineOutlined from '@mui/icons-material/PlayCircleOutlineOutlined';
import PersonOutlineOutlined from '@mui/icons-material/PersonOutlineOutlined';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateLabel, timeLabel } from '../lib/format';
import { Page, KeyHint, DemoNote, ErrorState, InlineLoading } from '../components/ui';
import { BrandMark } from '../components/Brand';
import { tokens } from '../theme';

type Line = { productId: number | null; name: string; qty: number; price: number; unit: string; stock?: number };

const PAYMENTS = [
  { id: 'cash', label: 'Cash', icon: <PaymentsOutlined />, hint: 'Amount received and change' },
  { id: 'qr', label: 'QR Payment', icon: <QrCode2Outlined />, hint: 'Fonepay, eSewa or bank QR' },
  { id: 'credit', label: 'Credit (Udharo)', icon: <ScheduleOutlined />, hint: 'Add to the customer’s credit' },
];

export function NewBillPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isMobile = useMediaQuery('(max-width:899px)');
  const { settings, businessType, meta, toast } = useApp();
  const { data: products, loading: productsLoading, error: productsError, reload } = useApi<any[]>('/products', [businessType]);
  const { data: categories } = useApi<any[]>('/categories', [businessType]);
  const { data: customers } = useApi<any[]>('/customers', [businessType]);
  const { data: held, reload: reloadHeld } = useApi<any[]>('/bills/held', [businessType]);

  const [lines, setLines] = useState<Line[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<number | 'all'>('all');
  const [customerId, setCustomerId] = useState<number | null>(params.get('customerId') ? Number(params.get('customerId')) : null);
  const [discountType, setDiscountType] = useState<'rs' | 'pct'>('rs');
  const [discount, setDiscount] = useState('0');
  const [vat, setVat] = useState(!!settings?.vat_enabled);
  const [note, setNote] = useState('');
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [payDialog, setPayDialog] = useState<null | 'cash' | 'qr' | 'credit'>(null);
  const [received, setReceived] = useState('');
  const [billSheet, setBillSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const searchable = useMemo(() => products ?? [], [products]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return searchable.filter((p) => {
      const inCategory = category === 'all' || p.category_id === category;
      const inQuery = !q || p.name.toLowerCase().includes(q) || String(p.barcode ?? '').includes(q);
      return inCategory && inQuery;
    });
  }, [searchable, query, category]);

  const frequent = useMemo(() => [...searchable].sort((a, b) => (b.sold30 ?? 0) - (a.sold30 ?? 0)).slice(0, 12), [searchable]);
  const shown = query.trim() || category !== 'all' ? filtered : frequent;

  const customer = (customers ?? []).find((c) => c.id === customerId) ?? null;

  const totals = useMemo(() => {
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const dv = Number(discount || 0);
    const discountAmount = Math.min(subtotal, discountType === 'pct' ? (subtotal * dv) / 100 : dv);
    const taxable = subtotal - discountAmount;
    const vatAmount = vat && settings?.vat_rate ? Math.round((taxable * Number(settings.vat_rate)) / 100) : 0;
    return { subtotal, discountAmount, vatAmount, total: Math.round(taxable + vatAmount) };
  }, [lines, discount, discountType, vat, settings]);

  useEffect(() => {
    if (!isMobile) searchRef.current?.focus();
  }, [isMobile]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (payDialog) return;
      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'F4') {
        e.preventDefault();
        if (lines.length && !busy) setPayDialog('cash');
      }
      if (e.key === 'Escape') {
        const target = e.target as HTMLElement;
        if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
        if (lines.length) clearBill();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, payDialog, busy]);

  const add = (product: any, qty = 1) => {
    setLines((prev) => {
      const found = prev.find((l) => l.productId === product.id);
      if (found) return prev.map((l) => (l.productId === product.id ? { ...l, qty: l.qty + qty } : l));
      return [...prev, { productId: product.id, name: product.name, qty, price: Number(product.price), unit: product.unit, stock: product.stock }];
    });
  };

  const setQty = (index: number, qty: number) => {
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, qty: Math.max(1, qty) } : l)));
  };

  const clearBill = () => {
    const snapshot = { lines, customerId, discount, discountType, vat, note };
    setLines([]);
    setCustomerId(null);
    setDiscount('0');
    setNote('');
    toast('Bill cleared.', {
      action: 'Undo',
      onAction: () => {
        setLines(snapshot.lines);
        setCustomerId(snapshot.customerId);
        setDiscount(snapshot.discount);
        setDiscountType(snapshot.discountType);
        setVat(snapshot.vat);
        setNote(snapshot.note);
      },
    });
    searchRef.current?.focus();
  };

  const onSearchKey = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    const q = query.trim().toLowerCase();
    if (!q) return;
    const exact = searchable.find((p) => String(p.barcode ?? '') === q);
    const target = exact ?? filtered[0];
    if (target) {
      add(target);
      setQuery('');
    }
  };

  const holdBill = async () => {
    if (!lines.length) return;
    if ((held?.length ?? 0) >= 5) {
      toast('You can hold up to 5 bills. Resume or discard one above the bill first.', { tone: 'danger' });
      return;
    }
    try {
      await api('/bills', {
        method: 'POST',
        body: {
          items: lines.map((l) => ({ productId: l.productId, name: l.name, qty: l.qty, price: l.price })),
          hold: true,
          heldLabel: `${lines.length} ${lines.length === 1 ? 'item' : 'items'} · Rs ${totals.total.toLocaleString('en-IN')}`,
          note,
        },
      });
      setLines([]);
      setCustomerId(null);
      setDiscount('0');
      setNote('');
      reloadHeld();
      toast('Bill held. You can pick it up from the tabs above the bill.');
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    }
  };

  const resumeHeld = async (bill: any) => {
    const mapped: Line[] = (bill.items ?? []).map((it: any) => ({ productId: it.product_id, name: it.name, qty: it.qty, price: it.price, unit: 'pcs' }));
    if (lines.length) await holdBill();
    setLines(mapped);
    setCustomerId(bill.customer_id ?? null);
    await api(`/bills/${bill.id}`, { method: 'DELETE' });
    reloadHeld();
    toast('Held bill resumed.');
    searchRef.current?.focus();
  };

  const pay = async (method: 'cash' | 'qr' | 'credit') => {
    if (!lines.length) return;
    if (method === 'credit' && !customerId) return;
    setBusy(true);
    setError('');
    try {
      const res = await api<any>('/bills', {
        method: 'POST',
        body: {
          items: lines.map((l) => ({ productId: l.productId, name: l.name, qty: l.qty, price: l.price })),
          customerId,
          discount: Number(discount || 0),
          discountType,
          vat,
          note,
          payment: method,
          received: method === 'cash' ? Number(received || totals.total) : totals.total,
        },
      });
      setPayDialog(null);
      setBillSheet(false);
      navigate(`/bill/${res.id}/success`, { state: { received: Number(received || totals.total) } });
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };

  const openPay = (method: 'cash' | 'qr' | 'credit') => {
    if (!lines.length) {
      toast('Add an item to the bill first.');
      return;
    }
    setReceived(String(totals.total));
    setError('');
    setPayDialog(method);
  };

  const receipt = (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Box sx={{ pb: 1.5, borderBottom: `1px dashed ${tokens.borderStrong}`, display: 'flex', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
          <BrandMark size={30} />
          <Box>
            <Typography sx={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 }}>{settings?.business_name}</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>{settings?.address}</Typography>
            <Typography className="tnum" sx={{ fontSize: 14, color: tokens.muted }}>{settings?.phone}</Typography>
          </Box>
        </Box>
        <Box sx={{ textAlign: 'right' }}>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Bill</Typography>
          <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 600 }}>{settings?.invoice_prefix}-{settings?.bill_counter}</Typography>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>{timeLabel(new Date().toISOString())}</Typography>
        </Box>
      </Box>

      <Box sx={{ flex: 1, overflowY: 'auto', maxHeight: { md: 380, lg: 420 }, py: 1 }}>
        {lines.length === 0 && (
          <Box sx={{ py: 5, textAlign: 'center', px: 2 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.5 }}>The bill is empty</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>
              Tap an item on the left, or scan a barcode. Each tap adds one more.
            </Typography>
          </Box>
        )}
        {lines.map((line, index) => (
          <Box key={`${line.productId}-${index}`} sx={{ py: 1.25, borderBottom: `1px dashed ${tokens.border}` }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
              <Typography sx={{ fontSize: 15, lineHeight: 1.3, pr: 1 }}>{line.name}</Typography>
              <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap' }}>{NPR(line.price * line.qty)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.75, gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', border: `1px solid ${tokens.border}`, borderRadius: 1, overflow: 'hidden' }}>
                <IconButton size="small" aria-label={`Remove one ${line.name}`} onClick={() => setQty(index, line.qty - 1)} sx={{ borderRadius: 0, width: 34, height: 34 }}>
                  <RemoveOutlined sx={{ fontSize: 17 }} />
                </IconButton>
                <Box
                  component="input"
                  value={line.qty}
                  onChange={(e) => setQty(index, Number(e.target.value.replace(/[^0-9.]/g, '')) || 1)}
                  inputMode="decimal"
                  aria-label={`Quantity for ${line.name}`}
                  sx={{ width: 40, height: 34, border: 'none', textAlign: 'center', fontFamily: 'inherit', fontSize: 15, fontWeight: 600, color: tokens.ink, outline: 'none', borderLeft: `1px solid ${tokens.border}`, borderRight: `1px solid ${tokens.border}`, background: '#fff' }}
                />
                <IconButton size="small" aria-label={`Add one ${line.name}`} onClick={() => setQty(index, line.qty + 1)} sx={{ borderRadius: 0, width: 34, height: 34 }}>
                  <AddOutlined sx={{ fontSize: 17 }} />
                </IconButton>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>@</Typography>
                <Box
                  component="input"
                  value={line.price}
                  onChange={(e) => {
                    const price = Number(e.target.value.replace(/[^0-9.]/g, ''));
                    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, price } : l)));
                  }}
                  inputMode="decimal"
                  aria-label={`Price for ${line.name}`}
                  sx={{ width: 62, height: 32, border: `1px solid transparent`, borderRadius: 1, textAlign: 'right', fontFamily: 'inherit', fontSize: 15, color: tokens.ink, background: 'transparent', '&:hover': { borderColor: tokens.border }, '&:focus': { borderColor: tokens.green, outline: 'none', background: '#fff' } }}
                />
                <Tooltip title="Remove from bill">
                  <IconButton
                    size="small"
                    aria-label={`Remove ${line.name}`}
                    onClick={() => {
                      const removed = lines[index];
                      setLines((prev) => prev.filter((_, i) => i !== index));
                      toast(`${removed.name} removed.`, { action: 'Undo', onAction: () => setLines((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]) });
                    }}
                    sx={{ width: 34, height: 34 }}
                  >
                    <DeleteOutlineOutlined sx={{ fontSize: 17 }} />
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>
          </Box>
        ))}
      </Box>

      <Box sx={{ pt: 1.5, borderTop: `1px dashed ${tokens.borderStrong}` }}>
        {!extrasOpen ? (
          <Button
            fullWidth
            size="small"
            onClick={() => setExtrasOpen(true)}
            endIcon={<KeyboardArrowDownOutlined />}
            sx={{ justifyContent: 'space-between', px: 0.5, color: tokens.muted, minHeight: 38 }}
          >
            {customer ? `Customer: ${customer.name}` : 'Walk-in customer'} · Add customer, discount, VAT or note
          </Button>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, py: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Bill details</Typography>
              <IconButton size="small" onClick={() => setExtrasOpen(false)} aria-label="Hide bill details"><KeyboardArrowUpOutlined fontSize="small" /></IconButton>
            </Box>
            <Autocomplete
              size="small"
              options={customers ?? []}
              value={customer}
              onChange={(_, v) => setCustomerId(v?.id ?? null)}
              getOptionLabel={(o: any) => `${o.name}${o.phone ? ` · ${o.phone}` : ''}`}
              renderInput={(params) => <TextField {...params} label="Customer" placeholder="Walk-in" />}
              noOptionsText="No customer found"
            />
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={discountType}
                onChange={(_, v) => v && setDiscountType(v)}
                sx={{ '& .MuiToggleButton-root': { px: 1.5, minHeight: 40, fontSize: 14, borderColor: tokens.borderStrong } }}
              >
                <ToggleButton value="rs">Rs</ToggleButton>
                <ToggleButton value="pct">%</ToggleButton>
              </ToggleButtonGroup>
              <TextField
                size="small"
                label="Discount"
                value={discount}
                onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.]/g, ''))}
                sx={{ width: 120 }}
                inputProps={{ inputMode: 'decimal' }}
              />
              <Box sx={{ flex: 1 }} />
              <Button
                size="small"
                variant={vat ? 'contained' : 'outlined'}
                onClick={() => setVat((v) => !v)}
                sx={{ minHeight: 40, px: 1.5, backgroundColor: vat ? tokens.greenTint : '#fff', color: vat ? tokens.green : tokens.muted, borderColor: tokens.borderStrong, '&:hover': { backgroundColor: tokens.greenTint } }}
              >
                VAT {settings?.vat_rate}% {vat ? 'on' : 'off'}
              </Button>
            </Box>
            <TextField size="small" label="Note on this bill" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional - delivery, remarks" />
          </Box>
        )}
      </Box>

      <Box sx={{ mt: 1, pt: 1.5, borderTop: `1px dashed ${tokens.borderStrong}` }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, mb: 0.5 }}>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Subtotal · {lines.reduce((s, l) => s + l.qty, 0)} items</Typography>
          <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(totals.subtotal)}</Typography>
        </Box>
        {totals.discountAmount > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>Discount</Typography>
            <Typography className="tnum" sx={{ fontSize: 14 }}>− {NPR(totals.discountAmount)}</Typography>
          </Box>
        )}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>VAT {vat ? `${settings?.vat_rate}%` : 'not added'}</Typography>
          <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(totals.vatAmount)}</Typography>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', backgroundColor: tokens.marigoldTint, borderRadius: 1, px: 2, py: 1.5, mb: 2 }}>
          <Box>
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: tokens.marigoldDark, letterSpacing: '0.03em' }}>TOTAL</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.marigoldDark }}>{lines.length ? 'To pay now' : 'Waiting for items'}</Typography>
          </Box>
          <Typography className="tnum" sx={{ fontSize: { xs: 30, md: 34 }, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1 }}>
            {NPR(totals.total)}
          </Typography>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr 1fr', md: '1fr 1fr 1fr' }, gap: 1 }}>
          <Button variant="contained" onClick={() => openPay('cash')} disabled={!lines.length} startIcon={<PaymentsOutlined sx={{ fontSize: 19 }} />} sx={{ px: 1, fontSize: 14 }}>
            Cash
          </Button>
          <Button variant="outlined" onClick={() => openPay('qr')} disabled={!lines.length} startIcon={<QrCode2Outlined sx={{ fontSize: 19 }} />} sx={{ px: 1, fontSize: 14 }}>
            QR
          </Button>
          <Button variant="outlined" onClick={() => openPay('credit')} disabled={!lines.length} startIcon={<ScheduleOutlined sx={{ fontSize: 19 }} />} sx={{ px: 1, fontSize: 14 }}>
            Credit
          </Button>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1.5, gap: 1 }}>
          <Typography sx={{ fontSize: 14, color: tokens.disabled, display: { xs: 'none', md: 'block' } }}>
            <KeyHint>F2</KeyHint> search · <KeyHint>F4</KeyHint> pay · <KeyHint>Esc</KeyHint> clear
          </Typography>
          <Button size="small" variant="text" onClick={holdBill} disabled={!lines.length} startIcon={<PauseCircleOutlineOutlined />} sx={{ color: tokens.muted }}>
            Hold bill
          </Button>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Page
      wide
      eyebrow={`${dateLabel(new Date().toISOString())} · ${settings?.business_name}`}
      title="New Bill"
      subtitle="One screen. Tap items, take payment, hand over the printed bill."
      actions={<DemoNote />}
    >
      {!!held?.length && (
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Held bills ({held.length}/5):</Typography>
          {held.map((bill: any) => (
            <Chip
              key={bill.id}
              label={`${bill.held_label ?? bill.bill_no} · ${timeLabel(bill.created_at)}`}
              onClick={() => resumeHeld(bill)}
              onDelete={async () => {
                await api(`/bills/${bill.id}`, { method: 'DELETE' });
                reloadHeld();
                toast('Held bill discarded.', { tone: 'danger' });
              }}
              icon={<PlayCircleOutlineOutlined />}
              variant="outlined"
              sx={{ backgroundColor: '#fff' }}
            />
          ))}
        </Box>
      )}

      {productsError && <ErrorState message={productsError} onRetry={reload} />}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 2.5, alignItems: 'start' }}>
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ mb: 2 }}>
            <TextField
              inputRef={searchRef}
              fullWidth
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKey}
              placeholder={`Search ${meta.itemsWord.toLowerCase()} by name or scan barcode`}
              autoFocus
              InputProps={{
                startAdornment: <InputAdornment position="start"><SearchOutlined sx={{ color: tokens.muted }} /></InputAdornment>,
                endAdornment: (
                  <InputAdornment position="end">
                    <Button size="small" startIcon={<QrCodeScannerOutlined />} sx={{ color: tokens.muted, minHeight: 36 }} onClick={() => { setQuery(''); searchRef.current?.focus(); toast('Ready to scan. Point the scanner at the barcode, or type the number.'); }}>
                      Scan
                    </Button>
                  </InputAdornment>
                ),
                sx: { height: 56, fontSize: 16, '& .MuiOutlinedInput-root': { fontSize: 16 } },
              }}
            />
            <Box sx={{ display: 'flex', gap: 0.75, mt: 1.5, overflowX: 'auto', pb: 0.5 }}>
              <Chip label="All items" onClick={() => setCategory('all')} variant={category === 'all' ? 'filled' : 'outlined'} sx={{ backgroundColor: category === 'all' ? tokens.greenTint : '#fff', color: category === 'all' ? tokens.green : tokens.ink, fontWeight: category === 'all' ? 600 : 500, borderColor: category === 'all' ? tokens.green : tokens.borderStrong }} />
              {(categories ?? []).map((c: any) => (
                <Chip
                  key={c.id}
                  label={c.name}
                  onClick={() => setCategory(category === c.id ? 'all' : c.id)}
                  variant={category === c.id ? 'filled' : 'outlined'}
                  sx={{ backgroundColor: category === c.id ? tokens.greenTint : '#fff', color: category === c.id ? tokens.green : tokens.ink, fontWeight: category === c.id ? 600 : 500, borderColor: category === c.id ? tokens.green : tokens.borderStrong }}
                />
              ))}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 1.25 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{query.trim() || category !== 'all' ? `${shown.length} ${shown.length === 1 ? 'match' : 'matches'}` : 'Frequently sold'}</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>Tap an item to add it · tap again for one more</Typography>
          </Box>

          {productsLoading && !products && <InlineLoading label={`Loading ${meta.itemsWord.toLowerCase()}`} />}

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(3, minmax(0,1fr))', xl: 'repeat(4, minmax(0,1fr))' }, gap: 1.25, minWidth: 0 }}>
            {shown.map((product: any) => {
              const inBill = lines.find((l) => l.productId === product.id);
              return (
                <Box
                  key={product.id}
                  component="button"
                  onClick={() => add(product)}
                  sx={{
                    textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', backgroundColor: '#fff',
                    border: `1px solid ${inBill ? tokens.green : tokens.border}`, borderRadius: 1, p: 1.75, minHeight: 92,
                    display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 1, position: 'relative',
                    '&:hover': { borderColor: tokens.green, backgroundColor: '#FDFEFC' }, '&:active': { backgroundColor: tokens.greenTint },
                  }}
                >
                  {inBill && (
                    <Box sx={{ position: 'absolute', top: 8, right: 8, minWidth: 22, height: 22, borderRadius: '50%', backgroundColor: tokens.green, color: '#fff', fontSize: 13, fontWeight: 700, display: 'grid', placeItems: 'center', px: 0.5 }}>
                      {inBill.qty}
                    </Box>
                  )}
                  <Typography sx={{ fontSize: 14, fontWeight: 500, lineHeight: 1.35, pr: inBill ? 3 : 0 }}>{product.name}</Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Typography className="tnum" sx={{ fontSize: 16, fontWeight: 600 }}>{NPR(product.price)}</Typography>
                    <Typography sx={{ fontSize: 14, color: product.low ? tokens.warning : tokens.muted, whiteSpace: 'nowrap' }}>
                      {product.low ? `${product.stock} left` : `${product.stock} ${product.unit}`}
                    </Typography>
                  </Box>
                </Box>
              );
            })}
          </Box>
          {!productsLoading && shown.length === 0 && (
            <Paper elevation={0} sx={{ border: `1px solid ${tokens.border}`, borderRadius: 2, p: 4, textAlign: 'center' }}>
              <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.5 }}>No {meta.itemsWord.toLowerCase()} found</Typography>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>Try another spelling, or add this item to your list.</Typography>
              <Button variant="outlined" onClick={() => navigate('/items/new')} startIcon={<AddOutlined />}>Add {meta.itemWord}</Button>
            </Paper>
          )}
        </Box>

        {!isMobile && (
          <Paper elevation={0} sx={{ border: `1px solid ${tokens.border}`, borderRadius: 2, p: 2.5, position: 'sticky', top: 88, backgroundColor: '#fff' }}>
            {receipt}
          </Paper>
        )}
      </Box>

      {isMobile && (
        <Box
          sx={{
            position: 'fixed', left: 0, right: 0, bottom: 62, zIndex: 1150, backgroundColor: '#fff',
            borderTop: `1px solid ${tokens.border}`, px: 2, py: 1.25, pb: 'calc(10px + env(safe-area-inset-bottom))',
            display: 'flex', alignItems: 'center', gap: 1.5, boxShadow: '0 -6px 20px rgba(28,25,23,0.06)',
          }}
        >
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>{lines.reduce((s, l) => s + l.qty, 0)} {lines.reduce((s, l) => s + l.qty, 0) === 1 ? 'item' : 'items'} · {customer?.name ?? 'Walk-in'}</Typography>
            <Typography className="tnum" sx={{ fontSize: 21, fontWeight: 700, lineHeight: 1.2 }}>{NPR(totals.total)}</Typography>
          </Box>
          <Button variant="outlined" size="small" onClick={() => setBillSheet(true)} sx={{ minHeight: 44 }}>Bill</Button>
          <Button variant="contained" onClick={() => setBillSheet(true)} disabled={!lines.length} sx={{ minHeight: 44, px: 3 }}>Pay</Button>
        </Box>
      )}

      <Box sx={{ height: 96, display: { xs: 'block', md: 'none' } }} />

      <Dialog open={billSheet} onClose={() => setBillSheet(false)} fullWidth maxWidth="sm" PaperProps={{ sx: { position: 'fixed', bottom: 0, m: 0, width: '100%', maxWidth: '100%', borderRadius: '16px 16px 0 0' } }}>
        <DialogContent sx={{ p: 2.5, pb: 1 }}>
          <Box sx={{ width: 36, height: 4, borderRadius: 2, backgroundColor: tokens.borderStrong, mx: 'auto', mb: 2 }} />
          {receipt}
        </DialogContent>
      </Dialog>

      <Dialog open={payDialog === 'cash'} onClose={() => !busy && setPayDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 20, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Cash payment
          <IconButton size="small" onClick={() => setPayDialog(null)} aria-label="Close"><CloseOutlined /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Total to collect</Typography>
          <Typography className="tnum" sx={{ fontSize: 30, fontWeight: 700, mb: 2 }}>{NPR(totals.total)}</Typography>
          <TextField
            fullWidth
            label="Amount received"
            value={received}
            onChange={(e) => setReceived(e.target.value.replace(/[^0-9]/g, ''))}
            inputProps={{ inputMode: 'numeric', style: { fontSize: 22, fontWeight: 600 } }}
            autoFocus
          />
          <Box sx={{ display: 'flex', gap: 1, mt: 1.25, flexWrap: 'wrap' }}>
            {[...new Set([totals.total, Math.ceil(totals.total / 50) * 50, Math.ceil(totals.total / 100) * 100, 1000, 2000])]
              .filter((v) => v >= totals.total)
              .slice(0, 4)
              .map((amount) => (
                <Chip key={amount} label={NPR(amount)} onClick={() => setReceived(String(amount))} variant={Number(received) === amount ? 'filled' : 'outlined'} sx={{ backgroundColor: Number(received) === amount ? tokens.greenTint : '#fff', color: Number(received) === amount ? tokens.green : tokens.ink, borderColor: tokens.borderStrong }} />
              ))}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, mt: 2 }}>
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((key) => (
              <Button key={key} variant="outlined" onClick={() => setReceived((v) => (v === '0' ? key : `${v}${key}`))} sx={{ minHeight: 52, fontSize: 18, fontWeight: 600 }}>
                {key}
              </Button>
            ))}
            <Button variant="outlined" onClick={() => setReceived((v) => v.slice(0, -1))} aria-label="Delete last digit" sx={{ minHeight: 52 }}>
              <BackspaceOutlined />
            </Button>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2, p: 2, backgroundColor: totals.total > Number(received || 0) ? tokens.marigoldTint : tokens.greenTint, borderRadius: 1 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, color: totals.total > Number(received || 0) ? tokens.marigoldDark : tokens.green }}>
              {totals.total > Number(received || 0) ? 'Still to collect' : 'Change to return'}
            </Typography>
            <Typography className="tnum" sx={{ fontSize: 24, fontWeight: 700 }}>
              {NPR(Math.abs(Number(received || 0) - totals.total))}
            </Typography>
          </Box>
          {error && <Typography sx={{ fontSize: 14, color: tokens.danger, mt: 1.5 }}>{error}</Typography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setPayDialog(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={() => pay('cash')} disabled={busy || Number(received || 0) < totals.total}>
            {busy ? 'Saving…' : 'Take payment'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={payDialog === 'qr'} onClose={() => !busy && setPayDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 20, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          QR payment
          <IconButton size="small" onClick={() => setPayDialog(null)} aria-label="Close"><CloseOutlined /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Ask the customer to scan this and pay</Typography>
          <Typography className="tnum" sx={{ fontSize: 30, fontWeight: 700, mb: 2 }}>{NPR(totals.total)}</Typography>
          <Box sx={{ display: 'grid', placeItems: 'center', border: `1px solid ${tokens.border}`, borderRadius: 1, p: 2, backgroundColor: '#fff' }}>
            <PseudoQR seed={totals.total + 7} />
            <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5 }}>Demo QR · no live payment gateway</Typography>
          </Box>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>
            When the payment shows in your Fonepay, eSewa or bank app, tap the button below. The bill is marked paid by QR.
          </Typography>
          {error && <Typography sx={{ fontSize: 14, color: tokens.danger, mt: 1.5 }}>{error}</Typography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setPayDialog(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={() => pay('qr')} disabled={busy} startIcon={<CheckOutlined />}>
            {busy ? 'Saving…' : 'Payment received'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={payDialog === 'credit'} onClose={() => !busy && setPayDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 20, fontWeight: 600, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Credit (Udharo)
          <IconButton size="small" onClick={() => setPayDialog(null)} aria-label="Close"><CloseOutlined /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>Record this bill against a customer. The amount goes to their credit.</Typography>
          <Typography className="tnum" sx={{ fontSize: 30, fontWeight: 700, my: 1 }}>{NPR(totals.total)}</Typography>
          <Autocomplete
            options={customers ?? []}
            value={customer}
            onChange={(_, v) => setCustomerId(v?.id ?? null)}
            getOptionLabel={(o: any) => `${o.name}${o.phone ? ` · ${o.phone}` : ''}`}
            renderInput={(params) => <TextField {...params} label="Customer" placeholder="Search by name or phone" autoFocus />}
            renderOption={(props, option: any) => (
              <Box component="li" {...props} key={option.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <span>{option.name}</span>
                <span style={{ color: tokens.muted, fontSize: 14 }}>{option.credit_due > 0 ? `Owes ${NPR(option.credit_due)}` : option.phone}</span>
              </Box>
            )}
          />
          {customer && customer.credit_due > 0 && (
            <Box sx={{ mt: 1.5, p: 1.5, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: tokens.paper }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                {customer.name} already owes {NPR(customer.credit_due)}. This bill will make it {NPR(customer.credit_due + totals.total)}.
              </Typography>
            </Box>
          )}
          {!customers?.length && (
            <Button sx={{ mt: 1 }} onClick={() => navigate('/customers')} startIcon={<PersonOutlineOutlined />}>Add a customer first</Button>
          )}
          {error && <Typography sx={{ fontSize: 14, color: tokens.danger, mt: 1.5 }}>{error}</Typography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setPayDialog(null)} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={() => pay('credit')} disabled={busy || !customerId}>
            {busy ? 'Saving…' : 'Give on credit'}
          </Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

function PseudoQR({ seed }: { seed: number }) {
  const size = 21;
  const cells: React.ReactNode[] = [];
  let value = seed * 2654435761 % 4294967296;
  const rand = () => {
    value = (value * 1103515245 + 12345) % 2147483648;
    return value / 2147483648;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const finder = (x < 7 && y < 7) || (x > size - 8 && y < 7) || (x < 7 && y > size - 8);
      let filled = false;
      if (finder) {
        const fx = x > size - 8 ? x - (size - 7) : x;
        const fy = y > size - 8 ? y - (size - 7) : y;
        filled = fx === 0 || fy === 0 || fx === 6 || fy === 6 || (fx >= 2 && fx <= 4 && fy >= 2 && fy <= 4);
      } else {
        filled = rand() > 0.52;
      }
      if (filled) cells.push(<rect key={`${x}-${y}`} x={x * 8} y={y * 8} width={8} height={8} fill={tokens.ink} />);
    }
  }
  return (
    <svg width={168} height={168} viewBox={`0 0 ${size * 8} ${size * 8}`} aria-label="Demo payment QR code" role="img">
      {cells}
    </svg>
  );
}
