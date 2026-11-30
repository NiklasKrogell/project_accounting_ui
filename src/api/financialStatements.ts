import { api } from './client';
import type {
  FinancialStatement,
  StatementDocument,
  StatementListItem,
  StatementSettings,
} from '../types/financialStatement';

const BASE = '/api/financial-statements';

// Typed wrapper over the financial statement (tilinpäätös) endpoints.
export const financialStatementsApi = {
  list: () => api<StatementListItem[]>(BASE),
  create: (fiscalYearId: string) =>
    api<FinancialStatement>(BASE, { method: 'POST', body: { fiscalYearId } }),
  get: (id: string) => api<FinancialStatement>(`${BASE}/${id}`),
  document: (id: string) => api<StatementDocument>(`${BASE}/${id}/document`),
  update: (id: string, settings: StatementSettings) =>
    api<FinancialStatement>(`${BASE}/${id}`, { method: 'PUT', body: settings }),
  remove: (id: string) => api<void>(`${BASE}/${id}`, { method: 'DELETE' }),
  // Freezes a draft and stores its PDF; refused (409) while anything is missing.
  finalize: (id: string) => api<FinancialStatement>(`${BASE}/${id}/finalize`, { method: 'POST' }),
  // Back to a draft: the PDF and the confirmation go.
  unfinalize: (id: string) =>
    api<FinancialStatement>(`${BASE}/${id}/unfinalize`, { method: 'POST' }),
  // The general meeting's confirmation of a final statement; replaces a
  // digital statement made earlier.
  confirm: (id: string, confirmation: { confirmedOn: string; profitDecision: string }) =>
    api<FinancialStatement>(`${BASE}/${id}/confirmation`, { method: 'PUT', body: confirmation }),
  // Makes (or makes again) the digital statement of a confirmed final statement.
  generateIxbrl: (id: string) => api<FinancialStatement>(`${BASE}/${id}/ixbrl`, { method: 'POST' }),
};
