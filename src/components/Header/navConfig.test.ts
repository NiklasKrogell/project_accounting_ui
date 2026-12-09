import { DASHBOARD_PATH, NAV_TABS, WINDOW_FILLING_PATHS, resolveActiveTab } from './navConfig';

test('lists the bank statements right under the new entry action of the accounting menu', () => {
  const accounting = NAV_TABS.find((tab) => tab.value === '/accounting');
  const items = accounting?.kind === 'menu' ? accounting.items : [];
  expect(items.slice(0, 2).map((item) => item.labelKey)).toEqual([
    'nav.newEntry',
    'nav.bankStatements',
  ]);
});

test('starts the purchases menu with a new invoice, for LEDGER and up, then the invoices and the suppliers', () => {
  const purchases = NAV_TABS.find((tab) => tab.value === '/purchases');
  const items = purchases?.kind === 'menu' ? purchases.items : [];
  expect(items).toEqual([
    { labelKey: 'nav.newPurchaseInvoice', action: 'newPurchaseInvoice', minRole: 'LEDGER' },
    { labelKey: 'nav.purchaseInvoices', path: '/purchases/invoices' },
    { labelKey: 'nav.suppliers', path: '/purchases/suppliers' },
  ]);
  expect(resolveActiveTab('/purchases/invoices')).toBe('/purchases');
  expect(resolveActiveTab('/purchases/suppliers')).toBe('/purchases');
  expect(resolveActiveTab('/purchases/suppliers/some-id')).toBe('/purchases');
});

test('lists a new invoice for LEDGER and up, the invoices and the customers in the sales menu', () => {
  const sales = NAV_TABS.find((tab) => tab.value === '/sales');
  const items = sales?.kind === 'menu' ? sales.items : [];
  expect(items).toEqual([
    { labelKey: 'nav.newSalesInvoice', path: '/sales/invoices/new', minRole: 'LEDGER' },
    { labelKey: 'nav.salesInvoices', path: '/sales/invoices' },
    { labelKey: 'nav.customers', path: '/sales/customers' },
  ]);
  expect(resolveActiveTab('/sales/invoices')).toBe('/sales');
  expect(resolveActiveTab('/sales/invoices/new')).toBe('/sales');
  expect(resolveActiveTab('/sales/invoices/some-id')).toBe('/sales');
  expect(resolveActiveTab('/sales/customers/some-id')).toBe('/sales');
});

test('highlights the settings tab on the settings page and its sections', () => {
  expect(resolveActiveTab('/settings')).toBe('/settings');
  expect(resolveActiveTab('/settings/user/general')).toBe('/settings');
  expect(resolveActiveTab('/settings/company/vat-accounts')).toBe('/settings');
});

test('highlights the menu tab that owns the current route', () => {
  expect(resolveActiveTab('/')).toBe('/');
  expect(resolveActiveTab('/accounting/journal')).toBe('/accounting');
  expect(resolveActiveTab('/accounting/bank-statements')).toBe('/accounting');
  expect(resolveActiveTab('/fiscal-years')).toBe('/accounting');
  expect(resolveActiveTab('/accounting/general-ledger')).toBe('/reports');
});

test('fits the dashboard in the window', () => {
  expect(WINDOW_FILLING_PATHS).toContain(DASHBOARD_PATH);
  expect(DASHBOARD_PATH).toBe('/');
  expect(NAV_TABS[0]).toEqual({ kind: 'link', labelKey: 'nav.dashboard', value: DASHBOARD_PATH });
});
