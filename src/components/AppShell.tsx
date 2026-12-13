import React, { useEffect, useMemo, useState } from 'react';
import {
  Avatar, Badge, Box, Button, Divider, Drawer, IconButton, InputAdornment, ListItemIcon, ListItemText,
  Menu, MenuItem, Popover, TextField, Tooltip, Typography, useMediaQuery,
} from '@mui/material';
import { useLocation, useNavigate } from 'react-router-dom';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import AddCircleOutline from '@mui/icons-material/AddCircleOutlineOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import PeopleOutlineOutlined from '@mui/icons-material/PeopleOutlineOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import BarChartOutlined from '@mui/icons-material/BarChartOutlined';
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import NotificationsNoneOutlined from '@mui/icons-material/NotificationsNoneOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import MenuOutlined from '@mui/icons-material/MenuOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import KeyboardArrowLeftOutlined from '@mui/icons-material/KeyboardArrowLeftOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import MoreHorizOutlined from '@mui/icons-material/MoreHorizOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import { tokens } from '../theme';
import { LogoLockup, BrandMark } from './Brand';
import { useApp, navText } from '../lib/app-context';
import { api, useApi } from '../lib/api';
import { BUSINESS_TYPES, dateTimeLabel } from '../lib/format';
import { DemoNote } from './ui';

const NAV = [
  { label: 'Home', path: '/', icon: HomeOutlined },
  { label: 'New Bill', path: '/bill/new', icon: AddCircleOutline },
  { label: 'Bills', path: '/bills', icon: ReceiptLongOutlined },
  { label: 'Items & Stock', path: '/items', icon: Inventory2Outlined },
  { label: 'Purchases', path: '/purchases', icon: LocalShippingOutlined },
  { label: 'Customers', path: '/customers', icon: PeopleOutlineOutlined },
  { label: 'Expenses', path: '/expenses', icon: PaymentsOutlined },
  { label: 'Reports', path: '/reports', icon: BarChartOutlined },
  { label: 'Insights', path: '/insights', icon: QueryStatsOutlined },
  { label: 'Marketing', path: '/marketing', icon: CampaignOutlined },
  { label: 'Settings', path: '/settings', icon: SettingsOutlined },
];

