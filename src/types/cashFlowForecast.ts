// Mirrors the backend's GET /api/cash-flow-forecast response (see the backend
// CLAUDE.md, "Cash flow forecast"). Amounts are euros; dates are YYYY-MM-DD.

// The horizons the backend accepts, in days, today included.
export const CASH_FLOW_FORECAST_DAYS = [30, 60, 90] as const;
export type CashFlowForecastDays = (typeof CASH_FLOW_FORECAST_DAYS)[number];

export interface CashFlowForecastDay {
  date: string;
  inflow: number;
  // Positive: what is paid out that day.
  outflow: number;
  inflowCount: number;
  outflowCount: number;
  // At the end of the day.
  balance: number;
}

export interface CashFlowOverdue {
  amount: number;
  count: number;
}

export interface CashFlowForecast {
  today: string;
  days: CashFlowForecastDays;
  openingBalance: number;
  // The latest date posted on the cash & bank accounts; null when none is.
  cashBookedThrough: string | null;
  closingBalance: number;
  lowestBalance: { amount: number; date: string };
  totals: { inflow: number; outflow: number };
  // Open invoices past their due date, already counted on today.
  overdue: { receivables: CashFlowOverdue; payables: CashFlowOverdue };
  series: CashFlowForecastDay[];
}
