import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { financialStatementsApi } from '../api/financialStatements';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue, Role } from '../types/auth';
import type { FinancialStatement, StatementListItem } from '../types/financialStatement';
import FinancialStatements from './FinancialStatements';

jest.mock('../api/financialStatements');
jest.mock('../auth/AuthContext');

const ITEMS: StatementListItem[] = [
  {
    fiscalYear: { id: 'fy-2026', startDate: '2026-01-01', endDate: '2026-12-31', status: 'OPEN' },
    statement: null,
  },
  {
    fiscalYear: { id: 'fy-2025', startDate: '2025-01-01', endDate: '2025-12-31', status: 'CLOSED' },
    statement: { id: 'st-2025', status: 'DRAFT', finalizedAt: null },
  },
  {
    fiscalYear: { id: 'fy-2024', startDate: '2024-01-01', endDate: '2024-12-31', status: 'CLOSED' },
    statement: { id: 'st-2024', status: 'FINAL', finalizedAt: '2025-03-01T10:00:00Z' },
  },
];

function renderPage(role: Role = 'ACCOUNTANT') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={['/reports/financial-statements']}>
      <Routes>
        <Route path="/reports/financial-statements" element={<FinancialStatements />} />
        <Route path="/reports/financial-statements/:id" element={<p>statement page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const rowOf = (text: string) => screen.getByText(text).closest('tr') as HTMLElement;

beforeEach(() => {
  jest.mocked(financialStatementsApi.list).mockResolvedValue(ITEMS);
});

test('lists the fiscal years with the state of their statements', async () => {
  renderPage();
  expect(await screen.findByText('01.01.2026 – 31.12.2026')).toBeInTheDocument();
  expect(within(rowOf('01.01.2026 – 31.12.2026')).getByText('Avoin')).toBeInTheDocument();
  expect(within(rowOf('01.01.2026 – 31.12.2026')).getByText('Ei aloitettu')).toBeInTheDocument();
  expect(within(rowOf('01.01.2025 – 31.12.2025')).getByText('Luonnos')).toBeInTheDocument();
  expect(within(rowOf('01.01.2024 – 31.12.2024')).getByText('Valmis')).toBeInTheDocument();
});

test('opens a statement that was started', async () => {
  renderPage();
  await screen.findByText('01.01.2025 – 31.12.2025');
  fireEvent.click(within(rowOf('01.01.2025 – 31.12.2025')).getByRole('link', { name: 'Avaa' }));
  expect(await screen.findByText('statement page')).toBeInTheDocument();
});

test('starts a statement for a fiscal year and opens it', async () => {
  jest
    .mocked(financialStatementsApi.create)
    .mockResolvedValue({ id: 'st-2026' } as FinancialStatement);
  renderPage();
  await screen.findByText('01.01.2026 – 31.12.2026');
  fireEvent.click(within(rowOf('01.01.2026 – 31.12.2026')).getByRole('button', { name: 'Aloita' }));
  expect(await screen.findByText('statement page')).toBeInTheDocument();
  expect(financialStatementsApi.create).toHaveBeenCalledWith('fy-2026');
});

test("shows why a statement can't be started", async () => {
  jest
    .mocked(financialStatementsApi.create)
    .mockRejectedValue(new Error('Financial statements can be prepared for a limited company (oy) only'));
  renderPage();
  await screen.findByText('01.01.2026 – 31.12.2026');
  fireEvent.click(within(rowOf('01.01.2026 – 31.12.2026')).getByRole('button', { name: 'Aloita' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('limited company (oy) only');
});

test('offers starting only to an accountant', async () => {
  renderPage('LEDGER');
  await screen.findByText('01.01.2026 – 31.12.2026');
  expect(screen.queryByRole('button', { name: 'Aloita' })).not.toBeInTheDocument();
  expect(screen.getByText(/vaatii kirjanpitäjän oikeudet/)).toBeInTheDocument();
  // Reading a started one is for everyone.
  expect(within(rowOf('01.01.2025 – 31.12.2025')).getByRole('link', { name: 'Avaa' })).toBeInTheDocument();
});
