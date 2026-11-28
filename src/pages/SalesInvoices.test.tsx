import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { salesInvoicesApi } from '../api/salesInvoices';
import { useAuth } from '../auth/AuthContext';
import { formatCurrency } from '../lib/format';
import type { AuthContextValue } from '../types/auth';
import type { SalesInvoice } from '../types/salesInvoice';
import SalesInvoices from './SalesInvoices';

jest.mock('../api/salesInvoices');
jest.mock('../auth/AuthContext');

const invoice = (id: string, overrides: Partial<SalesInvoice> = {}): SalesInvoice =>
  ({
    id,
    kind: 'INVOICE',
    status: 'SENT',
    customerId: 'c1',
    customer: { id: 'c1', name: 'Asiakas Oy' },
    creditedInvoiceId: null,
    invoiceNumber: 1000,
    paymentReference: '10003',
    invoiceDate: '2025-03-10',
    dueDate: '2025-03-24',
    totalAmount: 125.5,
    lines: [],
    ...overrides,
  }) as SalesInvoice;

const SENT = invoice('sent');
const DRAFT = invoice('draft', { status: 'DRAFT', invoiceNumber: null, paymentReference: null });
const NOTE = invoice('note', {
  kind: 'CREDIT_NOTE',
  invoiceNumber: 1001,
  paymentReference: null,
  totalAmount: 25.1,
});

const lastListFilter = () => jest.mocked(salesInvoicesApi.list).mock.calls.at(-1)![0];
const euro = (amount: number) => formatCurrency(amount, 'fi').replace(/\s/g, ' ');

function renderPage() {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role: 'VIEWER' },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={['/sales/invoices']}>
      <Routes>
        <Route path="/sales/invoices" element={<SalesInvoices />} />
        <Route path="/sales/invoices/:id" element={<p>invoice page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest
    .mocked(salesInvoicesApi.list)
    .mockResolvedValue({ data: [SENT, DRAFT, NOTE], meta: { total: 3, take: 25, skip: 0 } });
});

afterEach(() => {
  jest.resetAllMocks();
});

test('lists the newest first, with drafts unnumbered and credit notes tagged and negative', async () => {
  renderPage();
  expect(await screen.findByText('1000')).toBeInTheDocument();
  expect(lastListFilter()).toEqual({
    statuses: [],
    kind: undefined,
    invoiceDateFrom: undefined,
    invoiceDateTo: undefined,
    dueFrom: undefined,
    dueTo: undefined,
    search: undefined,
    sort: 'invoiceDate',
    order: 'desc',
    take: 25,
    skip: 0,
  });
  expect(screen.getByText('–')).toBeInTheDocument();
  expect(screen.getByText('Hyvitys')).toBeInTheDocument();
  expect(screen.getByText(euro(-25.1))).toBeInTheDocument();
  expect(screen.getByText('10003')).toBeInTheDocument();
  expect(within(screen.getByRole('table')).getByText('Luonnos')).toBeInTheDocument();
});

test('filters by status and kind, and sorts by a column', async () => {
  renderPage();
  await screen.findByText('1000');

  fireEvent.click(screen.getByRole('checkbox', { name: 'Luonnos' }));
  await waitFor(() => expect(lastListFilter()).toMatchObject({ statuses: ['DRAFT'], skip: 0 }));

  fireEvent.click(screen.getByRole('radio', { name: 'Hyvityslaskut' }));
  await waitFor(() => expect(lastListFilter()).toMatchObject({ kind: 'CREDIT_NOTE' }));

  fireEvent.click(screen.getByRole('button', { name: 'Summa' }));
  await waitFor(() => expect(lastListFilter()).toMatchObject({ sort: 'totalAmount', order: 'asc' }));
  fireEvent.click(screen.getByRole('button', { name: 'Summa' }));
  await waitFor(() => expect(lastListFilter()).toMatchObject({ order: 'desc' }));
});

test('opens an invoice from its row', async () => {
  renderPage();
  fireEvent.click(await screen.findByText('1000'));
  expect(await screen.findByText('invoice page')).toBeInTheDocument();
});
