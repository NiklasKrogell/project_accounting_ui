import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { ApiError } from '../api/client';
import { accountsApi } from '../api/accounts';
import { companySettingsApi } from '../api/companySettings';
import { purchaseInvoicesApi } from '../api/purchaseInvoices';
import { suppliersApi } from '../api/suppliers';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue, Role } from '../types/auth';
import type { PurchaseInvoice } from '../types/purchaseInvoice';
import type { Supplier } from '../types/supplier';
import SupplierDetail from './SupplierDetail';

jest.mock('../api/accounts');
jest.mock('../api/companySettings');
jest.mock('../api/purchaseInvoices');
jest.mock('../api/suppliers');
jest.mock('../auth/AuthContext');

const SUPPLIER: Supplier = {
  id: 'alfa',
  name: 'Alfa Oy',
  businessId: '0112038-9',
  vatNumber: 'FI01120389',
  email: 'laskut@alfa.example',
  phone: null,
  streetAddress: 'Katu 1',
  postalCode: '00100',
  city: 'Helsinki',
  country: 'FI',
  iban: 'FI2112345600000785',
  bic: 'NDEAFIHH',
  defaultAccountId: null,
  defaultAccount: null,
  defaultVatRate: 25.5,
  createdAt: '',
  updatedAt: '',
  invoiceCount: 0,
};

const INVOICE = {
  id: 'inv-1',
  supplierId: 'alfa',
  supplier: { id: 'alfa', name: 'Alfa Oy' },
  invoiceNumber: 'A-1001',
  paymentReference: null,
  invoiceDate: '2025-03-10',
  entryDate: '2025-03-10',
  dueDate: '2025-03-24',
  totalAmount: 125.5,
  status: 'NEW',
} as PurchaseInvoice;

// A supplier to find, or the error its lookup fails with.
function renderPage(supplier: Supplier | ApiError = SUPPLIER, role: Role = 'LEDGER') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  if (supplier instanceof ApiError) jest.mocked(suppliersApi.get).mockRejectedValue(supplier);
  else jest.mocked(suppliersApi.get).mockResolvedValue(supplier);
  render(
    <MemoryRouter initialEntries={['/purchases/suppliers/alfa']}>
      <Routes>
        <Route path="/purchases/suppliers" element={<p>supplier list</p>} />
        <Route path="/purchases/suppliers/:id" element={<SupplierDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest
    .mocked(purchaseInvoicesApi.list)
    .mockResolvedValue({ data: [INVOICE], meta: { total: 1, take: 25, skip: 0 } });
  jest.mocked(accountsApi.list).mockResolvedValue([]);
  jest
    .mocked(companySettingsApi.get)
    .mockResolvedValue({ vatRegistered: true } as Awaited<ReturnType<typeof companySettingsApi.get>>);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("shows the supplier's details and its invoices", async () => {
  renderPage();
  expect(await screen.findByRole('heading', { name: 'Alfa Oy' })).toBeInTheDocument();
  expect(screen.getByText('0112038-9')).toBeInTheDocument();
  expect(screen.getByText('Katu 1, 00100 Helsinki, FI')).toBeInTheDocument();
  expect(screen.getByText('FI21 1234 5600 0007 85')).toBeInTheDocument();
  expect(screen.getByText('25,5 %')).toBeInTheDocument();
  expect(screen.getByText('Ei oletusta')).toBeInTheDocument();
  expect(await screen.findByText('A-1001')).toBeInTheDocument();
  expect(purchaseInvoicesApi.list).toHaveBeenCalledWith({
    supplierId: 'alfa',
    sort: 'invoiceDate',
    order: 'desc',
    take: 25,
    skip: 0,
  });
  // Every invoice here is the supplier's: no supplier column.
  expect(screen.queryByRole('columnheader', { name: 'Toimittaja' })).not.toBeInTheDocument();
});

test('edits the supplier and shows what was saved', async () => {
  jest.mocked(suppliersApi.update).mockResolvedValue({ ...SUPPLIER, name: 'Alfa Oyj' });
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Muokkaa' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Nimi', { exact: false, selector: 'input' }), {
    target: { value: 'Alfa Oyj' },
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Tallenna' }));
  expect(await screen.findByRole('heading', { name: 'Alfa Oyj' })).toBeInTheDocument();
  expect(suppliersApi.update).toHaveBeenCalledWith('alfa', expect.objectContaining({ name: 'Alfa Oyj' }));
});

test('deletes the supplier after asking, and goes back to the list', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  jest.mocked(suppliersApi.remove).mockResolvedValue(undefined);
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Poista' }));
  expect(window.confirm).toHaveBeenCalledWith('Poistetaanko toimittaja Alfa Oy?');
  expect(await screen.findByText('supplier list')).toBeInTheDocument();
  expect(suppliersApi.remove).toHaveBeenCalledWith('alfa');
});

test('keeps a supplier with invoices from being deleted', async () => {
  renderPage({ ...SUPPLIER, invoiceCount: 2 });
  expect(await screen.findByRole('button', { name: 'Poista' })).toBeDisabled();
});

test('shows the 409 of a supplier that got invoices meanwhile', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  jest.mocked(suppliersApi.remove).mockRejectedValue(new ApiError('Conflict', 409));
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Poista' }));
  expect(
    await screen.findByText('Toimittajalla on ostolaskuja, joten sitä ei voi poistaa.'),
  ).toBeInTheDocument();
});

test('offers no edit or delete to a VIEWER', async () => {
  renderPage(SUPPLIER, 'VIEWER');
  await screen.findByRole('heading', { name: 'Alfa Oy' });
  expect(screen.queryByRole('button', { name: 'Muokkaa' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Poista' })).not.toBeInTheDocument();
});

test('says when the supplier is not found', async () => {
  renderPage(new ApiError('Supplier not found', 404));
  expect(await screen.findByText('Toimittajaa ei löytynyt.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Takaisin toimittajiin' })).toBeInTheDocument();
});
