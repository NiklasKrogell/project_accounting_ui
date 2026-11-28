import { api, apiWithMeta } from './client';
import type {
  CreateJournalEntryInput,
  JournalEntry,
  JournalEntryListFilter,
  ListMeta,
  UpdateJournalEntryInput,
} from '../types/journal';
import type { StoredFile } from '../types/file';

function toQueryString(filter: JournalEntryListFilter): string {
  const params = new URLSearchParams();
  if (filter.from) params.set('from', filter.from);
  if (filter.to) params.set('to', filter.to);
  if (filter.voucherType) params.set('voucherType', filter.voucherType);
  if (filter.bankStatementId) params.set('bankStatementId', filter.bankStatementId);
  if (filter.take !== undefined) params.set('take', String(filter.take));
  if (filter.skip !== undefined) params.set('skip', String(filter.skip));
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

// Typed wrappers over the journal-entry endpoints. Amounts are euro decimals;
// dates are 'YYYY-MM-DD' strings.
export const journalEntriesApi = {
  list: (filter: JournalEntryListFilter = {}) =>
    apiWithMeta<JournalEntry[], ListMeta>(`/api/journal-entries${toQueryString(filter)}`),
  get: (id: string) => api<JournalEntry>(`/api/journal-entries/${id}`),
  // With files (the voucher's documents), the entry and its files are sent in
  // one multipart request and stored together, or not at all.
  create: (input: CreateJournalEntryInput, files: File[] = []) => {
    if (files.length === 0) {
      return api<JournalEntry>('/api/journal-entries', { method: 'POST', body: input });
    }
    const body = new FormData();
    body.append('entry', JSON.stringify(input));
    for (const file of files) body.append('files', file);
    return api<JournalEntry & { files: StoredFile[] }>('/api/journal-entries', { method: 'POST', body });
  },
  // With files to add or remove, the change and the file changes are made
  // together, or not at all; the removed files must be the entry's own.
  update: (
    id: string,
    input: UpdateJournalEntryInput,
    files: File[] = [],
    removeFileIds: string[] = [],
  ) => {
    const path = `/api/journal-entries/${id}`;
    if (files.length === 0 && removeFileIds.length === 0) {
      return api<JournalEntry>(path, { method: 'PUT', body: input });
    }
    const withRemovals = removeFileIds.length > 0 ? { ...input, removeFileIds } : input;
    if (files.length === 0) {
      return api<JournalEntry & { files: StoredFile[] }>(path, { method: 'PUT', body: withRemovals });
    }
    const body = new FormData();
    body.append('entry', JSON.stringify(withRemovals));
    for (const file of files) body.append('files', file);
    return api<JournalEntry & { files: StoredFile[] }>(path, { method: 'PUT', body });
  },
  remove: (id: string) => api<void>(`/api/journal-entries/${id}`, { method: 'DELETE' }),
};
