import { render, screen, within } from '@testing-library/react';
import '../../i18n';
import type { CashFlowForecastDay } from '../../types/cashFlowForecast';
import { CashFlowForecastChart } from './CashFlowForecastChart';

const day = (date: string, overrides: Partial<CashFlowForecastDay> = {}): CashFlowForecastDay => ({
  date,
  inflow: 0,
  outflow: 0,
  inflowCount: 0,
  outflowCount: 0,
  balance: 1000,
  ...overrides,
});

const series = [
  day('2026-12-09', { inflow: 200, inflowCount: 1, outflow: 80, outflowCount: 1, balance: 1120 }),
  day('2026-12-10', { balance: 1120 }),
  day('2026-12-11', { outflow: 1500, outflowCount: 2, balance: -380 }),
];

test('draws both panels and lists the days for screen readers', () => {
  const { container } = render(
    <CashFlowForecastChart series={series} size={{ width: 600, height: 400 }} />,
  );

  // Two charts, one per panel, and no headings of their own.
  expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2);
  expect(screen.queryAllByRole('heading')).toHaveLength(0);

  const table = screen.getByRole('table', { name: 'Kassavirtaennuste päivittäin' });
  const rows = within(table).getAllByRole('row');
  expect(rows).toHaveLength(4); // header + 3 days
  expect(within(rows[3]).getAllByRole('cell').map((c) => c.textContent)).toEqual([
    '0,00 €',
    '1 500,00 €',
    '−380,00 €',
  ]);
});
