import React, { useMemo, useState } from 'react';
import {
  Autocomplete, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem,
  TextField, Typography,
} from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, dateLabel, number, timeLabel } from '../lib/format';
import {
  BackLink, ConfirmDialog, DemoNote, EmptyState, ErrorState, LoadingState, Page, PageTabs, Panel, SectionHeader,
  SummaryBand, Tag, SmartButtonRow,
} from '../components/ui';
import { tokens } from '../theme';

const PURCHASE_STATUS: Record<string, { label: string; tone: 'success' | 'warning' }> = {
  received: { label: 'Received', tone: 'success' },
  partial: { label: 'Part paid', tone: 'warning' },
};

export function PurchasesPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { businessType } = useApp();
  const tab = params.get('tab') === 'suppliers' ? 'suppliers' : 'purchases';
  const { data: purchases, loading, error, reload } = useApi<any[]>('/purchases', [businessType]);
  const { data: suppliers } = useApi<any[]>('/suppliers', [businessType]);
  const [openPurchase, setOpenPurchase] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [newSupplier, setNewSupplier] = useState(false);
  const [supplierForm, setSupplierForm] = useState({ name: '', phone: '', address: '' });
  const [deleteSupplier, setDeleteSupplier] = useState<any>(null);

  const totalPurchases = (purchases ?? []).reduce((s, p) => s + p.total, 0);
  const unpaid = (suppliers ?? []).reduce((s, sup) => s + Math.max(0, sup.balance), 0);

  const openDetail = async (purchase: any) => {
    setOpenPurchase(purchase);
    try {
      setDetail(await api(`/purchases/${purchase.id}`));
    } catch {
      setDetail(null);
    }
  };

  const saveSupplier = async () => {
    if (!supplierForm.name.trim()) return;
    await api('/suppliers', { method: 'POST', body: supplierForm });
    setNewSupplier(false);
    setSupplierForm({ name: '', phone: '', address: '' });
    reload();
    window.dispatchEvent(new Event('byapariq:suppliers-changed'));
  };

  return (
    <Page
      title="Purchases"
      eyebrow="Stock coming in"
      subtitle="Every restock, what it cost, and which suppliers are still owed money."
      actions={
        <>
          <DemoNote />
          {tab === 'suppliers' ? (
            <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setNewSupplier(true)}>Add supplier</Button>
          ) : (
            <Button variant="contained" startIcon={<LocalShippingOutlined />} onClick={() => navigate('/purchases/new')}>New purchase</Button>
          )}
        </>
      }
    >
      <PageTabs
        value={tab}
        onChange={(v) => setParams(v === 'suppliers' ? { tab: 'suppliers' } : {})}
        tabs={[
          { value: 'purchases', label: 'Purchases' },
          { value: 'suppliers', label: 'Suppliers' },
        ]}
      />

      {tab === 'purchases' && (
        <>
          <SummaryBand
            items={[
              { label: 'Purchases recorded', value: NPR(totalPurchases), note: `${purchases?.length ?? 0} orders` },
              { label: 'Still owed to suppliers', value: NPR(unpaid), note: unpaid ? 'Pay from the supplier page' : 'All settled' },
              { label: 'Suppliers', value: String(suppliers?.length ?? 0), note: 'Active this season' },
            ]}
          />
          <Panel pad={0} sx={{ mt: 2.5 }}>
            {loading && !purchases && <LoadingState rows={6} />}
            {error && !purchases && <ErrorState message={error} onRetry={reload} />}
            {purchases && purchases.length === 0 && (
              <EmptyState
                title="No purchases yet"
                body="Record what you buy from suppliers so stock and cost price stay correct."
                action={{ label: 'New purchase', onClick: () => navigate('/purchases/new') }}
              />
            )}
            {purchases && purchases.length > 0 && (
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                  <Box component="thead">
                    <Box component="tr">
                      {['Order', 'Date', 'Supplier', 'Items', 'Total', 'Paid', 'Status'].map((h, i) => (
                        <Box component="th" key={h} sx={{ textAlign: i > 2 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 2.5, py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>{h}</Box>
                      ))}
                    </Box>
                  </Box>
                  <Box component="tbody">
                    {purchases.map((p) => (
                      <Box component="tr" key={p.id} onClick={() => openDetail(p)} sx={{ cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { px: 2.5, py: 1.6, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}>
                        <Box component="td" sx={{ fontWeight: 600 }}>{p.ref}</Box>
                        <Box component="td" sx={{ color: tokens.muted }}>{dateLabel(p.created_at)}</Box>
                        <Box component="td">{p.supplier_name}</Box>
                        <Box component="td" sx={{ textAlign: 'right', color: tokens.muted }}>{p.item_count}</Box>
                        <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600 }}>{NPR(p.total)}</Box>
                        <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{NPR(p.paid)}</Box>
                        <Box component="td" sx={{ textAlign: 'right' }}>
                          <Tag label={PURCHASE_STATUS[p.status]?.label ?? p.status} tone={PURCHASE_STATUS[p.status]?.tone ?? 'success'} />
                        </Box>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </Box>
            )}
          </Panel>
        </>
      )}

      {tab === 'suppliers' && (
        <>
          <SummaryBand
            items={[
              { label: 'Suppliers', value: String(suppliers?.length ?? 0) },
              { label: 'Bought from them', value: NPR((suppliers ?? []).reduce((s, x) => s + x.purchased, 0)) },
              { label: 'Still to pay', value: NPR(unpaid), note: unpaid ? 'Across all suppliers' : 'Nothing pending' },
            ]}
          />
          <Panel pad={0} sx={{ mt: 2.5 }}>
            {(suppliers ?? []).map((s, i) => (
              <Box key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 2, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{s.name}</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>{s.phone ?? 'No phone'} · {s.purchase_count} orders{s.last_purchase ? ` · last ${dateLabel(s.last_purchase)}` : ''}</Typography>
                </Box>
                <Box sx={{ textAlign: 'right', minWidth: 110 }}>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Balance</Typography>
                  <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600, color: s.balance > 0 ? tokens.warning : tokens.ink }}>{NPR(Math.max(0, s.balance))}</Typography>
                </Box>
                <Button size="small" onClick={() => navigate(`/suppliers/${s.id}`)}>Open</Button>
              </Box>
            ))}
            {!suppliers?.length && <EmptyState title="No suppliers yet" body="Add the shops and distributors you buy from." action={{ label: 'Add supplier', onClick: () => setNewSupplier(true) }} />}
          </Panel>
        </>
      )}

      <Dialog open={!!openPurchase} onClose={() => { setOpenPurchase(null); setDetail(null); }} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>{openPurchase?.ref} · {openPurchase?.supplier_name}</DialogTitle>
        <DialogContent>
          {!detail && <LoadingState rows={3} />}
          {detail && (
            <>
              <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>{dateLabel(detail.created_at)}, {timeLabel(detail.created_at)} · {detail.status === 'received' ? 'Received into stock' : 'Part paid'}</Typography>
              {detail.items.map((it: any) => (
                <Box key={it.id} sx={{ display: 'flex', justifyContent: 'space-between', py: 1.25, borderBottom: `1px solid ${tokens.border}` }}>
                  <Typography sx={{ fontSize: 15 }}>{it.name} <Box component="span" sx={{ color: tokens.muted }}>× {number(it.qty)}</Box></Typography>
                  <Typography className="tnum" sx={{ fontSize: 15 }}>{NPR(it.total)}</Typography>
                </Box>
              ))}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Total</Typography>
                <Typography className="tnum" sx={{ fontSize: 18, fontWeight: 700 }}>{NPR(detail.total)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Paid</Typography>
                <Typography className="tnum" sx={{ fontSize: 14 }}>{NPR(detail.paid)}</Typography>
              </Box>
              {detail.note && <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>Note: {detail.note}</Typography>}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => { setOpenPurchase(null); setDetail(null); }}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={newSupplier} onClose={() => setNewSupplier(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Add supplier</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} autoFocus placeholder="CG Foods Nepal" />
          <TextField fullWidth label="Phone" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} sx={{ mt: 2 }} placeholder="98XXXXXXXX" />
          <TextField fullWidth label="Address (optional)" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} sx={{ mt: 2 }} />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setNewSupplier(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveSupplier}>Add supplier</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

export function NewPurchasePage() {
  const navigate = useNavigate();
  const { meta, businessType, toast } = useApp();
  const { data: suppliers, reload: reloadSuppliers } = useApi<any[]>('/suppliers', [businessType]);
  const { data: products } = useApi<any[]>('/products', [businessType]);
  const [supplierId, setSupplierId] = useState<number | null>(null);
  const [lines, setLines] = useState<{ product: any; qty: number; cost: number }[]>([]);
  const [receive, setReceive] = useState(true);
  const [paid, setPaid] = useState('');
  const [note, setNote] = useState('');
  const [newSupplier, setNewSupplier] = useState(false);
  const [supplierForm, setSupplierForm] = useState({ name: '', phone: '', address: '' });
  const [busy, setBusy] = useState(false);

  const total = lines.reduce((s, l) => s + l.qty * l.cost, 0);
  const supplier = (suppliers ?? []).find((s) => s.id === supplierId);

  const addLine = (product: any) => {
    if (!product) return;
    setLines((prev) => prev.find((l) => l.product.id === product.id)
      ? prev.map((l) => (l.product.id === product.id ? { ...l, qty: l.qty + 1 } : l))
      : [...prev, { product, qty: 1, cost: Number(product.cost) }]);
  };

  const addLowStock = () => {
    const low = (products ?? []).filter((p) => p.stock <= p.low_stock).slice(0, 8);
    low.forEach((p) => addLine(p));
    toast(`${low.length} low-stock items added. Check the quantities.`);
  };

  const save = async () => {
    if (!supplierId) return;
    setBusy(true);
    try {
      await api('/purchases', {
        method: 'POST',
        body: {
          supplierId,
          items: lines.map((l) => ({ productId: l.product.id, qty: l.qty, cost: l.cost })),
          receive,
          paid: Number(paid || 0),
          note,
        },
      });
      toast('Purchase recorded. Stock has been updated.');
      navigate('/purchases');
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
      setBusy(false);
    }
  };

  const createSupplier = async () => {
    if (!supplierForm.name.trim()) return;
    const created = await api<any>('/suppliers', { method: 'POST', body: supplierForm });
    await reloadSuppliers();
    setSupplierId(created.id);
    setNewSupplier(false);
    setSupplierForm({ name: '', phone: '', address: '' });
  };

  return (
    <Page
      eyebrow={<BackLink label="All purchases" onClick={() => navigate('/purchases')} />}
      title="New purchase"
      subtitle="What arrived, what it cost, and how much you paid now."
      actions={<DemoNote />}
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.6fr 1fr' }, gap: 2.5, alignItems: 'start' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Panel>
            <SectionHeader title="Supplier" note="Who delivered this stock." />
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
              <Autocomplete
                fullWidth
                options={suppliers ?? []}
                value={supplier ?? null}
                onChange={(_, v) => setSupplierId(v?.id ?? null)}
                getOptionLabel={(o: any) => o.name}
                renderInput={(params) => <TextField {...params} label="Supplier" placeholder="Search suppliers" />}
              />
              <Button variant="outlined" onClick={() => setNewSupplier(true)} sx={{ minWidth: 48, px: 1.5 }} startIcon={<AddOutlined />}>New</Button>
            </Box>
            {supplier && supplier.balance > 0 && (
              <Typography sx={{ fontSize: 14, color: tokens.warning, mt: 1.25 }}>You already owe {supplier.name} {NPR(supplier.balance)}.</Typography>
            )}
          </Panel>

          <Panel>
            <SectionHeader
              title={`${meta.itemsWord} in this delivery`}
              note="Quantity and cost price per unit."
              action={<Button size="small" onClick={addLowStock} startIcon={<WarningAmberOutlined />}>Add low stock</Button>}
            />
            <Autocomplete
              options={products ?? []}
              onChange={(_, v) => addLine(v)}
              value={null}
              getOptionLabel={(o: any) => `${o.name} · ${o.stock} ${o.unit} left`}
              renderInput={(params) => <TextField {...params} placeholder={`Search ${meta.itemsWord.toLowerCase()} to add`} size="small" />}
              blurOnSelect
              clearOnBlur
            />
            <Box sx={{ mt: 2 }}>
              {lines.map((line, index) => (
                <Box key={line.product.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 80px 110px 90px 40px' }, gap: 1, alignItems: 'center', py: 1.25, borderTop: index === 0 ? `1px solid ${tokens.border}` : `1px solid ${tokens.border}` }}>
                  <Box>
                    <Typography sx={{ fontSize: 15 }}>{line.product.name}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{line.product.stock} {line.product.unit} in stock now</Typography>
                  </Box>
                  <TextField
                    size="small"
                    label="Qty"
                    value={line.qty}
                    onChange={(e) => setLines((prev) => prev.map((l, i) => (i === index ? { ...l, qty: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 } : l)))}
                    inputProps={{ inputMode: 'decimal' }}
                  />
                  <TextField
                    size="small"
                    label="Cost / unit"
                    value={line.cost}
                    onChange={(e) => setLines((prev) => prev.map((l, i) => (i === index ? { ...l, cost: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0 } : l)))}
                    inputProps={{ inputMode: 'decimal' }}
                  />
                  <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600, textAlign: 'right' }}>{NPR(line.qty * line.cost)}</Typography>
                  <IconButton size="small" aria-label={`Remove ${line.product.name}`} onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}>
                    <DeleteOutlineOutlined fontSize="small" />
                  </IconButton>
                </Box>
              ))}
              {!lines.length && (
                <Box sx={{ py: 4, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 0.5 }}>Nothing added yet</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Search above, or add the items that are running low.</Typography>
                </Box>
              )}
            </Box>
          </Panel>

          <Panel>
            <SectionHeader title="Delivery note" note="Optional." />
            <TextField fullWidth multiline minRows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Invoice number from the supplier, transport cost, remarks…" />
          </Panel>
        </Box>

        <Panel sx={{ position: { lg: 'sticky' }, top: 96 }}>
          <SectionHeader title="Summary" />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.75 }}>
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>Items</Typography>
            <Typography sx={{ fontSize: 14 }}>{lines.reduce((s, l) => s + l.qty, 0)}</Typography>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mt: 1, pt: 1.5, borderTop: `1px solid ${tokens.ink}` }}>
            <Typography sx={{ fontSize: 16, fontWeight: 600 }}>Total cost</Typography>
            <Typography className="tnum" sx={{ fontSize: 26, fontWeight: 700 }}>{NPR(total)}</Typography>
          </Box>
          <TextField fullWidth label="Paid now" value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^0-9.]/g, ''))} sx={{ mt: 2 }} InputProps={{ startAdornment: <Box sx={{ color: tokens.muted, mr: 0.75 }}>Rs</Box> }} helperText={`${NPR(Math.max(0, total - Number(paid || 0)))} stays as balance`} />
          <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
            <Chip label="Paid in full" onClick={() => setPaid(String(total))} variant="outlined" sx={{ borderColor: tokens.borderStrong }} />
            <Chip label="Half now" onClick={() => setPaid(String(Math.round(total / 2)))} variant="outlined" sx={{ borderColor: tokens.borderStrong }} />
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
            <input type="checkbox" id="receive" checked={receive} onChange={(e) => setReceive(e.target.checked)} style={{ width: 18, height: 18, accentColor: tokens.green }} />
            <Typography component="label" htmlFor="receive" sx={{ fontSize: 14 }}>Add these quantities to stock now</Typography>
          </Box>
          <Button fullWidth variant="contained" startIcon={<SaveOutlined />} disabled={!supplierId || !lines.length || busy} onClick={save} sx={{ mt: 2.5 }}>
            {busy ? 'Saving…' : 'Save purchase'}
          </Button>
          <Button fullWidth variant="text" onClick={() => navigate('/purchases')} sx={{ mt: 1, color: tokens.muted }}>Cancel</Button>
        </Panel>
      </Box>

      <Dialog open={newSupplier} onClose={() => setNewSupplier(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Add supplier</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" value={supplierForm.name} onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })} autoFocus />
          <TextField fullWidth label="Phone" value={supplierForm.phone} onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })} sx={{ mt: 2 }} />
          <TextField fullWidth label="Address" value={supplierForm.address} onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })} sx={{ mt: 2 }} />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setNewSupplier(false)}>Cancel</Button>
          <Button variant="contained" onClick={createSupplier}>Add</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

