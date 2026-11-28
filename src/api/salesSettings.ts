import { api } from './client';
import type { SalesSettings, SalesSettingsPatch } from '../types/salesInvoice';

// Typed wrappers over the invoicing settings of the active company. Everyone
// reads them; changing them requires ACCOUNTANT+. The update is partial and
// returns the full settings.
export const salesSettingsApi = {
  get: () => api<SalesSettings>('/api/settings/sales'),
  update: (patch: SalesSettingsPatch) =>
    api<SalesSettings>('/api/settings/sales', { method: 'PATCH', body: patch }),
};
