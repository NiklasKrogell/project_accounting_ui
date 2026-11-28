import { api, apiWithMeta } from './client';
import type {
  Supplier,
  SupplierInput,
  SupplierListFilter,
  SupplierListMeta,
} from '../types/supplier';

function toQueryString(filter: SupplierListFilter): string {
  const params = new URLSearchParams();
  if (filter.search?.trim()) params.set('search', filter.search.trim());
  if (filter.take !== undefined) params.set('take', String(filter.take));
  if (filter.skip !== undefined) params.set('skip', String(filter.skip));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

// Typed wrappers over the supplier endpoints. The list is ordered by name,
// and paged only when take is given. Deleting a supplier that has purchase
// invoices fails with 409.
export const suppliersApi = {
  list: (filter: SupplierListFilter = {}) =>
    apiWithMeta<Supplier[], SupplierListMeta>(`/api/suppliers${toQueryString(filter)}`),
  // With the supplier's invoiceCount.
  get: (id: string) => api<Supplier>(`/api/suppliers/${id}`),
  create: (input: SupplierInput) => api<Supplier>('/api/suppliers', { method: 'POST', body: input }),
  update: (id: string, input: SupplierInput) =>
    api<Supplier>(`/api/suppliers/${id}`, { method: 'PUT', body: input }),
  remove: (id: string) => api<void>(`/api/suppliers/${id}`, { method: 'DELETE' }),
};