export function SupplierDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: supplier, loading, error, reload } = useApi<any>(id ? `/suppliers/${id}` : null, [id]);
  const [payOpen, setPayOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const { toast } = useApp();

  return (
    <Page
      eyebrow={<BackLink label="All suppliers" onClick={() => navigate('/purchases?tab=suppliers')} />}
      title={supplier?.name ?? 'Supplier'}
      subtitle={supplier ? `${supplier.phone ?? 'No phone'} · ${supplier.address ?? 'No address'}` : undefined}
      actions={
        supplier ? (
          <>
            <Button variant="outlined" startIcon={<PhoneOutlined />} href={supplier.phone ? `tel:${supplier.phone}` : undefined}>Call</Button>
            <Button variant="contained" startIcon={<AddOutlined />} onClick={() => navigate('/purchases/new')}>New purchase</Button>
          </>
        ) : undefined
      }
    >
      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {supplier && (
        <>
          <SmartButtonRow items={[
            { label: 'PURCHASE ORDERS', value: number(supplier.purchase_count), note: 'Purchase history', onClick: () => navigate('/purchases') },
            { label: 'ITEMS SUPPLIED', value: number(supplier.items?.length ?? 0), note: 'Products from this supplier', onClick: () => navigate('/items') },
            { label: 'TOTAL PURCHASED', value: NPR(supplier.purchased), note: 'Lifetime purchase value', onClick: () => navigate('/purchases') },
            { label: 'OUTSTANDING', value: NPR(Math.max(0, supplier.balance)), note: 'Supplier balance', onClick: () => setPayOpen(true) },
          ]} />
          <SummaryBand
            items={[
              { label: 'Bought in total', value: NPR(supplier.purchased), note: `${supplier.purchase_count} orders` },
              { label: 'Paid', value: NPR(supplier.paid) },
              { label: 'Balance owed', value: NPR(Math.max(0, supplier.balance)), note: supplier.balance > 0 ? 'Settle when convenient' : 'Nothing pending' },
            ]}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1.4fr 1fr' }, gap: 2.5, mt: 2.5, alignItems: 'start' }}>
            <Panel pad={0}>
              <Box sx={{ p: 3, pb: 1.5 }}><SectionHeader title="Purchase history" /></Box>
              {supplier.purchases.map((p: any, i: number) => (
                <Box key={p.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, px: 3, py: 1.75, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
                  <Box>
                    <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{p.ref}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{dateLabel(p.created_at)} · paid {NPR(p.paid)}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600 }}>{NPR(p.total)}</Typography>
                    <Typography sx={{ fontSize: 14, color: p.status === 'partial' ? tokens.warning : tokens.success }}>{p.status === 'partial' ? 'Balance pending' : 'Settled'}</Typography>
                  </Box>
                </Box>
              ))}
              {!supplier.purchases.length && <EmptyState compact title="No orders yet" body="Record a purchase to start this supplier’s history." action={{ label: 'New purchase', onClick: () => navigate('/purchases/new') }} />}
            </Panel>
            <Panel>
              <SectionHeader title="What you buy from them" note="Most recent first." />
              {supplier.items?.map((it: any) => (
                <Box key={it.name} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.1, borderBottom: `1px solid ${tokens.border}` }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: 14 }}>{it.name}</Typography>
                    <Typography sx={{ fontSize: 14, color: tokens.muted }}>{number(it.qty)} units · last {dateLabel(it.last_at)}</Typography>
                  </Box>
                  <Typography className="tnum" sx={{ fontSize: 14, fontWeight: 500 }}>{NPR(it.value)}</Typography>
                </Box>
              ))}
              {!supplier.items?.length && <Typography sx={{ fontSize: 14, color: tokens.muted }}>No items recorded.</Typography>}
            </Panel>
          </Box>
        </>
      )}
      <Dialog open={payOpen} onClose={() => setPayOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Record payment</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Amount paid" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} autoFocus />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setPayOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => { toast('Supplier payments are recorded with the purchase in this demo.'); setPayOpen(false); }}>Save</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}
