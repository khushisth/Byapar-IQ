import React, { useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import SendOutlined from '@mui/icons-material/SendOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutlined';
import Facebook from '@mui/icons-material/Facebook';
import Instagram from '@mui/icons-material/Instagram';
import MusicNoteOutlined from '@mui/icons-material/MusicNoteOutlined';
import { useApp } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { dateLabel, dateTimeLabel, todayISO } from '../lib/format';
import { BrandMark, Wordmark } from '../components/Brand';
import {
  DemoNote, EmptyState, ErrorState, LoadingState, Page, PageTabs, Panel, SectionHeader, Tag, EstimateTag,
} from '../components/ui';
import { tokens } from '../theme';

const PLATFORMS = ['Facebook', 'Instagram', 'TikTok'];
const TONES = ['Friendly', 'Warm', 'Formal', 'Festive'];

const platformIcon = (p: string) =>
  p === 'Facebook' ? <Facebook sx={{ fontSize: 18, color: '#1877F2' }} /> : p === 'Instagram' ? <Instagram sx={{ fontSize: 18, color: '#C13584' }} /> : <MusicNoteOutlined sx={{ fontSize: 18 }} />;

export function MarketingPage() {
  const { settings, businessType, toast } = useApp();
  const [tab, setTab] = useState('draft');
  const { data: posts, loading, error, reload } = useApi<any[]>('/marketing/posts', [businessType]);
  const { data: accounts, reload: reloadAccounts } = useApi<any[]>('/marketing/accounts', [businessType]);
  const [platform, setPlatform] = useState('Facebook');
  const [tone, setTone] = useState('Friendly');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState(`${todayISO()}T18:00`);

  const published = (posts ?? []).filter((p) => p.status === 'published');
  const scheduled = (posts ?? []).filter((p) => p.status === 'scheduled');
  const drafts = (posts ?? []).filter((p) => p.status === 'draft');

  const draft = async () => {
    setBusy(true);
    try {
      const res = await api<any>('/marketing/draft', { method: 'POST', body: { platform, tone } });
      setBody(res.body);
    } finally {
      setBusy(false);
    }
  };

  const save = async (status: string, scheduledAt?: string) => {
    if (!body.trim()) return;
    setBusy(true);
    try {
      await api('/marketing/posts', { method: 'POST', body: { platform, tone, body, status, scheduledAt } });
      toast(status === 'scheduled' ? `Post scheduled for ${dateLabel(scheduledAt ?? '')}.` : status === 'published' ? 'Post marked as published.' : 'Draft saved.');
      setScheduleOpen(false);
      setBody('');
      reload();
    } catch (e: any) {
      toast(e.message, { tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const connect = async (p: string) => {
    await api('/marketing/accounts', { method: 'POST', body: { platform: p } });
    reloadAccounts();
    toast(`${p} connection requested. Approval usually takes a day in a real shop.`);
  };

  const approve = async (account: any) => {
    await api(`/marketing/accounts/${account.id}`, { method: 'PATCH', body: { status: 'connected', handle: `@${String(settings?.business_name ?? 'shop').toLowerCase().replace(/[^a-z0-9]+/g, '')}` } });
    reloadAccounts();
    toast(`${account.platform} connected. You can post from here now.`);
  };

  return (
    <Page
      title="Marketing"
      eyebrow="Posts in your own words"
      subtitle="Draft a post from what actually happened in your shop, keep a calendar, and see what went out."
      actions={<DemoNote />}
    >
      <PageTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'draft', label: 'Draft' },
          { value: 'calendar', label: 'Calendar' },
          { value: 'history', label: 'History' },
          { value: 'accounts', label: 'Accounts' },
        ]}
      />

      {tab === 'draft' && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0,1fr) 380px' }, gap: 2.5, alignItems: 'start' }}>
          <Panel>
            <SectionHeader title="Write a post" note="Pick where it goes and how it should sound." />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 2 }}>
              <TextField select label="Platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
                {PLATFORMS.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
              </TextField>
              <TextField select label="Tone" value={tone} onChange={(e) => setTone(e.target.value)}>
                {TONES.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
              </TextField>
            </Box>
            <TextField
              fullWidth
              multiline
              minRows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write here, or start from a draft built from your own sales."
              helperText={`${body.length} characters · ${platform === 'Instagram' ? 'Instagram captions work best under 2,200' : 'Short posts are read more'}`}
            />
            <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
              <Button variant="outlined" onClick={draft} disabled={busy} startIcon={<EditOutlined />}>
                {busy ? 'Writing…' : body ? 'Start again from my data' : 'Start from my data'}
              </Button>
              <Button variant="contained" onClick={() => save('draft')} disabled={!body.trim() || busy}>Save draft</Button>
              <Button variant="outlined" startIcon={<ScheduleOutlined />} onClick={() => setScheduleOpen(true)} disabled={!body.trim()}>Schedule</Button>
              <Button startIcon={<SendOutlined />} onClick={() => save('published')} disabled={!body.trim() || busy}>Mark posted</Button>
            </Box>
            <Box sx={{ mt: 2.5, pt: 2, borderTop: `1px solid ${tokens.border}`, display: 'flex', gap: 1.5 }}>
              <EstimateTag />
              <Typography sx={{ fontSize: 14, color: tokens.muted }}>
                Drafts use your top-selling item and its price. Nothing is posted automatically; you always edit first.
              </Typography>
            </Box>
          </Panel>

          <Panel>
            <SectionHeader title="Preview" note={`${platform} · ${tone}`} />
            <Box sx={{ border: `1px solid ${tokens.border}`, borderRadius: 1.5, overflow: 'hidden' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.75, borderBottom: `1px solid ${tokens.border}` }}>
                <BrandMark size={32} />
                <Box>
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{settings?.business_name}</Typography>
                  <Typography sx={{ fontSize: 14, color: tokens.muted }}>Sponsored · Kathmandu</Typography>
                </Box>
              </Box>
              <Box sx={{ p: 2, minHeight: 180 }}>
                <Typography sx={{ fontSize: 15, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {body || 'Your post will appear here as you type or draft.'}
                </Typography>
              </Box>
              <Box sx={{ p: 1.5, borderTop: `1px solid ${tokens.border}`, display: 'flex', gap: 1 }}>
                <Wordmark size={13} />
                <Box sx={{ flex: 1 }} />
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{platform}</Typography>
              </Box>
            </Box>
            <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 2 }}>
              Preview only. Fonts and cropping differ inside each app.
            </Typography>
          </Panel>
        </Box>
      )}

      {tab === 'calendar' && <Calendar posts={posts ?? []} onNew={() => setTab('draft')} />}

      {tab === 'history' && (
        <Panel pad={0}>
          {loading && <LoadingState />}
          {error && <ErrorState message={error} onRetry={reload} />}
          {(posts ?? []).map((p, i) => (
            <Box key={p.id} sx={{ p: 2.5, borderTop: i === 0 ? 'none' : `1px solid ${tokens.border}`, display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <Box sx={{ flex: 1, minWidth: 220 }}>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                  {platformIcon(p.platform)}
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{p.platform} · {p.tone}</Typography>
                  <Tag label={p.status === 'published' ? 'Posted' : p.status === 'scheduled' ? 'Scheduled' : 'Draft'} tone={p.status === 'published' ? 'success' : p.status === 'scheduled' ? 'warning' : 'neutral'} />
                </Box>
                <Typography sx={{ fontSize: 14, lineHeight: 1.55, color: tokens.muted, whiteSpace: 'pre-wrap' }}>{p.body}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.disabled, mt: 0.75 }}>
                  {p.status === 'scheduled' ? `Goes out ${dateTimeLabel(p.scheduled_at)}` : dateLabel(p.status === 'published' ? p.scheduled_at ?? p.created_at : p.created_at)}
                </Typography>
              </Box>
              {p.status === 'scheduled' && (
                <Button size="small" onClick={async () => { await api(`/marketing/posts/${p.id}`, { method: 'PATCH', body: { status: 'published' } }); reload(); toast('Marked as posted.'); }}>Mark posted</Button>
              )}
              {p.status === 'draft' && (
                <Button size="small" onClick={() => { setBody(p.body); setPlatform(p.platform); setTone(p.tone); setTab('draft'); }}>Edit draft</Button>
              )}
            </Box>
          ))}
          {!posts?.length && <EmptyState title="No posts yet" body="Write one for the weekend and keep it on the calendar." action={{ label: 'Write a post', onClick: () => setTab('draft') }} />}
        </Panel>
      )}

      {tab === 'accounts' && (
        <>
          <Alert severity="info" sx={{ mb: 2 }}>
            Connecting uses each platform’s official login. In this demo nothing leaves the app; the pending state shows what approval looks like.
          </Alert>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
            {(accounts ?? []).map((a) => (
              <Panel key={a.id}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  {platformIcon(a.platform)}
                  <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{a.platform}</Typography>
                </Box>
                <Tag
                  label={a.status === 'connected' ? 'Connected' : a.status === 'pending' ? 'Waiting for approval' : 'Not connected'}
                  tone={a.status === 'connected' ? 'success' : a.status === 'pending' ? 'warning' : 'neutral'}
                  icon={a.status === 'connected' ? <CheckCircleOutline sx={{ fontSize: 15 }} /> : undefined}
                />
                <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5, mb: 2 }}>
                  {a.status === 'connected' ? `${a.handle ?? ''} · posts can be scheduled` : a.status === 'pending' ? 'Request sent. Approval usually takes a day.' : 'Connect to schedule and publish from ByaparIQ.'}
                </Typography>
                {a.status === 'connected' ? (
                  <Button size="small" onClick={() => setTab('draft')}>Write a post</Button>
                ) : a.status === 'pending' ? (
                  <Button size="small" variant="outlined" onClick={() => approve(a)}>Refresh status (demo)</Button>
                ) : (
                  <Button size="small" variant="contained" onClick={() => connect(a.platform)}>Connect</Button>
                )}
              </Panel>
            ))}
            {!accounts?.length && <Panel><EmptyState title="No accounts listed" body="Connect Facebook or Instagram to schedule posts." /></Panel>}
          </Box>
          <Panel sx={{ mt: 2.5 }}>
            <SectionHeader title="If you would rather not connect" />
            <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.6 }}>
              Write the post here, copy it, and paste it into the app yourself. The calendar still reminds you what was planned.
            </Typography>
            <Button size="small" sx={{ mt: 1 }} onClick={() => setTab('draft')}>Write and copy a post</Button>
          </Panel>
        </>
      )}

      <Dialog open={scheduleOpen} onClose={() => setScheduleOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontSize: 18, fontWeight: 600 }}>Schedule this post</DialogTitle>
        <DialogContent>
          <TextField fullWidth type="datetime-local" label="Date and time" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} InputLabelProps={{ shrink: true }} />
          <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 1.5 }}>
            Posts go out on {platform}. This demo records the schedule but does not publish anywhere.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 0 }}>
          <Button onClick={() => setScheduleOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => save('scheduled', scheduleAt)}>Schedule</Button>
        </DialogActions>
      </Dialog>
    </Page>
  );
}

