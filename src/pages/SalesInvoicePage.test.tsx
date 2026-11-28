import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { accountsApi } from '../api/accounts';
import { bankAccountsApi } from '../api/bankAccounts';
import { companySettingsApi } from '../api/companySettings';
import { costCentersApi } from '../api/costCenters';
import { customersApi } from '../api/customers';
import { journalEntriesApi } from '../api/journalEntries';
import { salesInvoicesApi } from '../api/salesInvoices';
import { salesSettingsApi } from '../api/salesSettings';
import { useAuth } from '../auth/AuthContext';
import { formatCurrency } from '../lib/format';
import { todayIso } from '../lib/salesInvoice';
import type { Account } from '../types/account';
import type { AuthContextValue, Role } from '../types/auth';
import type { BankAccount } from '../types/bankAccount';
import type { Customer } from '../types/customer';
import type { SalesInvoice } from '../types/salesInvoice';
import SalesInvoicePage from './SalesInvoicePage';

jest.mock('../api/accounts');
jest.mock('../api/bankAccounts');
jest.mock('../api/companySettings');
jest.mock('../api/costCenters');
jest.mock('../api/customers');
jest.mock('../api/journalEntries');
jest.mock('../api/salesInvoices');
jest.mock('../api/salesSettings');
jest.mock('../auth/AuthContext');