const SIDEBAR_KEY = 'byapariq.sidebar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, settings, lang, businessType, switchBusinessType, signOut, toast } = useApp();
  const isMobile = useMediaQuery('(max-width:899px)');
  const isTablet = useMediaQuery('(min-width:900px) and (max-width:1199px)');
  const [collapsed, setCollapsed] = useState(localStorage.getItem(SIDEBAR_KEY) === '1' || window.innerWidth < 1200);
  const [moreOpen, setMoreOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [appsDark, setAppsDark] = useState(localStorage.getItem('byapariq.apps-dark') === '1');
  const [demoAnchor, setDemoAnchor] = useState<null | HTMLElement>(null);
  const [bellAnchor, setBellAnchor] = useState<null | HTMLElement>(null);
  const [query, setQuery] = useState('');
  const { data: notifications, reload: reloadNotifications } = useApi<any[]>('/notifications');
  const unread = (notifications ?? []).filter((n) => !n.read).length;

  const t = (label: string) => navText(label, lang);
  const activePath = useMemo(() => {
    const path = location.pathname;
    if (path === '/') return '/';
    const hit = NAV.filter((n) => n.path !== '/' && path.startsWith(n.path)).sort((a, b) => b.path.length - a.path.length)[0];
    if (hit) return hit.path;
    if (path.startsWith('/stock') || path.startsWith('/categories')) return '/items';
    if (path.startsWith('/suppliers')) return '/purchases';
    if (path.startsWith('/bill')) return '/bill/new';
    return path;
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName) || target?.isContentEditable;
      if (typing) return;
      if (e.key === '/') {
        e.preventDefault();
        document.getElementById('global-search')?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(SIDEBAR_KEY, next ? '1' : '0');
  };

  const goto = (path: string) => {
    setMoreOpen(false);
    setAppsOpen(false);
    navigate(path);
  };

  const searchSubmit = () => {
    if (!query.trim()) return;
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    setQuery('');
  };

  const sidebarWidth = collapsed ? 76 : 248;

  const navButton = (item: (typeof NAV)[number], mobile = false) => {
    const Icon = item.icon;
    const active = activePath === item.path;
    const isNewBill = item.path === '/bill/new';
    return (
      <Box
        key={item.path}
        component="button"
        onClick={() => goto(item.path)}
        aria-current={active ? 'page' : undefined}
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          width: '100%',
          minHeight: 44,
          px: collapsed && !mobile ? 0 : 1.5,
          py: 1,
          border: 'none',
          borderRadius: 1,
          cursor: 'pointer',
          fontFamily: 'inherit',
          fontSize: 15,
          fontWeight: active ? 600 : 500,
          textAlign: 'left',
          justifyContent: collapsed && !mobile ? 'center' : 'flex-start',
          color: active ? '#FFFFFF' : isNewBill ? '#B8B2FF' : 'rgba(235,237,255,.72)',
          background: active ? 'linear-gradient(105deg,rgba(124,114,244,.34),rgba(124,114,244,.10))' : 'transparent',
          boxShadow: active ? 'inset 2px 0 0 #A49DFF, inset 0 0 0 1px rgba(171,165,255,.13)' : 'none',
          '&:hover': { background: active ? 'rgba(124,114,244,.24)' : 'rgba(255,255,255,.065)', color: '#FFFFFF' },
          '& svg': { fontSize: 20, color: active || isNewBill ? '#B8B2FF' : 'rgba(210,214,240,.58)' },
        }}
      >
        <Icon />
        {(!collapsed || mobile) && <Box component="span">{t(item.label)}</Box>}
      </Box>
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', backgroundColor: tokens.paper }}>
      {!isMobile && (
        <Box
          component="aside"
          className="no-print"
          sx={{
            position: 'fixed', inset: '0 auto 0 0', width: sidebarWidth,
            background: 'linear-gradient(165deg,rgba(31,34,59,.97) 0%,rgba(24,27,48,.98) 58%,rgba(35,32,67,.98) 100%)', backdropFilter: 'blur(28px)', borderRight: '1px solid rgba(255,255,255,.09)', display: 'flex', flexDirection: 'column', zIndex: 1200, transition: 'width 180ms ease', boxShadow: '12px 0 42px rgba(28,30,60,.10)',
          }}
        >
          <Box sx={{ px: collapsed ? 2 : 2.5, height: 72, display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', borderBottom: '1px solid rgba(255,255,255,.09)' }}>
            {collapsed ? <BrandMark size={30} /> : <LogoLockup size={32} wordSize={23} color="#F4F3FF" markColor="#A49DFF" />}
          </Box>
          <Box sx={{ px: collapsed ? 1 : 1.5, py: 2, display: 'flex', flexDirection: 'column', gap: 0.5, flex: 1, overflowY: 'auto' }}>
            {NAV.map((item) => navButton(item))}
          </Box>
          <Box sx={{ px: 1.5, pb: 1.5 }}>
            {!collapsed && (
              <Box sx={{ px: 1.5, py: 1.25, mb: 1, border: `1px solid ${tokens.border}`, borderRadius: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#F0F1FF' }}>{t('Home') === 'गृहपृष्ठ' ? 'डेमो डाटा' : 'Demo data'}</Typography>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: tokens.marigold }} />
                </Box>
                <Typography sx={{ fontSize: 14, color: tokens.muted, lineHeight: 1.4 }}>
                  {settings?.business_name} · sample business
                </Typography>
              </Box>
            )}
            <Button
              fullWidth
              size="small"
              onClick={() => goto('/help')}
              startIcon={<HelpOutlineOutlined />}
              sx={{ justifyContent: collapsed ? 'center' : 'flex-start', color: 'rgba(222,225,246,.62)', minHeight: 40, px: collapsed ? 0 : 1.5, '&:hover':{color:'#fff',background:'rgba(255,255,255,.06)'} }}
            >
              {!collapsed && t('Help')}
            </Button>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: collapsed ? 0 : 1, py: 1 }}>
              <Avatar sx={{ width: 30, height: 30, fontSize: 14, backgroundColor: 'rgba(151,143,255,.18)', color: '#C8C3FF', fontWeight: 700 }}>
                {(user?.name ?? 'B').slice(0, 1)}
              </Avatar>
              {!collapsed && (
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: 13, fontWeight: 700, color: '#F4F4FF' }}>{user?.name}</Typography>
                  <Typography sx={{ fontSize: 11, color: 'rgba(222,225,246,.60)' }}>{user?.role ?? 'Owner'}</Typography>
                </Box>
              )}
              {!collapsed && (
                <Tooltip title="Sign out">
                  <IconButton size="small" onClick={signOut} aria-label="Sign out" sx={{color:'rgba(222,225,246,.7)'}}><LogoutOutlined fontSize="small" /></IconButton>
                </Tooltip>
              )}
            </Box>
            <Button size="small" onClick={toggleSidebar} startIcon={<KeyboardArrowLeftOutlined sx={{ transform: collapsed ? 'rotate(180deg)' : 'none' }} />} sx={{ color: 'rgba(222,225,246,.58)', minHeight: 36, justifyContent: 'center', width: '100%', '&:hover':{color:'#fff',background:'rgba(255,255,255,.06)'} }}>
              {!collapsed ? 'Collapse' : ''}
            </Button>
          </Box>
        </Box>
      )}

      <Box sx={{ ml: { md: `${sidebarWidth}px` }, transition: 'margin 160ms ease' }}>
        <Box
          component="header"
          className="no-print"
          sx={{
            position: 'sticky', top: 0, zIndex: 1100, height: { xs: 60, md: 72 }, px: { xs: 2, md: 3 },
            backgroundColor: 'rgba(248,249,255,0.72)', backdropFilter: 'blur(24px) saturate(165%)', borderBottom: '1px solid rgba(116,122,162,.16)', boxShadow: '0 8px 30px rgba(39,42,79,.035)',
            display: 'flex', alignItems: 'center', gap: { xs: 1, md: 2 },
          }}
        >
          {isMobile && <Box onClick={() => navigate('/')} sx={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1 }}><BrandMark size={28} /><Typography sx={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>Byapar<span style={{ color: tokens.green }}>IQ</span></Typography></Box>}
          {!isMobile && (
            <TextField
              id="global-search"
              size="small"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchSubmit()}
              placeholder={lang === 'np' ? 'बिल, सामान वा ग्राहक खोज्नुहोस्' : 'Search bills, items, customers…'}
              sx={{ width: { md: 380, lg: 460 }, '& .MuiOutlinedInput-root': { backgroundColor: tokens.paper, '& fieldset': { borderColor: 'transparent' }, '&:hover fieldset': { borderColor: tokens.border }, '&.Mui-focused fieldset': { borderColor: tokens.green }, '&.Mui-focused': { backgroundColor: '#fff' } } }}
              InputProps={{
                startAdornment: (<InputAdornment position="start"><SearchOutlined sx={{ fontSize: 20, color: tokens.muted }} /></InputAdornment>),
              }}
            />
          )}
          {isMobile && <Box sx={{ flex: 1 }} />}
          {!isMobile && <Box sx={{ flex: 1 }} />}
          {isMobile && (
            <IconButton onClick={() => navigate('/search')} aria-label="Search"><SearchOutlined /></IconButton>
          )}
          {isTablet && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<AppsOutlined />}
              onClick={() => setAppsOpen(true)}
              sx={{ minHeight: 40, px: 1.5, whiteSpace: 'nowrap', borderColor: tokens.borderStrong }}
            >
              All apps
            </Button>
          )}
          <Button
            size="small"
            onClick={(e) => setDemoAnchor(e.currentTarget)}
            endIcon={<KeyboardArrowDownOutlined />}
            sx={{ color: tokens.muted, border: `1px solid ${tokens.border}`, minHeight: 38, px: 1.25, display: { xs: 'none', sm: 'inline-flex' } }}
          >
            {lang === 'np' ? 'डेमो' : 'Demo'}
          </Button>
          <IconButton onClick={(e) => setBellAnchor(e.currentTarget)} aria-label="Notifications">
            <Badge badgeContent={unread} color="error" sx={{ '& .MuiBadge-badge': { backgroundColor: tokens.marigold, color: tokens.ink, fontWeight: 600, fontSize: 12, minWidth: 18, height: 18 } }}>
              <NotificationsNoneOutlined />
            </Badge>
          </IconButton>
          <Button variant="contained" onClick={() => navigate('/bill/new')} startIcon={<AddCircleOutline />} sx={{ minHeight: 44, px: { xs: 1.5, md: 2.25 }, whiteSpace: 'nowrap' }}>
            {isMobile ? 'Bill' : lang === 'np' ? 'नयाँ बिल' : 'New Bill'}
          </Button>
        </Box>

        <Box component="main">{children}</Box>
      </Box>

      {isMobile && (
        <Box
          className="no-print"
          sx={{
            position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1200, borderTop: '1px solid rgba(116,122,162,.18)',
            backgroundColor: 'rgba(247,248,255,0.88)', backdropFilter: 'blur(24px) saturate(160%)', boxShadow: '0 -8px 28px rgba(35,38,76,.07)', pb: 'env(safe-area-inset-bottom)',
            display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)',
          }}
        >
          {[
            { label: 'Home', path: '/', icon: HomeOutlined },
            { label: 'New Bill', path: '/bill/new', icon: AddCircleOutline },
            { label: 'Items', path: '/items', icon: Inventory2Outlined },
            { label: 'Alerts', path: '/insights?tab=alerts', icon: QueryStatsOutlined },
            { label: 'More', path: '__more', icon: MoreHorizOutlined },
          ].map((item) => {
            const Icon = item.icon;
            const active = item.path === '__more' ? moreOpen : activePath === item.path.split('?')[0] && (item.label !== 'Alerts' || location.search.includes('tab=alerts'));
            const on = item.label === 'New Bill' ? false : active;
            return (
              <Box
                key={item.label}
                component="button"
                onClick={() => (item.path === '__more' ? setMoreOpen(true) : goto(item.path))}
                sx={{
                  border: 'none', background: 'none', fontFamily: 'inherit', cursor: 'pointer', minHeight: 62, py: 1,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25, fontSize: 14, fontWeight: on ? 600 : 500,
                  color: item.label === 'New Bill' ? tokens.green : on ? tokens.green : tokens.muted,
                  '& svg': { fontSize: 22 },
                }}
              >
                <Icon />
                {item.label === 'New Bill' ? (lang === 'np' ? 'नयाँ बिल' : 'New Bill') : item.label === 'Home' ? t('Home') : item.label === 'Items' ? (lang === 'np' ? 'सामान' : 'Items') : item.label === 'Alerts' ? (lang === 'np' ? 'सूचना' : 'Alerts') : lang === 'np' ? 'अरू' : 'More'}
              </Box>
            );
          })}
        </Box>
      )}

      <Menu anchorEl={demoAnchor} open={!!demoAnchor} onClose={() => setDemoAnchor(null)}>
        <Box sx={{ px: 2, py: 1, maxWidth: 300 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Demo: switch business type</Typography>
          <Typography sx={{ fontSize: 14, color: tokens.muted, mt: 0.25 }}>
            Same screens. Only the words and the starter catalogue change.
          </Typography>
        </Box>
        <Divider />
        {BUSINESS_TYPES.map((type) => (
          <MenuItem
            key={type.id}
            selected={businessType === type.id}
            onClick={async () => {
              setDemoAnchor(null);
              if (type.id !== businessType) await switchBusinessType(type.id);
            }}
          >
            <ListItemText primary={type.label} secondary={type.example} primaryTypographyProps={{ fontSize: 15 }} secondaryTypographyProps={{ fontSize: 14 }} />
            {businessType === type.id && <CheckOutlined sx={{ fontSize: 18, color: tokens.green, ml: 1 }} />}
          </MenuItem>
        ))}
      </Menu>

      <Popover
        open={!!bellAnchor}
        anchorEl={bellAnchor}
        onClose={() => setBellAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 380, border: `1px solid ${tokens.border}`, mt: 1 } } }}
      >
        <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${tokens.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Notifications</Typography>
          <Button size="small" onClick={async () => { await api('/notifications/read-all', { method: 'POST' }); reloadNotifications(); }}>Mark all read</Button>
        </Box>
        {(notifications ?? []).slice(0, 4).map((n) => (
          <Box
            key={n.id}
            onClick={async () => {
              if (!n.read) await api(`/notifications/${n.id}/read`, { method: 'POST' });
              reloadNotifications();
              setBellAnchor(null);
              if (n.link) navigate(n.link);
            }}
            sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${tokens.border}`, cursor: 'pointer', backgroundColor: n.read ? 'transparent' : '#FFFDF8', '&:hover': { backgroundColor: tokens.paper } }}
          >
            <Box sx={{ display: 'flex', gap: 1 }}>
              {!n.read && <Box sx={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: tokens.marigold, mt: '6px', flexShrink: 0 }} />}
              <Box>
                <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.4 }}>{n.title}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.muted }}>{n.body}</Typography>
                <Typography sx={{ fontSize: 14, color: tokens.disabled, mt: 0.5 }}>{dateTimeLabel(n.created_at)}</Typography>
              </Box>
            </Box>
          </Box>
        ))}
        <Box sx={{ p: 1 }}>
          <Button fullWidth onClick={() => { setBellAnchor(null); navigate('/notifications'); }}>View all</Button>
        </Box>
      </Popover>

      <Drawer
        anchor="right"
        open={appsOpen}
        onClose={() => setAppsOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 440 }, p: { xs: 2, sm: 2.75 }, background: appsDark ? 'linear-gradient(160deg,#17192D,#24213E)' : 'rgba(247,247,255,0.88)', color: appsDark ? '#EAF2EF' : tokens.ink, backdropFilter: 'blur(24px)', borderLeft: `1px solid ${appsDark ? '#3A385D' : tokens.border}`, boxShadow: '-20px 0 60px rgba(16,45,41,.12)' } }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
          <Box>
            <Typography sx={{ fontSize: 21, fontWeight: 760, letterSpacing: '-.035em' }}>All apps</Typography>
            <Typography sx={{ fontSize: 13, color: appsDark ? '#B8B5D5' : tokens.muted }}>Your business workspace</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Tooltip title={appsDark ? 'Switch grid to light mode' : 'Switch grid to dark mode'}>
              <IconButton onClick={() => { const next = !appsDark; setAppsDark(next); localStorage.setItem('byapariq.apps-dark', next ? '1' : '0'); }} sx={{ color: appsDark ? '#D9D6F7' : tokens.muted }}>
                {appsDark ? <LightModeOutlined /> : <DarkModeOutlined />}
              </IconButton>
            </Tooltip>
            <IconButton onClick={() => setAppsOpen(false)} sx={{ color: appsDark ? '#D9D6F7' : tokens.muted }} aria-label="Close apps"><CloseOutlined /></IconButton>
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(3,minmax(0,1fr))' }, gap: 1.25, mt: 2 }}>
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = activePath === item.path;
            return (
              <Box key={item.path} component="button" onClick={() => goto(item.path)} sx={{ minWidth: 0, minHeight: { xs: 104, sm: 116 }, p: { xs: 1.4, sm: 1.6 }, borderRadius: 2.5, border: `1px solid ${active ? (appsDark ? '#7770C8' : '#BDB8F4') : (appsDark ? '#3A385D' : tokens.border)}`, background: active ? (appsDark ? 'linear-gradient(145deg,#35305F,#292746)' : 'linear-gradient(145deg,#EAE9FF,#F7F6FF)') : (appsDark ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.72)'), boxShadow: active ? '0 8px 22px rgba(98,88,217,.16)' : '0 5px 16px rgba(20,43,42,.035)', color: appsDark ? '#EAF2EF' : tokens.ink, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', transition: 'transform 150ms ease, border-color 150ms ease, background 150ms ease', '&:hover': { transform: 'translateY(-2px)', borderColor: appsDark ? '#9189E8' : tokens.green, background: appsDark ? '#302C54' : '#F0EFFF' } }}>
                <Box sx={{ width: 36, height: 36, display: 'grid', placeItems: 'center', borderRadius: 1.5, background: appsDark ? '#3A356B' : '#E9E7FF', color: appsDark ? '#C0BAFF' : tokens.green }}><Icon sx={{ fontSize: 21 }} /></Box>
                <Typography sx={{ fontSize: 13, lineHeight: 1.25, fontWeight: 600 }}>{t(item.label)}</Typography>
              </Box>
            );
          })}
        </Box>
        <Box sx={{ mt: 'auto', pt: 2, borderTop: `1px solid ${appsDark ? '#3A385D' : tokens.border}` }}>
          <Typography sx={{ fontSize: 12, color: appsDark ? '#B8B5D5' : tokens.muted }}>ByaparIQ · One connected business suite</Typography>
        </Box>
      </Drawer>

      <Drawer anchor="bottom" open={moreOpen} onClose={() => setMoreOpen(false)} slotProps={{ paper: { sx: { borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '80vh' } } }}>
        <Box sx={{ p: 2.5 }}>
          <Box sx={{ width: 36, height: 4, borderRadius: 2, backgroundColor: tokens.borderStrong, mx: 'auto', mb: 2 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <LogoLockup size={28} wordSize={20} />
            <IconButton onClick={() => setMoreOpen(false)} aria-label="Close"><KeyboardArrowDownOutlined /></IconButton>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
            {NAV.filter((n) => !['Home', 'New Bill'].includes(n.label)).map((item) => (
              <Box
                key={item.path}
                component="button"
                onClick={() => goto(item.path)}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 52, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: '#fff', fontFamily: 'inherit', fontSize: 15, px: 1.5, textAlign: 'left', color: tokens.ink }}
              >
                <item.icon sx={{ fontSize: 20, color: tokens.muted }} />
                {t(item.label)}
              </Box>
            ))}
            <Box component="button" onClick={() => goto('/help')} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 52, border: `1px solid ${tokens.border}`, borderRadius: 1, backgroundColor: '#fff', fontFamily: 'inherit', fontSize: 15, px: 1.5, textAlign: 'left', color: tokens.ink }}>
              <HelpOutlineOutlined sx={{ fontSize: 20, color: tokens.muted }} /> {t('Help')}
            </Box>
          </Box>
          <Button fullWidth onClick={signOut} startIcon={<LogoutOutlined />} sx={{ mt: 2, color: tokens.muted }}>Sign out</Button>
          <Box sx={{ textAlign: 'center', mt: 2 }}><DemoNote /></Box>
        </Box>
      </Drawer>
    </Box>
  );
}
