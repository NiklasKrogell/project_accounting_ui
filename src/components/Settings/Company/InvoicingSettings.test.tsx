import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '../../../i18n';
import { accountsApi } from '../../../api/accounts';
import { bankAccountsApi } from '../../../api/bankAccounts';
import { chartOfAccountsApi } from '../../../api/chartOfAccounts';
import { salesSettingsApi } from '../../../api/salesSettings';
import { useAuth } from '../../../auth/AuthContext';
import type { Account } from '../../../types/account';
import type { AuthContextValue, Role } from '../../../types/auth';
import type { BankAccount } from '../../../types/bankAccount';
import { InvoicingSettings } from './InvoicingSettings';

jest.mock('../../../api/accounts');
jest.mock('../../../api/bankAccounts');
jest.mock('../../../api/chartOfAccounts');
jest.mock('../../../api/salesSettings');
jest.mock('../../../auth/AuthContext');

const account = (id: string, number: string, name: string) =>
  ({ id, number, name, accountGroupId: null, defaultVatRate: null }) as Account;
const RECEIVABLES = account('a1700', '1700', 'Myyntisaamiset');
const OTHER = account('a1710', '1710', 'Muut saamiset');

const bank = (id: string, name: string, isActive = true): BankAccount => ({
  id,
  name,
  iban: 'FI2112345600000785',
  bic: null,
  accountId: 'x',
  isActive,
  createdAt: '',
  updatedAt: '',
});

const SETTINGS = {
  defaultPaymentTermDays: 14,
  penaltyInterestRate: 11.5,
  defaultBankAccountId: null,
  nextInvoiceNumber: 1000,
};

function renderSection(role: Role) {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(<InvoicingSettings />);
}

beforeEach(() => {
  jest.mocked(accountsApi.list).mockResolvedValue([RECEIVABLES, OTHER]);
  jest.mocked(bankAccountsApi.list).mockResolvedValue([bank('b1', 'Käyttötili'), bank('b2', 'Vanha', false)]);
  jest.mocked(salesSettingsApi.get).mockResolvedValue(SETTINGS);
  jest
    .mocked(chartOfAccountsApi.getTradeReceivablesAccount)
    .mockResolvedValue({ tradeReceivablesAccountId: 'a1700' });
});

afterEach(() => {
  jest.resetAllMocks();
});

test('shows the settings and saves only what changed', async () => {
  jest.mocked(salesSettingsApi.update).mockResolvedValue({ ...SETTINGS, defaultPaymentTermDays: 21, penaltyInterestRate: 10.5 });
  renderSection('ACCOUNTANT');
  const term = await screen.findByLabelText('Maksuehto (pv)');
  await waitFor(() => expect(term).toHaveValue('14'));
  expect(screen.getByLabelText('Viivästyskorko %')).toHaveValue('11,5');
  expect(screen.getByLabelText('Seuraava laskunumero')).toHaveValue('1000');
  expect(screen.getByRole('combobox', { name: 'Myyntisaamisten tili' })).toHaveValue('1700 Myyntisaamiset');

  fireEvent.change(term, { target: { value: '21' } });
  fireEvent.change(screen.getByLabelText('Viivästyskorko %'), { target: { value: '10,5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tallenna' }));
  await waitFor(() =>
    expect(salesSettingsApi.update).toHaveBeenCalledWith({
      defaultPaymentTermDays: 21,
      penaltyInterestRate: 10.5,
    }),
  );
  expect(chartOfAccountsApi.setTradeReceivablesAccount).not.toHaveBeenCalled();
});

test('refuses a next invoice number under 100', async () => {
  renderSection('ACCOUNTANT');
  const number = await screen.findByLabelText('Seuraava laskunumero');
  await waitFor(() => expect(number).toHaveValue('1000'));
  fireEvent.change(number, { target: { value: '99' } });
  expect(screen.getByText('Anna kokonaisluku, vähintään 100')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Tallenna' })).toBeDisabled();
});

test('lets a LEDGER change only the receivables account', async () => {
  jest
    .mocked(chartOfAccountsApi.setTradeReceivablesAccount)
    .mockResolvedValue({ tradeReceivablesAccountId: 'a1710' });
  renderSection('LEDGER');
  const term = await screen.findByLabelText('Maksuehto (pv)');
  await waitFor(() => expect(term).toHaveValue('14'));
  expect(term).toBeDisabled();

  const receivables = screen.getByRole('combobox', { name: 'Myyntisaamisten tili' });
  fireEvent.mouseDown(receivables);
  fireEvent.click(screen.getByRole('option', { name: '1710 Muut saamiset' }));
  fireEvent.click(screen.getByRole('button', { name: 'Tallenna' }));
  await waitFor(() =>
    expect(chartOfAccountsApi.setTradeReceivablesAccount).toHaveBeenCalledWith({
      tradeReceivablesAccountId: 'a1710',
    }),
  );
  expect(salesSettingsApi.update).not.toHaveBeenCalled();
});

test('is read-only for a VIEWER', async () => {
  renderSection('VIEWER');
  expect(await screen.findByText(/Voit tarkastella laskutuksen asetuksia/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tallenna' })).not.toBeInTheDocument();
});
