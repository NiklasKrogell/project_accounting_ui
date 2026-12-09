import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Box } from '@mui/material';
import { BarChart, ChartsReferenceLine, LineChart, lineClasses } from '@mui/x-charts';
import { formatCurrency } from '../../lib/format';
import type { CashFlowForecastDay } from '../../types/cashFlowForecast';

// Colours of the marks, checked with the dataviz palette validator on the
// white surface: money in and out are told apart by people with colour vision
// deficiencies too, and every mark clears 3:1 against the surface. The theme's
// own primary (#A294F9) is too light for a 2px line, so the balance takes a
// darker violet of the same family; below zero it turns red.
export const FORECAST_COLORS = {
  balance: '#6a4ce2',
  negative: '#dc3c3d',
  inflow: '#257de0',
  outflow: '#e2611f',
};

// Both panels have the same y-axis width, so their days line up.
const Y_AXIS_WIDTH = 72;
const MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };
// The balance panel's share of the height; the payments panel has the rest.
const BALANCE_SHARE = 0.7;

// Present for screen readers, not drawn.
const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px',
} as const;

interface Props {
  series: CashFlowForecastDay[];
  // A fixed size, for tests. Without it the chart fills its container, which
  // must have a height of its own (the dashboard card gives it the rest of
  // the card).
  size?: { width: number; height: number };
}

// The forecast as two panels on one day axis — never two scales on one chart:
// the balance at the end of each day on top, what is paid in (up) and out
// (down) each day below.
export function CashFlowForecastChart({ series, size }: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const euro = (value: number) => formatCurrency(value, lang);
  const compactEuro = new Intl.NumberFormat(lang, {
    style: 'currency',
    currency: 'EUR',
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const dayFormat = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'numeric', timeZone: 'UTC' });
  const longDayFormat = new Intl.DateTimeFormat(lang, {
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const asDate = (iso: string) => new Date(`${iso}T00:00:00Z`);

  // A label every week over 30 days, every two weeks over 60 or 90.
  const step = series.length <= 30 ? 7 : 14;
  const everyStep = (_value: unknown, index: number) => index % step === 0;
  const xAxis = {
    scaleType: 'band' as const,
    data: series.map((day) => day.date),
    tickInterval: everyStep,
    tickLabelInterval: everyStep,
    valueFormatter: (value: string, context: { location: string }) =>
      context.location === 'tick' ? dayFormat.format(asDate(value)) : longDayFormat.format(asDate(value)),
  };
  const yAxisFormat = (value: number) => compactEuro.format(value);

  const balances = series.map((day) => day.balance);
  // The balance panel always shows zero, so the area under the line means
  // "money on the account" and a dip below zero is visible as one.
  const lowest = Math.min(0, ...balances);
  const invoices = (count: number) => t('dashboard.cashFlow.invoiceCount', { count });
  const zeroLine = <ChartsReferenceLine y={0} lineStyle={{ stroke: '#c2c2c2', strokeWidth: 1 }} />;

  const balanceChart = (
    <LineChart
      height={size ? Math.floor(size.height * BALANCE_SHARE) : undefined}
      width={size?.width}
      margin={MARGIN}
      hideLegend
      grid={{ horizontal: true }}
      xAxis={[xAxis]}
      yAxis={[
        {
          width: Y_AXIS_WIDTH,
          min: lowest,
          valueFormatter: yAxisFormat,
          colorMap: {
            type: 'piecewise',
            thresholds: [0],
            colors: [FORECAST_COLORS.negative, FORECAST_COLORS.balance],
          },
        },
      ]}
      series={[
        {
          id: 'balance',
          label: t('dashboard.cashFlow.balance'),
          data: balances,
          curve: 'stepAfter',
          area: true,
          baseline: 0,
          showMark: false,
          color: FORECAST_COLORS.balance,
          valueFormatter: (value) => (value === null ? '' : euro(value)),
        },
      ]}
      sx={{
        [`& .${lineClasses.area}`]: { fillOpacity: 0.12 },
        [`& .${lineClasses.line}`]: { strokeWidth: 2 },
      }}
    >
      {zeroLine}
    </LineChart>
  );

  const flowChart = (
    <BarChart
      height={size ? Math.floor(size.height * (1 - BALANCE_SHARE)) : undefined}
      width={size?.width}
      margin={MARGIN}
      borderRadius={4}
      grid={{ horizontal: true }}
      xAxis={[{ ...xAxis, categoryGapRatio: 0.3 }]}
      yAxis={[{ width: Y_AXIS_WIDTH, valueFormatter: yAxisFormat }]}
      series={[
        {
          id: 'inflow',
          label: t('dashboard.cashFlow.inflow'),
          data: series.map((day) => day.inflow),
          stack: 'flow',
          color: FORECAST_COLORS.inflow,
          valueFormatter: (value, { dataIndex }) =>
            `${euro(value ?? 0)} (${invoices(series[dataIndex]?.inflowCount ?? 0)})`,
        },
        {
          id: 'outflow',
          label: t('dashboard.cashFlow.outflow'),
          // Drawn below zero; the tooltip shows what is paid as a positive sum.
          data: series.map((day) => -day.outflow),
          stack: 'flow',
          color: FORECAST_COLORS.outflow,
          valueFormatter: (value, { dataIndex }) =>
            `${euro(Math.abs(value ?? 0))} (${invoices(series[dataIndex]?.outflowCount ?? 0)})`,
        },
      ]}
    >
      {zeroLine}
    </BarChart>
  );

  // Each panel is a box of its own height with the chart laid over it, so the
  // chart (which fills its parent when given no height) always has one to fill.
  const panel = (share: number, chart: ReactNode) => (
    <Box sx={{ flex: share, minHeight: 0, position: 'relative' }}>
      <Box sx={{ position: 'absolute', inset: 0 }}>{chart}</Box>
    </Box>
  );

  return (
    <Box
      sx={{
        position: 'relative',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        ...(size ? { width: size.width, height: size.height } : { flexGrow: 1, minHeight: 240 }),
      }}
    >
      {panel(BALANCE_SHARE, balanceChart)}
      {panel(1 - BALANCE_SHARE, flowChart)}

      {/* The figures as a table, for screen readers. */}
      <Box component="table" sx={visuallyHidden}>
        <caption>{t('dashboard.cashFlow.tableCaption')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('dashboard.cashFlow.date')}</th>
            <th scope="col">{t('dashboard.cashFlow.inflow')}</th>
            <th scope="col">{t('dashboard.cashFlow.outflow')}</th>
            <th scope="col">{t('dashboard.cashFlow.balance')}</th>
          </tr>
        </thead>
        <tbody>
          {series.map((day) => (
            <tr key={day.date}>
              <th scope="row">{longDayFormat.format(asDate(day.date))}</th>
              <td>{euro(day.inflow)}</td>
              <td>{euro(day.outflow)}</td>
              <td>{euro(day.balance)}</td>
            </tr>
          ))}
        </tbody>
      </Box>
    </Box>
  );
}
