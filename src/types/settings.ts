import type { Language } from '../i18n';

// A user's personal settings, mirroring the backend's
// src/services/user-settings.service.ts. They belong to the user, not to a
// company, so they stay the same when the active company changes. Settings of
// the company itself are CompanySettings below — see src/pages/Settings.tsx.
export interface UserSettings {
  language: Language;
}

// The update is partial (PATCH): only the settings sent are changed.
export type UserSettingsPatch = Partial<UserSettings>;

// Settings of the active company's books, mirroring the backend's
// src/services/company-settings.service.ts. They are the same for everyone
// working in the company and change with the active company.
export interface CompanySettings {
  // Whether the company is registered for VAT. When it is not, the backend
  // refuses a journal entry line with a VAT rate.
  vatRegistered: boolean;
}

export type CompanySettingsPatch = Partial<CompanySettings>;

// Yhtiömuoto, mirroring the backend's CompanyLegalForm enum.
export const COMPANY_LEGAL_FORMS = ['OY', 'OSK', 'TMI', 'KY', 'AY', 'OTHER'] as const;
export type CompanyLegalForm = (typeof COMPANY_LEGAL_FORMS)[number];

// The active company's own details, mirroring CompanyInfo in the backend's
// src/services/company.service.ts. Company administrators maintain them.
export interface CompanyInfo {
  name: string;
  // Identifies the company; returned but can't be changed.
  businessId: string;
  billingEmail: string;
  billingAddress: string;
  billingCity: string;
  billingPostalCode: string;
  billingCountry: string;
  // Not asked when a company is registered; null until set. The financial
  // statements need both.
  legalForm: CompanyLegalForm | null;
  domicile: string | null;
}

// The update is partial (PATCH): only the fields sent are changed.
export type CompanyInfoPatch = Partial<Omit<CompanyInfo, 'businessId'>>;

// What registering a company takes (POST /api/companies): its details without
// the legal form and the domicile, which are set later in the company info.
export type CompanyRegistration = Omit<CompanyInfo, 'legalForm' | 'domicile'>;
