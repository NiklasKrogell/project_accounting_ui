import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { ApiError } from '../api/client';
import { customersApi } from '../api/customers';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue, Role } from '../types/auth';
import type { Customer } from '../types/customer';
import Customers from './Customers';

jest.mock('../api/customers');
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

const ALFA = customer('alfa', 'Alfa Oy', { businessId: '1234567-1', city: 'Helsinki' });
const BRAVO = customer('bravo', 'Bravo Oy', { city: 'Tampere' });

const lastListFilter = () => jest.mocked(customersApi.list).mock.calls.at(-1)![0];

function renderPage(role: Role = 'LEDGER') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={['/sales/customers']}>
      <Routes>
        <Route path="/sales/customers" element={<Customers />} />
        <Route path="/sales/customers/:id" element={<p>customer page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  jest
    .mocked(customersApi.list)
    .mockResolvedValue({ data: [ALFA, BRAVO], meta: { total: 2, take: 25, skip: 0 } });
});

afterEach(() => {
  jest.resetAllMocks();
});

test('lists the customers a page at a time and searches on the server', async () => {
  renderPage();
  expect(await screen.findByText('Alfa Oy')).toBeInTheDocument();
  expect(screen.getByText('1234567-1')).toBeInTheDocument();
  expect(lastListFilter()).toEqual({ search: undefined, take: 25, skip: 0 });

  fireEvent.change(screen.getByRole('searchbox', { name: 'Hae' }), { target: { value: 'tampere' } });
  await waitFor(() => expect(lastListFilter()).toEqual({ search: 'tampere', take: 25, skip: 0 }));
});

test('opens a customer from its row', async () => {
  renderPage();
  fireEvent.click(await screen.findByText('Bravo Oy'));
  expect(await screen.findByText('customer page')).toBeInTheDocument();
});

test('adds a customer with the dialog, checking its fields, and opens it', async () => {
  const created = customer('new', 'Uusi Oy');
  jest
    .mocked(customersApi.create)
    .mockRejectedValueOnce(new ApiError('Conflict', 409))
    .mockResolvedValueOnce(created);
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Uusi asiakas' }));
  const dialog = within(await screen.findByRole('dialog'));
  const save = dialog.getByRole('button', { name: 'Tallenna' });
  expect(save).toBeDisabled();

  fireEvent.change(dialog.getByLabelText(/^Nimi/), { target: { value: 'Uusi Oy' } });
  const businessId = dialog.getByLabelText('Y-tunnus');
  fireEvent.change(businessId, { target: { value: '1234567-2' } });
  fireEvent.blur(businessId);
  expect(dialog.getByText('Y-tunnus ei ole oikein: tarkista numerot')).toBeInTheDocument();
  fireEvent.change(businessId, { target: { value: '1234567-1' } });
  fireEvent.change(dialog.getByLabelText('Maksuehto (pv)'), { target: { value: '30' } });

  fireEvent.click(save);
  expect(await dialog.findByText('Asiakas tällä Y-tunnuksella on jo olemassa.')).toBeInTheDocument();
  fireEvent.click(save);
  await waitFor(() =>
    expect(customersApi.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'Uusi Oy', businessId: '1234567-1', paymentTermDays: 30 }),
    ),
  );
  expect(await screen.findByText('customer page')).toBeInTheDocument();
});

test('offers no adding to a VIEWER', async () => {
  renderPage('VIEWER');
  await screen.findByText('Alfa Oy');
  expect(screen.queryByRole('button', { name: 'Uusi asiakas' })).not.toBeInTheDocument();
  expect(screen.getByText(/Voit tarkastella asiakkaita/)).toBeInTheDocument();
});