function Calendar({ posts, onNew }: { posts: any[]; onNew: () => void }) {
  const [cursor, setCursor] = useState(() => new Date());
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((startDay + daysInMonth) / 7) * 7 }, (_, i) => {
    const day = i - startDay + 1;
    return day >= 1 && day <= daysInMonth ? new Date(year, month, day) : null;
  });
  const byDate = useMemo(() => {
    const map: Record<string, any[]> = {};
    posts.forEach((p) => {
      const date = (p.scheduled_at ?? p.created_at).slice(0, 10);
      map[date] = map[date] ? [...map[date], p] : [p];
    });
    return map;
  }, [posts]);

  return (
    <Panel>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Button size="small" onClick={() => setCursor(new Date(year, month - 1, 1))}>Previous</Button>
        <Typography sx={{ fontSize: 16, fontWeight: 600 }}>{cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</Typography>
        <Button size="small" onClick={() => setCursor(new Date(year, month + 1, 1))}>Next</Button>
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', borderTop: `1px solid ${tokens.border}`, borderLeft: `1px solid ${tokens.border}` }}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <Box key={d} sx={{ px: 1, py: 1, fontSize: 14, fontWeight: 600, color: tokens.muted, borderRight: `1px solid ${tokens.border}`, borderBottom: `1px solid ${tokens.border}` }}>{d}</Box>
        ))}
        {cells.map((date, i) => {
          const key = date ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` : `empty-${i}`;
          const dayPosts = date ? byDate[key] ?? [] : [];
          const isToday = key === todayISO();
          return (
            <Box key={key} sx={{ minHeight: 96, p: 1, borderRight: `1px solid ${tokens.border}`, borderBottom: `1px solid ${tokens.border}`, backgroundColor: isToday ? '#FFFDF7' : 'transparent' }}>
              {date && (
                <>
                  <Typography className="tnum" sx={{ fontSize: 14, fontWeight: isToday ? 700 : 500, color: isToday ? tokens.green : tokens.muted }}>{date.getDate()}</Typography>
                  {dayPosts.map((p) => (
                    <Box key={p.id} sx={{ mt: 0.5, p: 0.6, border: `1px solid ${tokens.border}`, borderRadius: 0.5, backgroundColor: p.status === 'published' ? tokens.greenTint : p.status === 'scheduled' ? tokens.marigoldTint : '#fff' }}>
                      <Typography sx={{ fontSize: 12, lineHeight: 1.25 }} noWrap>{p.platform}: {p.body.slice(0, 28)}…</Typography>
                    </Box>
                  ))}
                </>
              )}
            </Box>
          );
        })}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2, flexWrap: 'wrap', gap: 1 }}>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Box sx={{ width: 10, height: 10, backgroundColor: tokens.greenTint, border: `1px solid ${tokens.green}` }} /><Typography sx={{ fontSize: 14, color: tokens.muted }}>Posted</Typography></Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}><Box sx={{ width: 10, height: 10, backgroundColor: tokens.marigoldTint, border: `1px solid ${tokens.marigold}` }} /><Typography sx={{ fontSize: 14, color: tokens.muted }}>Scheduled</Typography></Box>
        </Box>
        <Button size="small" onClick={onNew}>Draft a new post</Button>
      </Box>
    </Panel>
  );
}
