import {
  finnishVatNumberOf,
  isValidFinnishBusinessId,
  isValidVatNumber,
  normalizeFinnishBusinessId,
  normalizeVatNumber,
} from './businessId';
import { isValidBic, isValidIban, normalizeBic, normalizeIban } from './iban';

// A supplier's fields as typed into a form. The quick-add of the new purchase
// invoice dialog uses the first six, the full supplier dialog all of them.
export interface SupplierFormValues {
  name: string;
  country: string;
  businessId: string;
  vatNumber: string;
  iban: string;
  bic: string;
  email: string;
  phone: string;
  streetAddress: string;
  postalCode: string;
  city: string;
}

export type SupplierFormField = keyof SupplierFormValues;

export const EMPTY_SUPPLIER_FORM: SupplierFormValues = {
  name: '',
  country: 'FI',
  businessId: '',
  vatNumber: '',
  iban: '',
  bic: '',
  email: '',
  phone: '',
  streetAddress: '',
  postalCode: '',
  city: '',
};

// The backend's upper bounds (supplier.controller.ts), for the inputs'
// maxLength.
export const SUPPLIER_FIELD_MAX_LENGTH: Record<SupplierFormField, number> = {
  name: 200,
  country: 2,
  businessId: 50,
  vatNumber: 20,
  iban: 50,
  bic: 11,
  email: 254,
  phone: 50,
  streetAddress: 200,
  postalCode: 20,
  city: 100,
};

// An error as a translation key under suppliers.errors, with its parameters.
export interface SupplierFieldError {
  key: string;
  params?: Record<string, string>;
}

export interface SupplierValidation {
  // Normalized as the backend stores them; '' for none.
  normalized: SupplierFormValues;
  errors: Partial<Record<SupplierFormField, SupplierFieldError>>;
  valid: boolean;
}

// The shape only; the server's check is the final word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The checks of the backend's supplierBodySchema: a two-letter country; for a
// Finnish supplier a Y-tunnus with a valid check digit and a VAT number that
// is the one it gives; the IBAN by its checksum, the BIC and the email by
// their shape. Another country's business ID is free text.
export function validateSupplier(values: SupplierFormValues): SupplierValidation {
  const country = values.country.trim().toUpperCase();
  const finnish = country === 'FI';
  const normalized: SupplierFormValues = {
    name: values.name.trim(),
    country,
    businessId: finnish ? normalizeFinnishBusinessId(values.businessId) : values.businessId.trim(),
    vatNumber: normalizeVatNumber(values.vatNumber),
    iban: normalizeIban(values.iban),
    bic: normalizeBic(values.bic),
    email: values.email.trim(),
    phone: values.phone.trim(),
    streetAddress: values.streetAddress.trim(),
    postalCode: values.postalCode.trim(),
    city: values.city.trim(),
  };
  const { businessId, vatNumber, iban, bic, email } = normalized;

  const errors: SupplierValidation['errors'] = {};
  if (!normalized.name) errors.name = { key: 'nameRequired' };
  if (!/^[A-Z]{2}$/.test(country)) errors.country = { key: 'countryInvalid' };
  if (finnish && businessId && !isValidFinnishBusinessId(businessId)) {
    errors.businessId = { key: 'businessIdInvalid' };
  }
  if (vatNumber && !isValidVatNumber(vatNumber)) {
    errors.vatNumber = { key: 'vatNumberInvalid' };
  } else if (
    vatNumber &&
    finnish &&
    isValidFinnishBusinessId(businessId) &&
    vatNumber !== finnishVatNumberOf(businessId)
  ) {
    errors.vatNumber = {
      key: 'vatNumberMismatch',
      params: { expected: finnishVatNumberOf(businessId) },
    };
  }
  if (iban && !isValidIban(iban)) errors.iban = { key: 'ibanInvalid' };
  if (bic && !isValidBic(bic)) errors.bic = { key: 'bicInvalid' };
  if (email && !EMAIL.test(email)) errors.email = { key: 'emailInvalid' };

  return { normalized, errors, valid: Object.keys(errors).length === 0 };
}

// Blank is none (null) in the API.
export const orNull = (value: string): string | null => value || null;
