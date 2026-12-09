import { api } from './client';
import type { CashFlowForecast, CashFlowForecastDays } from '../types/cashFlowForecast';

// Typed wrapper over the cash flow forecast (kassavirtaennuste) endpoint.
export const cashFlowForecastApi = {
  get: (days: CashFlowForecastDays) =>
    api<CashFlowForecast>(`/api/cash-flow-forecast?days=${days}`),
};
