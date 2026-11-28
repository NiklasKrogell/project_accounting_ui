import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '../../i18n';
import { ApiError } from '../../api/client';
import { accountsApi } from '../../api/accounts';
import { companySettingsApi } from '../../api/companySettings';
import { suppliersApi } from '../../api/suppliers';
import type { Account } from '../../types/account';
import type { Supplier } from '../../types/supplier';
import { SupplierDialog, type SupplierDialogTarget } from './SupplierDialog';

jest.mock('../../api/accounts');
jest.mock('../../api/companySettings');
jest.mock('../../api/suppliers');

const ACCOUNT = { id: 'acc-4000', number: '4000', name: 'Ostot' } as Account;

const SUPPLIER: Supplier = {
  id: 'alfa',
  name: 'Alfa Oy',
  businessId: '0112038-9',
  vatNumber: 'FI01120389',
  email: 'laskut@alfa.example',
  phone: '040 123',
  streetAddress: 'Katu 1',
  postalCode: '00100',
  city: 'Helsinki',
  country: 'FI',
  iban: 'FI2112345600000785',
  bic: 'NDEAFIHH',
  defaultAccountId: 'acc-4000',
  defaultAccount: { id: 'acc-4000', number: '4000', name: 'Ostot' },
  defaultVatRate: 25.5,
  createdAt: '',
  updatedAt: '',
};

function renderDialog(target: SupplierDialogTarget, vatRegistered = true) {
  jest.mocked(accountsApi.list).mockResolvedValue([ACCOUNT]);
  jest
    .mocked(companySettingsApi.get)
    .mockResolvedValue({ vatRegistered } as Awaited<ReturnType<typeof companySettingsApi.get>>);
  const onSaved = jest.fn();
  render(<SupplierDialog target={target} onClose={jest.fn()} onSaved={onSaved} />);
  return { onSaved };
}

const input = (label: string) => screen.getByLabelText(label, { exact: false, selector: 'input' });
const save = () => screen.getByRole('button', { name: 'Tallenna' });

function type(label: string, value: string) {
  fireEvent.change(input(label), { target: { value } });
  fireEvent.blur(input(label));
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('checks a Finnish business ID, its VAT number, the IBAN and the email', async () => {
  renderDialog({ mode: 'create' });
  await waitFor(() => expect(companySettingsApi.get).toHaveBeenCalled());
  type('Nimi', 'Uusi Oy');
  expect(save()).toBeEnabled();

  type('Y-tunnus', '0112038-8');
  expect(screen.getByText('Y-tunnus ei ole oikein: tarkista numerot')).toBeInTheDocument();
  type('Y-tunnus', '0112038-9');
  type('ALV-numero', 'FI12345678');
  expect(screen.getByText('Y-tunnuksen mukainen ALV-numero on FI01120389')).toBeInTheDocument();
  type('ALV-numero', 'FI01120389');
  type('IBAN', 'FI21 1234 5600 0007 86');
  expect(screen.getByText('IBAN ei ole oikein: tarkista numerot')).toBeInTheDocument();
  type('IBAN', '');
  type('Sähköposti', 'laskut@');
  expect(screen.getByText('Sähköpostiosoite ei ole oikean muotoinen')).toBeInTheDocument();
  expect(save()).toBeDisabled();
});

test('sends every field when editing, normalized', async () => {
  jest.mocked(suppliersApi.update).mockResolvedValue({ ...SUPPLIER, city: 'Espoo' });
  const { onSaved } = renderDialog({ mode: 'edit', supplier: SUPPLIER });
  expect(input('Nimi')).toHaveValue('Alfa Oy');
  await waitFor(() => expect(input('Oletustili')).toHaveValue('4000 Ostot'));
  type('Kunta', ' Espoo ');
  type('BIC', 'nda sfihh');
  fireEvent.click(save());

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(suppliersApi.update).toHaveBeenCalledWith('alfa', {
    name: 'Alfa Oy',
    businessId: '0112038-9',
    vatNumber: 'FI01120389',
    email: 'laskut@alfa.example',
    phone: '040 123',
    streetAddress: 'Katu 1',
    postalCode: '00100',
    city: 'Espoo',
    country: 'FI',
    iban: 'FI2112345600000785',
    bic: 'NDASFIHH',
    defaultAccountId: 'acc-4000',
    defaultVatRate: 25.5,
  });
});

test('shows a business ID already in use', async () => {
  jest.mocked(suppliersApi.create).mockRejectedValue(new ApiError('Conflict', 409));
  renderDialog({ mode: 'create' });
  type('Nimi', 'Kopio Oy');
  fireEvent.click(save());
  expect(
    await screen.findByText('Toimittaja tällä Y-tunnuksella on jo olemassa.'),
  ).toBeInTheDocument();
});

test('keeps the default VAT rate out of reach when the company is not VAT-registered', async () => {
  jest.mocked(suppliersApi.update).mockResolvedValue(SUPPLIER);
  const { onSaved } = renderDialog({ mode: 'edit', supplier: SUPPLIER }, false);
  expect(
    await screen.findByText('Yritys ei ole arvonlisäverovelvollinen, joten oletus-ALV:ta ei käytetä.'),
  ).toBeInTheDocument();
  fireEvent.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  // The stored rate is kept.
  expect(jest.mocked(suppliersApi.update).mock.calls[0][1].defaultVatRate).toBe(25.5);
});
