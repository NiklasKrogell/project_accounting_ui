import type { Role } from '../../types/auth';

// Actions a nav menu item can trigger instead of navigating. Handled by
// Layout's onAction; the union grows as more action items are added.
export type NavAction = 'newJournalEntry' | 'newPurchaseInvoice';

export interface NavMenuEntry {
  labelKey: string;
  path?: string;
  action?: NavAction;
  minRole?: Role;
}

// A tab is either a plain route link or a dropdown menu. For menu tabs the
// value is either a route prefix (navigation menus — the tab highlights when
// any child route is active) or a synthetic id that resolveActiveTab never
// returns (action menus — the tab indicator never lands on them).
export type NavTab =
  | { kind: 'link'; labelKey: string; value: string }
  | { kind: 'menu'; labelKey: string; value: string; items: NavMenuEntry[] };

export const DASHBOARD_PATH = '/';
export const SETTINGS_PATH = '/settings';
export const BANK_STATEMENTS_PATH = '/accounting/bank-statements';
export const PURCHASE_INVOICES_PATH = '/purchases/invoices';
export const SUPPLIERS_PATH = '/purchases/suppliers';
export const SALES_INVOICES_PATH = '/sales/invoices';
export const NEW_SALES_INVOICE_PATH = '/sales/invoices/new';
export const CUSTOMERS_PATH = '/sales/customers';
export const FINANCIAL_STATEMENTS_PATH = '/reports/financial-statements';

// Pages laid out as panes that scroll on their own. Layout gives them the
// whole area under the tabs, bound to the height of the window, instead of
// the centered content column.
export const WINDOW_FILLING_PATHS: string[] = [
  DASHBOARD_PATH,
  BANK_STATEMENTS_PATH,
  PURCHASE_INVOICES_PATH,
  SALES_INVOICES_PATH,
];

// Single extensibility point for the tab bar: add new tabs and menu items here.
export const NAV_TABS: NavTab[] = [
  { kind: 'link', labelKey: 'nav.dashboard', value: DASHBOARD_PATH },
  {
    kind: 'menu',
    labelKey: 'nav.accounting',
    value: '/accounting',
    items: [
      { labelKey: 'nav.newEntry', action: 'newJournalEntry', minRole: 'LEDGER' },
      { labelKey: 'nav.bankStatements', path: BANK_STATEMENTS_PATH },
      { labelKey: 'nav.journal', path: '/accounting/journal' },
      { labelKey: 'nav.fiscalYears', path: '/fiscal-years' },
      { labelKey: 'nav.chartOfAccounts', path: '/accounting/chart-of-accounts' },
      { labelKey: 'nav.costCenters', path: '/accounting/cost-centers' },
    ],
  },
  {
    kind: 'menu',
    labelKey: 'nav.purchases',
    value: '/purchases',
    items: [
      { labelKey: 'nav.newPurchaseInvoice', action: 'newPurchaseInvoice', minRole: 'LEDGER' },
      { labelKey: 'nav.purchaseInvoices', path: PURCHASE_INVOICES_PATH },
      { labelKey: 'nav.suppliers', path: SUPPLIERS_PATH },
    ],
  },
  {
    kind: 'menu',
    labelKey: 'nav.sales',
    value: '/sales',
    items: [
      // A page of its own, not a dialog: the invoice has a table of rows.
      { labelKey: 'nav.newSalesInvoice', path: NEW_SALES_INVOICE_PATH, minRole: 'LEDGER' },
      { labelKey: 'nav.salesInvoices', path: SALES_INVOICES_PATH },
      { labelKey: 'nav.customers', path: CUSTOMERS_PATH },
    ],
  },
  {
    kind: 'menu',
    labelKey: 'nav.reports',
    value: '/reports',
    items: [
      { labelKey: 'nav.generalLedger', path: '/accounting/general-ledger' },
      { labelKey: 'nav.incomeStatement', path: '/reports/income-statement' },
      { labelKey: 'nav.balanceSheet', path: '/reports/balance-sheet' },
      { labelKey: 'nav.financialStatements', path: FINANCIAL_STATEMENTS_PATH },
    ],
  },
  { kind: 'link', labelKey: 'nav.settings', value: SETTINGS_PATH },
];

// Maps the current pathname to the tab that should be highlighted: exact link
// match first, then the menu tab owning an item with that path, then the tab
// whose value prefixes the path (a menu's child routes, or a link's sub-pages
// such as /settings/general), else '/'.
export function resolveActiveTab(pathname: string): string {
  for (const tab of NAV_TABS) {
    if (tab.kind === 'link' && tab.value === pathname) return tab.value;
  }
  for (const tab of NAV_TABS) {
    if (tab.kind === 'menu' && tab.items.some((item) => item.path === pathname)) return tab.value;
  }
  for (const tab of NAV_TABS) {
    if (tab.value.startsWith('/') && tab.value !== '/' && pathname.startsWith(`${tab.value}/`)) {
      return tab.value;
    }
  }
  return '/';
}
