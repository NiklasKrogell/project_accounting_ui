import { Navigate, Route, Routes } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import './i18n';
import { AuthProvider, useAuth } from './auth/AuthContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';
import FiscalYears from './pages/FiscalYears';
import Journal from './pages/Journal';
import BankStatements from './pages/BankStatements';
import PurchaseInvoices from './pages/PurchaseInvoices';
import Suppliers from './pages/Suppliers';
import SupplierDetail from './pages/SupplierDetail';
import SalesInvoices from './pages/SalesInvoices';
import SalesInvoicePage from './pages/SalesInvoicePage';
import Customers from './pages/Customers';
import CustomerDetail from './pages/CustomerDetail';
import ChartOfAccounts from './pages/ChartOfAccounts';
import CostCenters from './pages/CostCenters';
import GeneralLedger from './pages/GeneralLedger';
import IncomeStatement from './pages/IncomeStatement';
import BalanceSheet from './pages/BalanceSheet';
import FinancialStatements from './pages/FinancialStatements';
import FinancialStatementPage from './pages/FinancialStatementPage';
import Settings, { SETTINGS_SECTIONS } from './pages/Settings';
import { GeneralSettings } from './components/Settings/User/GeneralSettings';
import { CompanyInfoSettings } from './components/Settings/Company/CompanyInfoSettings';
import { VatAccountsSettings } from './components/Settings/Company/VatAccountsSettings';
import { BankSettings } from './components/Settings/Company/BankSettings';
import { InvoicingSettings } from './components/Settings/Company/InvoicingSettings';
import { UsersSettings } from './components/Settings/Company/UsersSettings';
import {
  BANK_STATEMENTS_PATH,
  CUSTOMERS_PATH,
  DASHBOARD_PATH,
  FINANCIAL_STATEMENTS_PATH,
  PURCHASE_INVOICES_PATH,
  SALES_INVOICES_PATH,
  SETTINGS_PATH,
  SUPPLIERS_PATH,
} from './components/Header/navConfig';
import ProtectedRoute from './routes/ProtectedRoute';
import PublicOnlyRoute from './routes/PublicOnlyRoute';
import Layout from './routes/Layout';

function AppRoutes() {
  const { t } = useTranslation();
  const { loading } = useAuth();

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
        <Typography>{t('common.loading')}</Typography>
      </Box>
    );
  }

  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path={DASHBOARD_PATH} element={<Dashboard />} />
          <Route path="/fiscal-years" element={<FiscalYears />} />
          <Route path="/accounting/journal" element={<Journal />} />
          <Route path={BANK_STATEMENTS_PATH} element={<BankStatements />} />
          <Route path="/accounting/chart-of-accounts" element={<ChartOfAccounts />} />
          <Route path="/accounting/cost-centers" element={<CostCenters />} />
          <Route path={PURCHASE_INVOICES_PATH} element={<PurchaseInvoices />} />
          <Route path={SUPPLIERS_PATH} element={<Suppliers />} />
          <Route path={`${SUPPLIERS_PATH}/:id`} element={<SupplierDetail />} />
          <Route path={SALES_INVOICES_PATH} element={<SalesInvoices />} />
          {/* Also NEW_SALES_INVOICE_PATH: the page takes the id "new" for a new invoice. */}
          <Route path={`${SALES_INVOICES_PATH}/:id`} element={<SalesInvoicePage />} />
          <Route path={CUSTOMERS_PATH} element={<Customers />} />
          <Route path={`${CUSTOMERS_PATH}/:id`} element={<CustomerDetail />} />
          <Route path="/accounting/general-ledger" element={<GeneralLedger />} />
          <Route path="/reports/income-statement" element={<IncomeStatement />} />
          <Route path="/reports/balance-sheet" element={<BalanceSheet />} />
          <Route path={FINANCIAL_STATEMENTS_PATH} element={<FinancialStatements />} />
          <Route path={`${FINANCIAL_STATEMENTS_PATH}/:id`} element={<FinancialStatementPage />} />
          <Route path={SETTINGS_PATH} element={<Settings />}>
            <Route index element={<Navigate to={SETTINGS_SECTIONS[0].path} replace />} />
            <Route path="user/general" element={<GeneralSettings />} />
            <Route path="company/info" element={<CompanyInfoSettings />} />
            <Route path="company/vat-accounts" element={<VatAccountsSettings />} />
            <Route path="company/bank" element={<BankSettings />} />
            <Route path="company/invoicing" element={<InvoicingSettings />} />
            <Route path="company/users" element={<UsersSettings />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
