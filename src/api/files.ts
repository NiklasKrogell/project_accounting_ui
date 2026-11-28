import { api, apiBlob, apiWithMeta } from './client';
import type { StoredFile } from '../types/file';
import type { ListMeta } from '../types/journal';

// The company's stored files (see the backend's /api/files). Only what the UI
// uses so far: listing an entry's files, reading a file's bytes, which always
// go through the API, and deleting one. A purchase invoice's file can be deleted only while the
// invoice is new or rejected (409 otherwise).
export const filesApi = {
  // The documents of one journal entry (all of them: an entry has at most a
  // few, and the server's page holds up to 100).
  listForEntry: (journalEntryId: string) =>
    apiWithMeta<StoredFile[], ListMeta>(
      `/api/files?journalEntryId=${encodeURIComponent(journalEntryId)}&take=100`,
    ).then(({ data }) => data),
  content: (id: string) => apiBlob(`/api/files/${id}/content`),
  remove: (id: string) => api<void>(`/api/files/${id}`, { method: 'DELETE' }),
};
