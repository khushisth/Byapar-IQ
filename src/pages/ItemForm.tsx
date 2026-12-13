import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Collapse, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from '@mui/material';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import KeyboardArrowUpOutlined from '@mui/icons-material/KeyboardArrowUpOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR } from '../lib/format';
import { BackLink, ConfirmDialog, DemoNote, ErrorState, InfoLine, LoadingState, Page, Panel, SectionHeader } from '../components/ui';
import { PhotoField } from '../components/PhotoField';
import { tokens } from '../theme';

export function ItemFormPage() {
  const { id } = useParams();
  const editing = !!id;
  const navigate = useNavigate();
  const { meta, businessType, toast } = useApp();
  const { data: product, loading, error } = useApi<any>(editing ? `/products/${id}` : null, [id]);
  const { data: categories, reload: reloadCategories } = useApi<any[]>('/categories', [businessType]);
  const [form, setForm] = useState({
    name: '', price: '', stock: '', cost: '', categoryId: '', unit: 'pcs', lowStock: '5',
    variant: '', expiry: '', barcode: '', image: '',
  });
  const [more, setMore] = useState(editing);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [newCategory, setNewCategory] = useState(false);
  const [categoryName, setCategoryName] = useState('');

  useEffect(() => {
    if (product) {
      setForm({
        name: product.name ?? '',
        price: String(product.price ?? ''),
        stock: String(product.stock ?? ''),
        cost: String(product.cost ?? ''),
        categoryId: product.category_id ? String(product.category_id) : '',
        unit: product.unit ?? 'pcs',
        lowStock: String(product.low_stock ?? 5),
        variant: product.variant ?? '',
        expiry: product.expiry ?? '',
        barcode: product.barcode ?? '',
        image: product.image ?? '',
      });
    }
  }, [product]);

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (!form.name.trim()) {
      setFail(`Give the ${meta.itemWord} a name first.`);
      return;
    }
    setBusy(true);
    setFail('');
    try {
      const body = {
        name: form.name,
        price: Number(form.price || 0),
        stock: Number(form.stock || 0),
        cost: Number(form.cost || 0),
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        unit: form.unit || 'pcs',
        lowStock: Number(form.lowStock || 0),
        variant: form.variant || null,
        expiry: form.expiry || null,
        barcode: form.barcode || null,
        image: form.image || null,
      };
      const saved = editing
        ? await api<any>(`/products/${id}`, { method: 'PATCH', body })
        : await api<any>('/products', { method: 'POST', body });
      toast(editing ? 'Item updated.' : `${saved.name} added.`);
      navigate(`/items/${saved.id}`);
    } catch (e: any) {
      setFail(e.message);
      setBusy(false);
    }
  };

  const addCategory = async () => {
    if (!categoryName.trim()) return;
    const res = await api<any>('/categories', { method: 'POST', body: { name: categoryName } });
    await reloadCategories();
    const created = (res ?? []).find((c: any) => c.name === categoryName);
    if (created) set('categoryId', String(created.id));
    setNewCategory(false);
    setCategoryName('');
    toast('Group added.');
  };

  return (
    <Page
      eyebrow={<BackLink label={`Back to ${meta.itemsWord.toLowerCase()}`} onClick={() => navigate('/items')} />}
      title={editing ? `Edit ${meta.itemWord}` : `Add ${meta.itemWord}`}
      subtitle={editing ? `Changes show on the billing screen straight away.` : `Three things first: name, price and how many you have. Everything else can wait.`}
      actions={<DemoNote />}
    >
      {loading && editing && <LoadingState rows={4} />}
      {error && editing && <ErrorState message={error} />}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1.6fr) minmax(0,1fr)' }, gap: 2.5, alignItems: 'start' }}>
        <Panel>
          {fail && <Alert severity="error" sx={{ mb: 2 }}>{fail}</Alert>}
          <SectionHeader title="The essentials" note="These three appear on the billing grid." />
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25 }}>
            <TextField
              label={`${meta.itemWord[0].toUpperCase()}${meta.itemWord.slice(1)} name`}
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              autoFocus
              fullWidth
              placeholder={meta.addExample}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField
                label={businessType === 'service' ? 'Service charge' : 'Selling price'}
                value={form.price}
                onChange={(e) => set('price', e.target.value.replace(/[^0-9.]/g, ''))}
                InputProps={{ startAdornment: <Box sx={{ color: tokens.muted, mr: 0.75, fontSize: 15 }}>Rs</Box> }}
                inputProps={{ inputMode: 'decimal' }}
                helperText="What the customer pays."
              />
              <TextField
                label={businessType === 'service' ? 'Available slots' : 'How many in stock'}
                value={form.stock}
                onChange={(e) => set('stock', e.target.value.replace(/[^0-9.-]/g, ''))}
                inputProps={{ inputMode: 'decimal' }}
                helperText="Count what is on the shelf today."
              />
            </Box>

            <Button
              variant="text"
              onClick={() => setMore((v) => !v)}
              endIcon={more ? <KeyboardArrowUpOutlined /> : <KeyboardArrowDownOutlined />}
              sx={{ alignSelf: 'flex-start', px: 0.5, color: tokens.muted }}
            >
              More details - cost, group, unit, expiry, photo
            </Button>
            <Collapse in={more}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, pt: 0.5 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  <TextField
                    label="Cost price"
                    value={form.cost}
                    onChange={(e) => set('cost', e.target.value.replace(/[^0-9.]/g, ''))}
                    InputProps={{ startAdornment: <Box sx={{ color: tokens.muted, mr: 0.75, fontSize: 15 }}>Rs</Box> }}
                    inputProps={{ inputMode: 'decimal' }}
                    helperText="Used for profit. Keep it private."
                  />
                  <TextField label="Unit" value={form.unit} onChange={(e) => set('unit', e.target.value)} select helperText={meta.unitHint}>
                    {['pcs', 'kg', 'gm', 'litre', 'ml', 'packet', 'pack', 'bag', 'box', 'strip', 'bottle', 'tube', 'carton', 'sack', 'dozen', 'cup', 'plate', 'bowl', 'glass', 'pot', 'job', 'pair'].map((u) => (
                      <MenuItem key={u} value={u}>{u}</MenuItem>
                    ))}
                  </TextField>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' }, gap: 2, alignItems: 'start' }}>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <TextField label={meta.groupWord.replace(/s$/, '')} value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} select fullWidth>
                      <MenuItem value="">No group</MenuItem>
                      {(categories ?? []).map((c: any) => <MenuItem key={c.id} value={String(c.id)}>{c.name}</MenuItem>)}
                    </TextField>
                    <Button onClick={() => setNewCategory(true)} startIcon={<AddOutlined />} sx={{ minWidth: 48, px: 1.5 }} aria-label="Add group">
                      Group
                    </Button>
                  </Box>
                  <TextField
                    label="Reorder level"
                    value={form.lowStock}
                    onChange={(e) => set('lowStock', e.target.value.replace(/[^0-9.]/g, ''))}
                    inputProps={{ inputMode: 'decimal' }}
                    helperText="Alert below this"
                  />
                  <TextField label="Variant (optional)" value={form.variant} onChange={(e) => set('variant', e.target.value)} placeholder={businessType === 'cafe' ? 'Half / Full' : 'Large'} />
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                  <TextField
                    label="Expiry date (optional)"
                    type="date"
                    value={form.expiry}
                    onChange={(e) => set('expiry', e.target.value)}
                    InputLabelProps={{ shrink: true }}
                    helperText="For medicines, food and dairy."
                  />
                  <TextField label="Barcode (optional)" value={form.barcode} onChange={(e) => set('barcode', e.target.value)} placeholder="8901234567890" helperText="Scan or type the number on the packet." />
                </Box>
                <PhotoField value={form.image} onChange={(v) => set('image', v ?? '')} />
                <InfoLine>
                  Stock is what you have right now. When a supplier delivers more, record it under Purchases so your cost and stock history stay correct.
                </InfoLine>
              </Box>
            </Collapse>
          </Box>

          <Box sx={{ display: 'flex', gap: 1.5, mt: 3.5, pt: 2.5, borderTop: `1px solid ${tokens.border}`, flexWrap: 'wrap' }}>
            <Button variant="contained" startIcon={<SaveOutlined />} onClick={save} disabled={busy} sx={{ minWidth: 170 }}>
              {busy ? 'Saving…' : editing ? 'Save changes' : `Add ${meta.itemWord}`}
            </Button>
            <Button variant="text" onClick={() => navigate('/items')} sx={{ color: tokens.muted }}>Cancel</Button>
            {editing && (
              <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
                <Button startIcon={<DeleteOutlineOutlined />} onClick={() => setDeleteOpen(true)} sx={{ color: tokens.danger }}>Delete</Button>
              </Box>
            )}
          </Box>
        </Panel>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Panel pad={2.5}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 1.5 }}>How the bill will read</Typography>
            <Box sx={{ border: `1px dashed ${tokens.borderStrong}`, borderRadius: 1, p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{form.name || meta.addExample}</Typography>
                <Typography className="tnum" sx={{ fontSize: 15, fontWeight: 600 }}>{NPR(Number(form.price || 0))}</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>Qty 1 · {form.unit}</Typography>
                <Typography className="tnum" sx={{ fontSize: 14, color: tokens.muted }}>{NPR(Number(form.price || 0))}</Typography>
              </Box>
            </Box>
            {Number(form.cost) > 0 && Number(form.price) > 0 && (
              <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5 }}>
                Margin {NPR(Number(form.price) - Number(form.cost))} per {form.unit} ({Math.round(((Number(form.price) - Number(form.cost)) / Number(form.price)) * 100)}%).
              </Typography>
            )}
          </Panel>
          <Panel pad={2.5}>
            <Typography sx={{ fontSize: 15, fontWeight: 600, mb: 1 }}>Keep it simple</Typography>
            <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.6 }}>
              A name your staff will recognise beats a formal description. “Wai Wai 75g” is easier to find in a hurry than “Instant noodles chicken flavour 75 gram pack”.
            </Typography>
          </Panel>
        </Box>
      </Box>

      <Dialog open={newCategory} onClose={() => setNewCategory(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>New {meta.groupWord.replace(/s$/, '').toLowerCase()}</DialogTitle>
        <DialogContent>
          <TextField fullWidth autoFocus label="Name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setNewCategory(false)}>Cancel</Button>
          <Button variant="contained" onClick={addCategory}>Add</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={deleteOpen}
        title={`Delete ${form.name || 'this item'}?`}
        body="Past bills keep their record. The item disappears from the billing grid and stock list."
        confirmLabel="Delete item"
        tone="danger"
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          await api(`/products/${id}`, { method: 'DELETE' });
          toast('Item deleted.');
          navigate('/items');
        }}
      />
    </Page>
  );
}
