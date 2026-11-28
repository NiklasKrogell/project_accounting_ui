import { api, apiWithMeta } from './client';
import type { ListMeta } from '../types/journal';
import type {
  SalesInvoice,
  SalesInvoiceInput,
  SalesInvoiceListFilter,
  SalesInvoiceStatusChange,
} from '../types/salesInvoice';

function toQueryString(filter: SalesInvoiceListFilter): string {
  const params = new URLSearchParams();
  if (filter.statuses?.length) params.set('status', filter.statuses.join(','));
  if (filter.kind) params.set('kind', filter.kind);
  if (filter.customerId) params.set('customerId', filter.customerId);
  if (filter.invoiceDateFrom) params.set('invoiceDateFrom', filter.invoiceDateFrom);
  if (filter.invoiceDateTo) params.set('invoiceDateTo', filter.invoiceDateTo);
  if (filter.dueFrom) params.set('dueFrom', filter.dueFrom);
  if (filter.dueTo) params.set('dueTo', filter.dueTo);
  if (filter.search?.trim()) params.set('search', filter.search.trim());
  if (filter.sort) params.set('sort', filter.sort);
  if (filter.order) params.set('order', filter.order);
  if (filter.take !== undefined) params.set('take', String(filter.take));
  if (filter.skip !== undefined) params.set('skip', String(filter.skip));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

// Typed wrappers over the sales invoice endpoints. The list is filtered,
// sorted and paged by the server (newest invoice date first unless sorted
// otherwise). A sent invoice's entry is read through journalEntriesApi.
export const salesInvoicesApi = {
  list: (filter: SalesInvoiceListFilter = {}) =>
    apiWithMeta<SalesInvoice[], ListMeta>(`/api/sales-invoices${toQueryString(filter)}`),
  // With the credit notes made from it and the invoice a credit note credits.
  get: (id: string) => api<SalesInvoice>(`/api/sales-invoices/${id}`),
  // A new invoice is a draft.
  create: (input: SalesInvoiceInput) =>
    api<SalesInvoice>('/api/sales-invoices', { method: 'POST', body: input }),
  // Only a draft.
  update: (id: string, input: SalesInvoiceInput) =>
    api<SalesInvoice>(`/api/sales-invoices/${id}`, { method: 'PUT', body: input }),
  // Only a draft.
  remove: (id: string) => api<void>(`/api/sales-invoices/${id}`, { method: 'DELETE' }),
  // SENT on a draft sends (numbers and books) it; on a paid one takes the mark
  // off. PAID marks a sent invoice paid.
  setStatus: (id: string, change: SalesInvoiceStatusChange) =>
    api<SalesInvoice>(`/api/sales-invoices/${id}/status`, { method: 'POST', body: change }),
  // A draft credit note for a sent invoice, with its rows.
  createCreditNote: (id: string, invoiceDate: string) =>
    api<SalesInvoice>(`/api/sales-invoices/${id}/credit-note`, {
      method: 'POST',
      body: { invoiceDate },
    }),
};
