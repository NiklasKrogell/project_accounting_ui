import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { suppliersApi } from '../api/suppliers';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue, Role } from '../types/auth';
import type { Supplier } from '../types/supplier';
import Suppliers from './Suppliers';

jest.mock('../api/suppliers');
jest.mock('../auth/AuthContext');

const supplier = (id: string, name: string, overrides: Partial<Supplier> = {}): Supplier => ({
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
  iban: null,
  bic: null,
  defaultAccountId: null,
  defaultAccount: null,
  defaultVatRate: null,
  createdAt: '',
  updatedAt: '',
  ...overrides,
});

const ALFA = supplier('alfa', 'Alfa Oy', {
  businessId: '0112038-9',
  vatNumber: 'FI01120389',
  city: 'Helsinki',
  email: 'laskut@alfa.example',
});
const BRAVO = supplier('bravo', 'Bravo Oy', { city: 'Tampere' });

function mockSuppliers(suppliers: Supplier[], total = suppliers.length) {
  jest
    .mocked(suppliersApi.list)
    .mockResolvedValue({ data: suppliers, meta: { total, take: 25, skip: 0 } });
}

const lastListFilter = () => jest.mocked(suppliersApi.list).mock.calls.at(-1)![0];

function renderPage(role: Role = 'LEDGER') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={['/purchases/suppliers']}>
      <Routes>
        <Route path="/purchases/suppliers" element={<Suppliers />} />
        <Route path="/purchases/suppliers/:id" element={<p>supplier page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockSuppliers([ALFA, BRAVO]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('lists the suppliers a page at a time', async () => {
  renderPage();
  expect(await screen.findByText('Alfa Oy')).toBeInTheDocument();
  expect(screen.getByText('0112038-9')).toBeInTheDocument();
  expect(screen.getByText('FI01120389')).toBeInTheDocument();
  expect(screen.getByText('laskut@alfa.example')).toBeInTheDocument();
  expect(screen.getByText('Tampere')).toBeInTheDocument();
  expect(suppliersApi.list).toHaveBeenCalledWith({ search: undefined, take: 25, skip: 0 });
});

test('sends the search once typing pauses, from page one', async () => {
  mockSuppliers([ALFA, BRAVO], 60);
  renderPage();
  await screen.findByText('Alfa Oy');
  fireEvent.click(screen.getByRole('button', { name: /seuraava sivu|next page/i }));
  await waitFor(() => expect(lastListFilter()).toEqual({ search: undefined, take: 25, skip: 25 }));

  fireEvent.change(screen.getByRole('searchbox', { name: 'Hae' }), { target: { value: ' tampere ' } });
  await waitFor(() => expect(lastListFilter()).toEqual({ search: 'tampere', take: 25, skip: 0 }));
  // The old page was never loaded for the new search.
  expect(jest.mocked(suppliersApi.list).mock.calls).not.toContainEqual([
    { search: 'tampere', take: 25, skip: 25 },
  ]);
});

test('says when the search matches nothing', async () => {
  renderPage();
  await screen.findByText('Alfa Oy');
  mockSuppliers([]);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Hae' }), { target: { value: 'zzz' } });
  expect(await screen.findByText('Hakua vastaavia toimittajia ei löytynyt.')).toBeInTheDocument();
});

test('opens the supplier page from a row', async () => {
  renderPage();
  fireEvent.click(await screen.findByText('Bravo Oy'));
  expect(await screen.findByText('supplier page')).toBeInTheDocument();
});

test('offers adding only to LEDGER and up', async () => {
  renderPage('VIEWER');
  await screen.findByText('Alfa Oy');
  expect(screen.queryByRole('button', { name: 'Uusi toimittaja' })).not.toBeInTheDocument();
  expect(screen.getByText(/Voit tarkastella toimittajia/)).toBeInTheDocument();
});
