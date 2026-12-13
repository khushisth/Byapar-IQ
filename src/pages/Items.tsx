import React, { useMemo, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, TextField,
  ToggleButton, ToggleButtonGroup, Typography, useMediaQuery,
} from '@mui/material';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { NPR, number, dateLabel } from '../lib/format';
import {
  ConfirmDialog, DemoNote, EmptyState, ErrorState, LoadingState, Page, Panel, PageTabs, SectionHeader,
  SummaryBand, Tag, EstimateTag,
} from '../components/ui';
import { tokens } from '../theme';

export function ItemsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const isMobile = useMediaQuery('(max-width:899px)');
  const { meta, businessType, settings, toast } = useApp();
  const { data: products, loading, error, reload } = useApi<any[]>('/products', [businessType]);
  const { data: categories, reload: reloadCategories } = useApi<any[]>('/categories', [businessType]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<number | 'all'>('all');
  const [adjust, setAdjust] = useState<any>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'set'>('add');
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [newCategory, setNewCategory] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [deleteItem, setDeleteItem] = useState<any>(null);
  const [deleteCategory, setDeleteCategory] = useState<any>(null);

  const tab =
    location.pathname === '/stock'
      ? params.get('low') === '1'
        ? 'low'
        : 'stock'
      : location.pathname === '/categories'
        ? 'categories'
        : params.get('tab') ?? 'items';

  const setTab = (next: string) => {
    if (next === 'items') navigate('/items');
    else if (next === 'stock') navigate('/stock');
    else if (next === 'low') navigate('/stock?low=1');
    else navigate('/categories');
  };

  const list = useMemo(() => {
    const items = products ?? [];
    return items.filter((p) => {
      const inQuery = !query.trim() || p.name.toLowerCase().includes(query.toLowerCase()) || String(p.barcode ?? '').includes(query);
      const inCategory = category === 'all' || p.category_id === category;
      return inQuery && inCategory;
    });
  }, [products, query, category]);

  const lowItems = useMemo(() => (products ?? []).filter((p) => p.stock <= p.low_stock).sort((a, b) => a.stock - b.stock), [products]);
  const stockValue = (products ?? []).reduce((s, p) => s + p.stock * p.cost, 0);
  const outItems = (products ?? []).filter((p) => p.stock <= 0);
  const cover = (p: any) => (p.sold30 > 0 ? p.stock / (p.sold30 / 30) : null);

  const adjustStock = async () => {
    if (!adjust) return;
    try {
      await api(`/products/${adjust.id}/adjust`, {
        method: 'POST',
        body: { mode: adjustMode, qty: Number(adjustQty || 0), reason: adjustReason || (adjustMode === 'set' ? 'Stock count' : 'Stock added') },
      });
      toast(adjustMode === 'set' ? `Stock set to ${number(Number(adjustQty || 0))} for ${adjust.name}.` : `${number(Number(adjustQty || 0))} added to ${adjust.name}.`);
      setAdjust(null);
      setAdjustQty('');
      setAdjustReason('');
      reload();
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    }
  };

  const addCategory = async () => {
    if (!categoryName.trim()) return;
    try {
      await api('/categories', { method: 'POST', body: { name: categoryName } });
      setCategoryName('');
      setNewCategory(false);
      reloadCategories();
      toast('Group added.');
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    }
  };

  return (
    <Page
      title={meta.itemsWord}
      eyebrow={`${settings?.business_name} · ${meta.groupWord.toLowerCase()}, prices and stock`}
      subtitle={
        tab === 'stock'
          ? 'What is on the shelf, what it is worth, and how many days it will last at the current pace.'
          : tab === 'low'
            ? 'Items at or below their reorder level. Order before the shelf is empty.'
            : tab === 'categories'
              ? `Groups make the billing screen faster. A ${meta.short.toLowerCase()} shop usually needs four to six.`
              : `Every ${meta.itemWord} you sell, with its price and how many are left.`
      }
      actions={
        <>
          <DemoNote />
          {tab === 'categories' ? (
            <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setNewCategory(true)}>New group</Button>
          ) : (
            <Button variant="contained" startIcon={<AddOutlined />} onClick={() => navigate('/items/new')}>Add {meta.itemWord}</Button>
          )}
        </>
      }
    >
      <PageTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'items', label: meta.itemsWord },
          { value: 'stock', label: 'Stock' },
          { value: 'low', label: 'Low stock', badge: lowItems.length },
          { value: 'categories', label: meta.groupWord },
        ]}
      />

      {loading && !products && <LoadingState rows={7} label={`Loading ${meta.itemsWord.toLowerCase()}`} />}
      {error && !products && <ErrorState message={error} onRetry={reload} />}

      {(tab === 'items' || tab === 'stock' || tab === 'low') && products && (
        <>
          {tab === 'stock' && (
            <Box sx={{ mb: 2.5 }}>
              <SummaryBand
                items={[
                  { label: 'Items on the list', value: number(products.length) },
                  { label: 'Stock value at cost', value: NPR(stockValue), note: 'What you paid for what is on the shelf' },
                  { label: 'Low stock', value: number(lowItems.length), note: lowItems.length ? 'At or below reorder level' : 'All above reorder level' },
                  { label: 'Out of stock', value: number(outItems.length), note: outItems.length ? 'Not sellable today' : 'Nothing empty' },
                ]}
              />
            </Box>
          )}

          {tab !== 'low' && (
            <Panel pad={0} sx={{ mb: 2.5 }}>
              <Box sx={{ p: 2, display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <TextField
                  size="small"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${meta.itemsWord.toLowerCase()} or barcode`}
                  sx={{ width: { xs: '100%', sm: 280 } }}
                  InputProps={{ startAdornment: <SearchOutlined sx={{ fontSize: 19, color: tokens.muted, mr: 1 }} /> }}
                />
                <TextField size="small" select value={category} onChange={(e) => setCategory(e.target.value as any)} sx={{ width: 190 }} label={meta.groupWord}>
                  <MenuItem value="all">All {meta.groupWord.toLowerCase()}</MenuItem>
                  {(categories ?? []).map((c: any) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
                <Box sx={{ flex: 1 }} />
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{list.length} shown</Typography>
              </Box>
            </Panel>
          )}

          <Panel pad={0}>
            <Box sx={{ overflowX: 'auto' }}>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                <Box component="thead">
                  <Box component="tr">
                    {(tab === 'stock' ? ['Item', 'Group', 'In stock', 'Reorder at', 'Sold / day', 'Cover', 'Value', ''] : ['Item', 'Group', 'Price', 'In stock', 'Sold in 30 days', 'Status', '']).map((h, i) => (
                      <Box component="th" key={h + i} sx={{ textAlign: i > 1 ? 'right' : 'left', fontSize: 14, fontWeight: 600, color: tokens.muted, px: 2.5, py: 1.25, borderBottom: `1px solid ${tokens.border}`, whiteSpace: 'nowrap' }}>{h}</Box>
                    ))}
                  </Box>
                </Box>
                <Box component="tbody">
                  {(tab === 'low' ? lowItems : list).map((p: any) => {
                    const days = cover(p);
                    return (
                      <Box
                        component="tr"
                        key={p.id}
                        sx={{ cursor: 'pointer', '&:hover': { backgroundColor: '#FCFAF6' }, '& td': { px: 2.5, py: 1.5, borderBottom: `1px solid ${tokens.border}`, fontSize: 15 } }}
                        onClick={() => navigate(`/items/${p.id}`)}
                      >
                        <Box component="td">
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            {p.image ? (
                              <Box component="img" src={p.image} alt="" sx={{ width: 36, height: 36, borderRadius: 1, objectFit: 'cover', border: `1px solid ${tokens.border}` }} />
                            ) : null}
                            <Box>
                              <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{p.name}</Typography>
                              {p.expiry && <Typography sx={{ fontSize: 14, color: tokens.muted }}>Expires {dateLabel(p.expiry)}</Typography>}
                            </Box>
                          </Box>
                        </Box>
                        <Box component="td" sx={{ color: tokens.muted, textAlign: 'left' }}>{p.category_name ?? '-'}</Box>
                        <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 600 }}>{NPR(p.price)}</Box>
                        <Box component="td" className="tnum" sx={{ textAlign: 'right', color: p.low ? tokens.warning : tokens.ink, fontWeight: p.low ? 600 : 400 }}>
                          {number(p.stock)} <Box component="span" sx={{ color: tokens.muted, fontWeight: 400 }}>{p.unit}</Box>
                        </Box>
                        {tab === 'stock' ? (
                          <>
                            <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{number(p.low_stock)}</Box>
                            <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{number((p.sold30 ?? 0) / 30, 1)}</Box>
                            <Box component="td" className="tnum" sx={{ textAlign: 'right', fontWeight: 500, color: days !== null && days < 4 ? tokens.warning : tokens.ink }}>{days === null ? '-' : `${number(days, 0)} d`}</Box>
                            <Box component="td" className="tnum" sx={{ textAlign: 'right' }}>{NPR(p.stock * p.cost)}</Box>
                          </>
                        ) : (
                          <>
                            <Box component="td" className="tnum" sx={{ textAlign: 'right', color: tokens.muted }}>{number(p.sold30 ?? 0)}</Box>
                            <Box component="td" sx={{ textAlign: 'right' }}>
                              {p.stock <= 0 ? <Tag label="Out of stock" tone="danger" icon={<WarningAmberOutlined sx={{ fontSize: 14 }} />} />
                                : p.low ? <Tag label="Low" tone="warning" icon={<WarningAmberOutlined sx={{ fontSize: 14 }} />} />
                                  : <Tag label="In stock" tone="success" />}
                            </Box>
                          </>
                        )}
                        <Box component="td" sx={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                          {tab === 'stock' || tab === 'low' ? (
                            <Button size="small" startIcon={<TuneOutlined />} onClick={() => { setAdjust(p); setAdjustMode('add'); setAdjustQty(''); setAdjustReason(''); }}>Adjust</Button>
                          ) : (
                            <IconButton size="small" aria-label={`Edit ${p.name}`} onClick={() => navigate(`/items/${p.id}/edit`)}><EditOutlined fontSize="small" /></IconButton>
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Box>
            {((tab === 'low' ? lowItems : list).length === 0) && (
              <EmptyState
                title={tab === 'low' ? 'Nothing is running low' : 'No items here yet'}
                body={tab === 'low' ? 'Every item is above its reorder level. Check back after a busy week.' : `Add your first ${meta.itemWord}, or import a list from your old bill book.`}
                action={tab === 'low' ? { label: 'See all items', onClick: () => setTab('items') } : { label: `Add ${meta.itemWord}`, onClick: () => navigate('/items/new') }}
              />
            )}
          </Panel>
          {tab !== 'low' && (
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 2, flexWrap: 'wrap', gap: 1 }}>
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                Stock value is calculated at cost, not at selling price. Cover is stock divided by the average daily sales of the last 30 days.
              </Typography>
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>{EstimateTag()} Cover uses your own sales history.</Typography>
            </Box>
          )}
        </>
      )}

      {tab === 'categories' && (
        <Panel pad={0}>
          {(categories ?? []).map((c: any, i: number) => (
            <Box key={c.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 3, py: 2, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}` }}>
              <Box>
                <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{c.name}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{c.items} {c.items === 1 ? meta.itemWord : meta.itemsWord.toLowerCase()}</Typography>
              </Box>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Button size="small" onClick={() => { setCategory(c.id); setTab('items'); }}>View</Button>
                <IconButton size="small" aria-label={`Delete ${c.name}`} onClick={() => setDeleteCategory(c)}><DeleteOutlineOutlined fontSize="small" /></IconButton>
              </Box>
            </Box>
          ))}
          {!categories?.length && (
            <EmptyState
              title="No groups yet"
              body="Groups make the billing grid quicker to scan. Start with three or four."
              action={{ label: 'New group', onClick: () => setNewCategory(true) }}
            />
          )}
        </Panel>
      )}

      <Dialog open={!!adjust} onClose={() => setAdjust(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Adjust stock</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mb: 2 }}>{adjust?.name} · currently {number(adjust?.stock)} {adjust?.unit}</Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            fullWidth
            value={adjustMode}
            onChange={(_, v) => v && setAdjustMode(v)}
            sx={{ mb: 2, '& .MuiToggleButton-root': { minHeight: 44, fontSize: 15, borderColor: tokens.borderStrong } }}
          >
            <ToggleButton value="add">Add or remove</ToggleButton>
            <ToggleButton value="set">Set exact count</ToggleButton>
          </ToggleButtonGroup>
          <TextField fullWidth label={adjustMode === 'set' ? 'New count' : 'Quantity (+ or −)'} value={adjustQty} onChange={(e) => setAdjustQty(e.target.value.replace(/[^0-9.-]/g, ''))} autoFocus inputProps={{ inputMode: 'decimal' }} helperText={adjustMode === 'add' ? 'Use a minus sign for damage or theft.' : 'Use after a physical count.'} />
          <TextField fullWidth label="Reason (optional)" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} sx={{ mt: 2 }} placeholder="Damaged packet, stock count, sample given…" />
          <Box sx={{ mt: 2, p: 1.5, backgroundColor: tokens.paper, borderRadius: 1, display: 'flex', gap: 1 }}>
            <InfoOutlined sx={{ fontSize: 18, color: tokens.muted }} />
            <Typography sx={{ fontSize: 14, color: tokens.muted }}>This changes stock only. It does not create a purchase or a sale.</Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setAdjust(null)}>Cancel</Button>
          <Button variant="contained" onClick={adjustStock} disabled={!adjustQty}>Update stock</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={newCategory} onClose={() => setNewCategory(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>New {meta.groupWord.toLowerCase().replace(/s$/, '')}</DialogTitle>
        <DialogContent>
          <TextField fullWidth label="Name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} autoFocus placeholder={businessType === 'pharmacy' ? 'Tablets' : businessType === 'cafe' ? 'Coffee' : 'Snacks'} />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setNewCategory(false)}>Cancel</Button>
          <Button variant="contained" onClick={addCategory}>Add group</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deleteCategory}
        title={`Delete ${deleteCategory?.name ?? 'group'}?`}
        body={deleteCategory?.items ? `This group still has ${deleteCategory.items} items. Move them first.` : 'The group will be removed. Items stay in your list.'}
        confirmLabel={deleteCategory?.items ? 'Close' : 'Delete group'}
        tone="danger"
        onClose={() => setDeleteCategory(null)}
        onConfirm={async () => {
          if (deleteCategory?.items) { setDeleteCategory(null); return; }
          try {
            await api(`/categories/${deleteCategory.id}`, { method: 'DELETE' });
            setDeleteCategory(null);
            reloadCategories();
            toast('Group deleted.');
          } catch (e: any) {
            toast(e.message, { tone: 'danger' });
          }
        }}
      />

      <Box sx={{ mt: 3, display: 'flex', gap: 1 }}>
        <Button variant="outlined" startIcon={<LocalShippingOutlined />} onClick={() => navigate('/purchases/new')}>New purchase</Button>
        {isMobile && <Button onClick={() => setTab('stock')}>Stock overview</Button>}
      </Box>
    </Page>
  );
}
