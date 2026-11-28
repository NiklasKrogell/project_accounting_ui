import { api, apiWithMeta } from './client';
import type {
  Customer,
  CustomerInput,
  CustomerListFilter,
  CustomerListMeta,
} from '../types/customer';

function toQueryString(filter: CustomerListFilter): string {
  const params = new URLSearchParams();
  if (filter.search?.trim()) params.set('search', filter.search.trim());
  if (filter.take !== undefined) params.set('take', String(filter.take));
  if (filter.skip !== undefined) params.set('skip', String(filter.skip));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

// Typed wrappers over the customer endpoints. The list is ordered by name,
// and paged only when take is given. Deleting a customer that has sales
// invoices fails with 409.
export const customersApi = {
  list: (filter: CustomerListFilter = {}) =>
    apiWithMeta<Customer[], CustomerListMeta>(`/api/customers${toQueryString(filter)}`),
  // With the customer's invoiceCount.
  get: (id: string) => api<Customer>(`/api/customers/${id}`),
  create: (input: CustomerInput) => api<Customer>('/api/customers', { method: 'POST', body: input }),
  update: (id: string, input: CustomerInput) =>
    api<Customer>(`/api/customers/${id}`, { method: 'PUT', body: input }),
  remove: (id: string) => api<void>(`/api/customers/${id}`, { method: 'DELETE' }),
};
