import React, { useEffect } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useApp } from './lib/app-context';
import { tokens } from './theme';
import { BrandMark } from './components/Brand';
import { AuthPage } from './pages/Auth';
import { SetupPage } from './pages/Setup';
import { HomePage } from './pages/Home';
import { NewBillPage } from './pages/NewBill';
import { BillDetailPage, BillSuccessPage, BillsPage, ReturnPage } from './pages/Bills';
import { ItemsPage } from './pages/Items';
import { ItemFormPage } from './pages/ItemForm';
import { ItemDetailPage } from './pages/ItemDetail';
import { NewPurchasePage, PurchasesPage, SupplierDetailPage } from './pages/Purchases';
import { CustomerDetailPage, CustomersPage } from './pages/Customers';
import { ExpensesPage } from './pages/Expenses';
import { ReportsPage } from './pages/Reports';
import { AnalyticsPage } from './pages/Analytics';
import { AlertDetailPage, InsightsPage } from './pages/Insights';
import { MarketingPage } from './pages/Marketing';
import { SettingsPage } from './pages/Settings';
import { DesignSystemPage, HelpPage, LoadingPreview, NoPermissionPage, NotFoundPage, NotificationsPage, SearchPage } from './pages/Misc';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

export function App() {
  const { ready, user, settings } = useApp();
  const location = useLocation();

  if (!ready) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', backgroundColor: tokens.paper }}>
        <Box sx={{ textAlign: 'center' }}>
          <BrandMark size={44} />
          <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1, color: tokens.muted, fontSize: 14 }}>
            <CircularProgress size={14} sx={{ color: tokens.green }} /> Opening your shop
          </Box>
        </Box>
      </Box>
    );
  }

  if (!user) {
    return (
      <>
        <ScrollToTop />
        <Routes>
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/reset" element={<AuthPage mode="reset" />} />
          <Route path="/setup" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </>
    );
  }

  if (!settings?.setup_done) {
    return (
      <>
        <ScrollToTop />
        <Routes>
          <Route path="/setup" element={<SetupPage />} />
          <Route path="*" element={<Navigate to="/setup" replace />} />
        </Routes>
      </>
    );
  }

  if (location.pathname === '/setup') {
    return <Navigate to="/" replace />;
  }

  return (
    <AppShell>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/bill/new" element={<NewBillPage />} />
        <Route path="/bill/:id/success" element={<BillSuccessPage />} />
        <Route path="/bills" element={<BillsPage />} />
        <Route path="/bills/:id" element={<BillDetailPage />} />
        <Route path="/bills/:id/return" element={<ReturnPage />} />
        <Route path="/items" element={<ItemsPage />} />
        <Route path="/items/new" element={<ItemFormPage />} />
        <Route path="/items/:id" element={<ItemDetailPage />} />
        <Route path="/items/:id/edit" element={<ItemFormPage />} />
        <Route path="/stock" element={<ItemsPage />} />
        <Route path="/categories" element={<ItemsPage />} />
        <Route path="/purchases" element={<PurchasesPage />} />
        <Route path="/purchases/new" element={<NewPurchasePage />} />
        <Route path="/suppliers/:id" element={<SupplierDetailPage />} />
        <Route path="/suppliers" element={<Navigate to="/purchases?tab=suppliers" replace />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/:id" element={<CustomerDetailPage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route path="/insights/alerts/:key" element={<AlertDetailPage />} />
        <Route path="/marketing" element={<MarketingPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/design-system" element={<DesignSystemPage />} />
        <Route path="/system-states" element={<LoadingPreview />} />
        <Route path="/no-permission" element={<NoPermissionPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}
