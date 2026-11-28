import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import '../i18n';
import { customersApi } from '../api/customers';
import { salesInvoicesApi } from '../api/salesInvoices';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue, Role } from '../types/auth';
import type { Customer } from '../types/customer';
import type { SalesInvoice } from '../types/salesInvoice';
import CustomerDetail from './CustomerDetail';

jest.mock('../api/customers');
jest.mock('../api/salesInvoices');
jest.mock('../auth/AuthContext');

const CUSTOMER: Customer = {
  id: 'c1',
  name: 'Asiakas Oy',
  businessId: '1234567-1',
  vatNumber: 'FI12345671',
  email: 'laskut@asiakas.fi',
  phone: null,
  streetAddress: 'Katu 1',
  postalCode: '00100',
  city: 'Helsinki',
  country: 'FI',
  eInvoiceAddress: '003712345671',
  eInvoiceOperator: null,
  paymentTermDays: 30,
  createdAt: '',
  updatedAt: '',
  invoiceCount: 0,
};

const INVOICE = {
  id: 'inv1',
  kind: 'INVOICE',
  status: 'SENT',
  customerId: 'c1',
  customer: { id: 'c1', name: 'Asiakas Oy' },
  invoiceNumber: 1000,
  paymentReference: null,
  invoiceDate: '2025-03-10',
  dueDate: '2025-04-09',
  totalAmount: 125.5,
  lines: [],
} as unknown as SalesInvoice;

function Where() {
  const location = useLocation();
  return <p>{`at ${location.pathname}${location.search}`}</p>;
}

function renderPage(role: Role = 'LEDGER') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={['/sales/customers/c1']}>
      <Routes>
        <Route path="/sales/customers/:id" element={<CustomerDetail />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  jest.resetAllMocks();
});

test("shows the customer's details and its invoices", async () => {
  jest.mocked(customersApi.get).mockResolvedValue(CUSTOMER);
  jest
    .mocked(salesInvoicesApi.list)
    .mockResolvedValue({ data: [INVOICE], meta: { total: 1, take: 25, skip: 0 } });
  renderPage();
  expect(await screen.findByRole('heading', { name: 'Asiakas Oy' })).toBeInTheDocument();
  expect(screen.getByText('30 pv')).toBeInTheDocument();
  expect(screen.getByText('003712345671')).toBeInTheDocument();
  expect(await screen.findByText('1000')).toBeInTheDocument();
  expect(jest.mocked(salesInvoicesApi.list).mock.calls[0]![0]).toMatchObject({ customerId: 'c1' });

  fireEvent.click(screen.getByText('1000'));
  expect(await screen.findByText('at /sales/invoices/inv1')).toBeInTheDocument();
});

test('starts a new invoice to the customer', async () => {
  jest.mocked(customersApi.get).mockResolvedValue(CUSTOMER);
  jest.mocked(salesInvoicesApi.list).mockResolvedValue({ data: [], meta: { total: 0, take: 25, skip: 0 } });
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Uusi lasku' }));
  expect(await screen.findByText('at /sales/invoices/new?customerId=c1')).toBeInTheDocument();
});

test('deletes a customer without invoices, and not one with', async () => {
  jest.mocked(customersApi.get).mockResolvedValue({ ...CUSTOMER, invoiceCount: 2 });
  jest.mocked(salesInvoicesApi.list).mockResolvedValue({ data: [], meta: { total: 0, take: 25, skip: 0 } });
  renderPage();
  expect(await screen.findByRole('button', { name: 'Poista' })).toBeDisabled();
});

test('deletes after asking and goes back to the list', async () => {
  jest.mocked(customersApi.get).mockResolvedValue(CUSTOMER);
  jest.mocked(customersApi.remove).mockResolvedValue(undefined);
  jest.mocked(salesInvoicesApi.list).mockResolvedValue({ data: [], meta: { total: 0, take: 25, skip: 0 } });
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Poista' }));
  await waitFor(() => expect(customersApi.remove).toHaveBeenCalledWith('c1'));
  expect(await screen.findByText('at /sales/customers')).toBeInTheDocument();
});

test('offers a VIEWER nothing to change', async () => {
  jest.mocked(customersApi.get).mockResolvedValue(CUSTOMER);
  jest.mocked(salesInvoicesApi.list).mockResolvedValue({ data: [], meta: { total: 0, take: 25, skip: 0 } });
  renderPage('VIEWER');
  await screen.findByRole('heading', { name: 'Asiakas Oy' });
  expect(screen.queryByRole('button', { name: 'Muokkaa' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Uusi lasku' })).not.toBeInTheDocument();
});
