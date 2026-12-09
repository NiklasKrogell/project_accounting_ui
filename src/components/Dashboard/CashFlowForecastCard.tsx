import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useAuth } from '../../auth/AuthContext';
import { cashFlowForecastApi } from '../../api/cashFlowForecast';
import {
  CASH_FLOW_FORECAST_DAYS,
  type CashFlowForecast,
  type CashFlowForecastDays,
} from '../../types/cashFlowForecast';
import { DashboardCard } from './DashboardCard';
import { CashFlowForecastChart } from './CashFlowForecastChart';

// The dashboard's middle column: the cash flow forecast (kassavirtaennuste)
// over 30, 60 or 90 days — its title, the switch and the chart, nothing more.
// What it counts is the backend's (see its CLAUDE.md, "Cash flow forecast").
export function CashFlowForecastCard() {
  const { t } = useTranslation();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;

  const [days, setDays] = useState<CashFlowForecastDays>(30);
  const [forecast, setForecast] = useState<CashFlowForecast | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Another company's figures must not linger while its own load.
  useEffect(() => {
    setForecast(null);
  }, [companyId]);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    cashFlowForecastApi
      .get(days)
      .then((data) => {
        if (!cancelled) setForecast(data);
      })
      .catch((err) => {
        if (!cancelled) setError((err as Error).message);
      });
    // A slower response for an earlier horizon must not overwrite a newer one.
    return () => {
      cancelled = true;
    };
  }, [companyId, days]);

  const horizonToggle = (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={days}
      onChange={(_event, value: CashFlowForecastDays | null) => {
        if (value !== null) setDays(value);
      }}
      aria-label={t('dashboard.cashFlow.horizon')}
    >
      {CASH_FLOW_FORECAST_DAYS.map((option) => (
        <ToggleButton key={option} value={option}>
          {t('dashboard.cashFlow.days', { count: option })}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );

  return (
    <DashboardCard title={t('dashboard.cashFlow.title')} action={horizonToggle}>
      {error ? (
        <Alert severity="error">{t('dashboard.cashFlow.loadError', { message: error })}</Alert>
      ) : !forecast ? (
        <Typography color="text.secondary">{t('common.loading')}</Typography>
      ) : (
        <Box sx={{ flexGrow: 1, minHeight: 0, display: 'flex' }}>
          <CashFlowForecastChart series={forecast.series} />
        </Box>
      )}
    </DashboardCard>
  );
}
