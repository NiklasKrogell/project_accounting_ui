import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '../i18n';
import { cashFlowForecastApi } from '../api/cashFlowForecast';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue } from '../types/auth';
import type { CashFlowForecast } from '../types/cashFlowForecast';
import Dashboard from './Dashboard';

jest.mock('../api/cashFlowForecast');
jest.mock('../auth/AuthContext');
// The chart needs a laid-out page to draw in; its own test covers it.
jest.mock('../components/Dashboard/CashFlowForecastChart', () => ({
  CashFlowForecastChart: ({ series }: { series: unknown[] }) => (
    <div data-testid="forecast-chart">{series.length} days</div>
  ),
}));

function forecast(days: 30 | 60 | 90 = 30): CashFlowForecast {
  return {
    today: '2026-12-09',
    days,
    openingBalance: 849.6,
    cashBookedThrough: '2026-12-08',
    closingBalance: 1349.6,
    lowestBalance: { amount: 969.6, date: '2026-12-09' },
    totals: { inflow: 700, outflow: 200 },
    overdue: { receivables: { amount: 200, count: 1 }, payables: { amount: 80, count: 1 } },
    series: Array.from({ length: days }, (_, i) => ({
      date: `2026-12-${String(9 + (i % 20)).padStart(2, '0')}`,
      inflow: 0,
      outflow: 0,
      inflowCount: 0,
      outflowCount: 0,
      balance: 849.6,
    })),
  };
}

function renderPage() {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role: 'VIEWER' },
  } as unknown as AuthContextValue);
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>,
  );
}

afterEach(() => {
  jest.resetAllMocks();
});

test('shows only the forecast title, the switch and the chart, beside four empty side parts', async () => {
  jest.mocked(cashFlowForecastApi.get).mockResolvedValue(forecast());
  renderPage();

  expect(await screen.findByTestId('forecast-chart')).toHaveTextContent('30 days');
  // No page title: the only heading is the forecast's.
  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual(['Kassavirtaennuste']);
  expect(screen.queryByText('Yritys A')).not.toBeInTheDocument();
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['30 pv', '60 pv', '90 pv']);

  for (const part of ['left-top', 'left-bottom', 'right-top', 'right-bottom']) {
    expect(screen.getByRole('region', { name: part })).toHaveTextContent('');
  }
});

test('loads another horizon when it is picked', async () => {
  jest.mocked(cashFlowForecastApi.get).mockResolvedValue(forecast());
  renderPage();
  await screen.findByTestId('forecast-chart');
  expect(cashFlowForecastApi.get).toHaveBeenLastCalledWith(30);

  jest.mocked(cashFlowForecastApi.get).mockResolvedValue(forecast(60));
  fireEvent.click(screen.getByRole('button', { name: '60 pv' }));
  await waitFor(() => expect(cashFlowForecastApi.get).toHaveBeenLastCalledWith(60));
  expect(await screen.findByText('60 days')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '60 pv' })).toHaveAttribute('aria-pressed', 'true');
});

test('shows why the forecast could not be loaded', async () => {
  jest.mocked(cashFlowForecastApi.get).mockRejectedValue(new Error('Palvelin ei vastaa'));
  renderPage();
  expect(
    await screen.findByText('Kassavirtaennustetta ei voitu ladata: Palvelin ei vastaa'),
  ).toBeInTheDocument();
  expect(screen.queryByTestId('forecast-chart')).not.toBeInTheDocument();
});
