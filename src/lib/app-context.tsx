import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Snackbar } from '@mui/material';
import { api, getToken, setToken } from './api';
import { businessMeta, type BusinessType } from './format';

type ToastOptions = { action?: string; onAction?: () => void; tone?: 'ink' | 'danger' };

type AppState = {
  user: any;
  settings: any;
  ready: boolean;
  offline: boolean;
  lang: 'en' | 'np';
  businessType: BusinessType;
  meta: (typeof businessMeta)[string];
  signIn: (token: string, user: any, setupDone: boolean) => void;
  signOut: () => void;
  refresh: () => Promise<void>;
  updateSettings: (patch: Record<string, unknown>) => Promise<void>;
  switchBusinessType: (type: BusinessType) => Promise<void>;
  toast: (message: string, options?: ToastOptions) => void;
};

const AppContext = createContext<AppState | null>(null);

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('App context missing');
  return ctx;
};

const NAV_COPY: Record<string, Record<'en' | 'np', string>> = {
  Home: { en: 'Home', np: 'गृहपृष्ठ' },
  'New Bill': { en: 'New Bill', np: 'नयाँ बिल' },
  Bills: { en: 'Bills', np: 'बिलहरू' },
  'Items & Stock': { en: 'Items & Stock', np: 'सामान र स्टक' },
  Purchases: { en: 'Purchases', np: 'खरिद' },
  Customers: { en: 'Customers', np: 'ग्राहक' },
  Expenses: { en: 'Expenses', np: 'खर्च' },
  Reports: { en: 'Reports', np: 'प्रतिवेदन' },
  Insights: { en: 'Insights', np: 'अन्तर्दृष्टि' },
  Marketing: { en: 'Marketing', np: 'मार्केटिङ' },
  Settings: { en: 'Settings', np: 'सेटिङ' },
  Search: { en: 'Search', np: 'खोज्नुहोस्' },
  Notifications: { en: 'Notifications', np: 'सूचना' },
  Help: { en: 'Help', np: 'सहयोग' },
  Today: { en: 'Today', np: 'आज' },
  'Today’s sales': { en: 'Today’s sales', np: 'आजको बिक्री' },
  Profit: { en: 'Profit', np: 'नाफा' },
  'Stock alerts': { en: 'Stock alerts', np: 'स्टक सूचना' },
  'Needs attention': { en: 'Needs attention', np: 'ध्यान चाहिने' },
};

export const navText = (label: string, lang: 'en' | 'np') => NAV_COPY[label]?.[lang] ?? label;

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [ready, setReady] = useState(false);
  const [offline, setOffline] = useState(!navigator.onLine);
  const [toastState, setToastState] = useState<{ open: boolean; message: string; options?: ToastOptions }>({ open: false, message: '' });

  const load = useCallback(async () => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    try {
      const data = await api('/me');
      setUser(data.user);
      setSettings(data.settings);
    } catch {
      setToken('');
      setUser(null);
      setSettings(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    load();
    const onUnauthorized = () => {
      setToken('');
      setUser(null);
      setSettings(null);
    };
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('byapariq:unauthorized', onUnauthorized);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('byapariq:unauthorized', onUnauthorized);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [load]);

  const toast = useCallback((message: string, options?: ToastOptions) => {
    setToastState({ open: true, message, options });
  }, []);

  const signIn = useCallback((token: string, nextUser: any, _setupDone: boolean) => {
    setToken(token);
    setUser(nextUser);
    api('/me').then((data) => setSettings(data.settings)).catch(() => {});
  }, []);

  const signOut = useCallback(() => {
    setToken('');
    setUser(null);
    setSettings(null);
  }, []);

  const updateSettings = useCallback(async (patch: Record<string, unknown>) => {
    const next = await api('/settings', { method: 'PATCH', body: patch });
    setSettings(next);
  }, []);

  const switchBusinessType = useCallback(
    async (type: BusinessType) => {
      const next = await api('/settings', { method: 'PATCH', body: { business_type: type } });
      setSettings(next);
      const label = businessMeta[type]?.short ?? type;
      toast(`Showing the ${label} demo shop. Wording and catalogue changed.`);
    },
    [toast],
  );

  const value = useMemo<AppState>(
    () => ({
      user,
      settings,
      ready,
      offline,
      lang: (settings?.language === 'np' ? 'np' : 'en') as 'en' | 'np',
      businessType: (settings?.business_type ?? 'retail') as BusinessType,
      meta: businessMeta[settings?.business_type ?? 'retail'] ?? businessMeta.retail,
      signIn,
      signOut,
      refresh: load,
      updateSettings,
      switchBusinessType,
      toast,
    }),
    [user, settings, ready, offline, signIn, signOut, load, updateSettings, switchBusinessType, toast],
  );

  return (
    <AppContext.Provider value={value}>
      {offline && (
        <Alert
          severity="warning"
          square
          sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 2000, justifyContent: 'center', py: 0.5 }}
        >
          You are offline. Saved pages stay readable, but new bills cannot be saved until the connection returns.
        </Alert>
      )}
      {children}
      <Snackbar
        open={toastState.open}
        autoHideDuration={toastState.options?.action ? 7000 : 4000}
        onClose={() => setToastState((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        sx={{ bottom: { xs: 96, md: 32 }, mb: { xs: 0, md: 1 } }}
      >
        <div
          style={{
            background: toastState.options?.tone === 'danger' ? '#B3261E' : '#1C1917',
            color: '#FAF8F4',
            padding: '12px 16px 12px 20px',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            gap: 20,
            fontSize: 15,
            maxWidth: 560,
            minWidth: 280,
            boxShadow: '0 12px 30px rgba(28,25,23,0.22)',
          }}
        >
          <span style={{ flex: 1 }}>{toastState.message}</span>
          {toastState.options?.action && (
            <Button
              size="small"
              onClick={() => {
                toastState.options?.onAction?.();
                setToastState((s) => ({ ...s, open: false }));
              }}
              sx={{ color: '#F2A93B', minHeight: 32, fontWeight: 600, letterSpacing: '0.02em' }}
            >
              {toastState.options.action}
            </Button>
          )}
        </div>
      </Snackbar>
    </AppContext.Provider>
  );
}