const customer = (id: string, name: string, overrides: Partial<Customer> = {}): Customer => ({
  id,
  name,
  businessId: null,
  vatNumber: null,
  email: null,
  phone: null,
  streetAddress: null,
  postalCode: null,
  city: null,
  country: 'FI',
  eInvoiceAddress: null,
  eInvoiceOperator: null,
  paymentTermDays: null,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const ASIAKAS = customer('c1', 'Asiakas Oy');
const KUUKAUSI = customer('c2', 'Kuukausi Oy', { paymentTermDays: 30 });

const SALES: Account = {
  id: 'a3000',
  number: '3000',
  name: 'Myynti',
  accountGroupId: 'g',
  defaultVatRate: 25.5,
  accountGroup: {
    id: 'g',
    name: 'Liikevaihto',
    mainClass: 'REVENUE',
    incomeStatementSubItem: null,
    balanceSheetItem: null,
  },
  createdAt: '',
  updatedAt: '',
} as Account;

const BANK: BankAccount = {
  id: 'b1',
  name: 'Käyttötili',
  iban: 'FI2112345600000785',
  bic: 'NDEAFIHH',
  accountId: 'x',
  isActive: true,
  createdAt: '',
  updatedAt: '',
};

const invoice = (overrides: Partial<SalesInvoice> = {}): SalesInvoice => ({
  id: 'inv1',
  kind: 'INVOICE',
  status: 'DRAFT',
  customerId: 'c1',
  customer: { id: 'c1', name: 'Asiakas Oy' },
  creditedInvoiceId: null,
  invoiceNumber: null,
  paymentReference: null,
  invoiceDate: '2025-03-10',
  deliveryDate: null,
  dueDate: '2025-03-24',
  paymentTermDays: 14,
  penaltyInterestRate: 11.5,
  buyerReference: null,
  description: '',
  bankAccountId: 'b1',
  iban: null,
  bic: null,
  buyer: null,
  seller: null,
  totalAmount: 125.5,
  netTotal: 100,
  vatTotal: 25.5,
  grossTotal: 125.5,
  journalEntryId: null,
  createdById: 'u',
  issuedById: null,
  issuedAt: null,
  paidById: null,
  paidAt: null,
  paymentDate: null,
  createdAt: '',
  updatedAt: '',
  lines: [
    {
      id: 'l1',
      description: 'Työ',
      quantity: 2,
      unit: 'h',
      unitPrice: 50,
      discountPercent: 0,
      vatRate: 25.5,
      vatReason: null,
      accountId: 'a3000',
      costCenterId: null,
      amount: 100,
      vatAmount: 25.5,
    },
  ],
  creditedInvoice: null,
  creditNotes: [],
  creditedTotal: 0,
  ...overrides,
});

const SENT = invoice({
  status: 'SENT',
  invoiceNumber: 1000,
  paymentReference: '10003',
  iban: 'FI2112345600000785',
  bic: 'NDEAFIHH',
  journalEntryId: 'je1',
  issuedAt: '2025-03-10T10:00:00Z',
  buyer: {
    name: 'Asiakas Oy',
    businessId: '1234567-1',
    vatNumber: 'FI12345671',
    streetAddress: null,
    postalCode: null,
    city: null,
    country: 'FI',
  },
  seller: {
    name: 'Myyjä Oy',
    businessId: '2345678-0',
    vatNumber: 'FI23456780',
    streetAddress: 'Katu 1',
    postalCode: '00100',
    city: 'Helsinki',
    country: 'FI',
  },
});

function renderAt(path: string, role: Role = 'LEDGER') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/sales/invoices/:id" element={<SalesInvoicePage />} />
        <Route path="/sales/invoices" element={<p>the list</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest.mocked(customersApi.list).mockResolvedValue({
    data: [ASIAKAS, KUUKAUSI],
    meta: { total: 2, take: null, skip: 0 },
  });
  jest.mocked(accountsApi.list).mockResolvedValue([SALES]);
  jest.mocked(costCentersApi.list).mockResolvedValue([]);
  jest.mocked(bankAccountsApi.list).mockResolvedValue([BANK]);
  jest.mocked(salesSettingsApi.get).mockResolvedValue({
    defaultPaymentTermDays: 14,
    penaltyInterestRate: 11.5,
    defaultBankAccountId: 'b1',
    nextInvoiceNumber: 1000,
  });
  jest.mocked(companySettingsApi.get).mockResolvedValue({ vatRegistered: true });
  jest.mocked(journalEntriesApi.get).mockResolvedValue({
    id: 'je1',
    voucherType: 'SALES',
    voucherNumber: 7,
  } as never);
});

afterEach(() => {
  jest.resetAllMocks();
});

// As Testing Library reads it: the no-break space of the format as a space.
const euro = (amount: number) => formatCurrency(amount, 'fi').replace(/\s/g, ' ');

// The form has loaded once its rows are there.
const formLoaded = () => screen.findAllByLabelText('Määrä');

function pickAccount() {
  fireEvent.mouseDown(screen.getByPlaceholderText('Tili'));
  fireEvent.click(screen.getByRole('option', { name: '3000 Myynti' }));
}

test('writes a new invoice with live totals and saves the whole body', async () => {
  jest.mocked(salesInvoicesApi.create).mockResolvedValue(invoice());
  renderAt('/sales/invoices/new?customerId=c1');
  await formLoaded();

  expect(screen.getByRole('heading', { name: 'Uusi myyntilasku' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: /^Asiakas/ })).toHaveValue('Asiakas Oy');
  expect(screen.getByLabelText(/^Maksuehto/)).toHaveValue('14');

  fireEvent.change(screen.getByLabelText('Kuvaus'), { target: { value: 'Työ' } });
  fireEvent.change(screen.getByLabelText('Määrä'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('à-hinta (alv 0 %)'), { target: { value: '50' } });
  pickAccount();

  const totals = screen.getByLabelText('Yhteensä');
  expect(within(totals).getByText(euro(100))).toBeInTheDocument();
  expect(within(totals).getByText(euro(125.5))).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Tallenna' }));
  await waitFor(() =>
    expect(salesInvoicesApi.create).toHaveBeenCalledWith({
      customerId: 'c1',
      invoiceDate: todayIso(),
      deliveryDate: null,
      paymentTermDays: 14,
      penaltyInterestRate: 11.5,
      bankAccountId: 'b1',
      buyerReference: null,
      description: '',
      lines: [
        {
          description: 'Työ',
          quantity: 2,
          unit: '',
          unitPrice: 50,
          discountPercent: 0,
          vatRate: 25.5,
          vatReason: null,
          accountId: 'a3000',
          costCenterId: null,
        },
      ],
    }),
  );
  // It is now a draft of its own.
  expect(await screen.findByRole('heading', { name: 'Myyntilasku (luonnos)' })).toBeInTheDocument();
});

test("takes the customer's payment term until the term is set by hand", async () => {
  renderAt('/sales/invoices/new');
  await formLoaded();
  const term = screen.getByLabelText(/^Maksuehto/);
  expect(term).toHaveValue('14');

  fireEvent.mouseDown(screen.getByRole('combobox', { name: /^Asiakas/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Kuukausi Oy' }));
  expect(term).toHaveValue('30');

  fireEvent.change(term, { target: { value: '7' } });
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /^Asiakas/ }));
  fireEvent.click(screen.getByRole('option', { name: 'Asiakas Oy' }));
  expect(term).toHaveValue('7');
});

test('asks for a VAT reason on a 0 % row only, and checks the numbers', async () => {
  renderAt('/sales/invoices/new?customerId=c1');
  await formLoaded();
  expect(screen.queryByRole('combobox', { name: 'ALV-peruste' })).not.toBeInTheDocument();

  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'ALV %' }));
  fireEvent.click(screen.getByRole('option', { name: '0 %' }));
  expect(screen.getByRole('combobox', { name: 'ALV-peruste' })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Määrä'), { target: { value: '1,0001' } });
  fireEvent.change(screen.getByLabelText('à-hinta (alv 0 %)'), { target: { value: 'kymppi' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tallenna' }));

  expect(await screen.findByText('Enintään 3 desimaalia')).toBeInTheDocument();
  expect(screen.getByText('Anna luku, esim. 1,5')).toBeInTheDocument();
  expect(screen.getByText('Valitse peruste')).toBeInTheDocument();
  expect(screen.getAllByText('Pakollinen tieto').length).toBeGreaterThan(0);
  expect(salesInvoicesApi.create).not.toHaveBeenCalled();
});

test('sends a draft after asking, and then shows it as sent', async () => {
  jest.mocked(salesInvoicesApi.get).mockResolvedValue(invoice());
  jest.mocked(salesInvoicesApi.setStatus).mockResolvedValue(SENT);
  renderAt('/sales/invoices/inv1');
  await formLoaded();
  expect(screen.getByLabelText('Määrä')).toHaveValue('2');

  fireEvent.click(screen.getByRole('button', { name: 'Lähetä' }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(dialog.getByText(/hyvityslaskulla/)).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'Lähetä' }));

  await waitFor(() =>
    expect(salesInvoicesApi.setStatus).toHaveBeenCalledWith('inv1', { status: 'SENT' }),
  );
  // Nothing changed, so nothing was saved first.
  expect(salesInvoicesApi.update).not.toHaveBeenCalled();
  expect(await screen.findByRole('heading', { name: 'Myyntilasku 1000' })).toBeInTheDocument();
  expect(screen.getByText('10003')).toBeInTheDocument();
  expect(await screen.findByText('Myynti 7')).toBeInTheDocument();
});

test('marks a sent invoice paid and credits it into a draft credit note', async () => {
  const creditNote = invoice({
    id: 'cn1',
    kind: 'CREDIT_NOTE',
    creditedInvoiceId: 'inv1',
    creditedInvoice: { id: 'inv1', invoiceNumber: 1000 },
    paymentTermDays: 0,
    penaltyInterestRate: 0,
  });
  jest.mocked(salesInvoicesApi.get).mockImplementation(async (id) => (id === 'cn1' ? creditNote : SENT));
  jest.mocked(salesInvoicesApi.setStatus).mockResolvedValue({
    ...SENT,
    status: 'PAID',
    paymentDate: '2025-03-20',
  });
  jest.mocked(salesInvoicesApi.createCreditNote).mockResolvedValue(creditNote);
  renderAt('/sales/invoices/inv1');

  fireEvent.click(await screen.findByRole('button', { name: 'Merkitse maksetuksi' }));
  const paid = within(await screen.findByRole('dialog'));
  fireEvent.change(paid.getByLabelText('Maksupäivä'), { target: { value: '2025-03-20' } });
  fireEvent.click(paid.getByRole('button', { name: 'Merkitse' }));
  await waitFor(() =>
    expect(salesInvoicesApi.setStatus).toHaveBeenCalledWith('inv1', {
      status: 'PAID',
      paymentDate: '2025-03-20',
    }),
  );
  expect(await screen.findByRole('button', { name: 'Poista maksumerkintä' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Hyvitä' }));
  const credit = within(await screen.findByRole('dialog'));
  fireEvent.change(credit.getByLabelText('Hyvityslaskun päivämäärä'), {
    target: { value: '2025-03-25' },
  });
  fireEvent.click(credit.getByRole('button', { name: 'Tee hyvityslasku' }));
  await waitFor(() =>
    expect(salesInvoicesApi.createCreditNote).toHaveBeenCalledWith('inv1', '2025-03-25'),
  );
  expect(await screen.findByRole('heading', { name: 'Hyvityslasku (luonnos)' })).toBeInTheDocument();
  // A credit note stays with its invoice's customer and has no term.
  await formLoaded();
  expect(screen.getByRole('combobox', { name: /^Asiakas/ })).toBeDisabled();
  expect(screen.queryByLabelText(/^Maksuehto/)).not.toBeInTheDocument();
});

test('shows a draft read-only to a VIEWER', async () => {
  jest.mocked(salesInvoicesApi.get).mockResolvedValue(invoice());
  renderAt('/sales/invoices/inv1', 'VIEWER');
  await formLoaded();
  expect(screen.getByText(/Voit tarkastella laskuja/)).toBeInTheDocument();
  expect(screen.getByLabelText('Määrä')).toBeDisabled();
  expect(screen.queryByRole('button', { name: 'Tallenna' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Lisää rivi' })).not.toBeInTheDocument();
});

test('deletes a draft after asking and goes back to the list', async () => {
  jest.mocked(salesInvoicesApi.get).mockResolvedValue(invoice());
  jest.mocked(salesInvoicesApi.remove).mockResolvedValue(undefined);
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  renderAt('/sales/invoices/inv1');
  await formLoaded();
  fireEvent.click(screen.getByRole('button', { name: 'Poista luonnos' }));
  await waitFor(() => expect(salesInvoicesApi.remove).toHaveBeenCalledWith('inv1'));
  expect(await screen.findByText('the list')).toBeInTheDocument();
});
