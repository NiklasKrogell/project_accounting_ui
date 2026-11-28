import {
  finnishVatNumberOf,
  isValidFinnishBusinessId,
  isValidVatNumber,
  normalizeFinnishBusinessId,
  normalizeVatNumber,
} from './businessId';
import type { Customer, CustomerInput } from '../types/customer';

// A customer's fields as typed into a form. The quick-add of the invoice page
// uses the first five, the full customer dialog all of them.
export interface CustomerFormValues {
  name: string;
  country: string;
  businessId: string;
  vatNumber: string;
  email: string;
  phone: string;
  streetAddress: string;
  postalCode: string;
  city: string;
  eInvoiceAddress: string;
  eInvoiceOperator: string;
  // Days as typed; '' for the sales settings' default.
  paymentTermDays: string;
}

export type CustomerFormField = keyof CustomerFormValues;

export const EMPTY_CUSTOMER_FORM: CustomerFormValues = {
  name: '',
  country: 'FI',
  businessId: '',
  vatNumber: '',
  email: '',
  phone: '',
  streetAddress: '',
  postalCode: '',
  city: '',
  eInvoiceAddress: '',
  eInvoiceOperator: '',
  paymentTermDays: '',
};

// The backend's upper bounds (customer.controller.ts), for the inputs'
// maxLength.
export const CUSTOMER_FIELD_MAX_LENGTH: Record<CustomerFormField, number> = {
  name: 200,
  country: 2,
  businessId: 50,
  vatNumber: 20,
  email: 254,
  phone: 50,
  streetAddress: 200,
  postalCode: 20,
  city: 100,
  eInvoiceAddress: 35,
  eInvoiceOperator: 35,
  paymentTermDays: 3,
};

// An error as a translation key under customers.errors, with its parameters.
export interface CustomerFieldError {
  key: string;
  params?: Record<string, string>;
}

export interface CustomerValidation {
  // The body to send, normalized as the backend stores it.
  input: CustomerInput;
  errors: Partial<Record<CustomerFormField, CustomerFieldError>>;
  valid: boolean;
}

// The shape only; the server's check is the final word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const orNull = (value: string): string | null => value || null;
const compactCode = (value: string) => value.replace(/\s+/g, '').toUpperCase();

export function customerFormValues(customer: Customer): CustomerFormValues {
  return {
    name: customer.name,
    country: customer.country,
    businessId: customer.businessId ?? '',
    vatNumber: customer.vatNumber ?? '',
    email: customer.email ?? '',
    phone: customer.phone ?? '',
    streetAddress: customer.streetAddress ?? '',
    postalCode: customer.postalCode ?? '',
    city: customer.city ?? '',
    eInvoiceAddress: customer.eInvoiceAddress ?? '',
    eInvoiceOperator: customer.eInvoiceOperator ?? '',
    paymentTermDays: customer.paymentTermDays !== null ? String(customer.paymentTermDays) : '',
  };
}

// The checks of the backend's customerBodySchema, which are the suppliers'
// (src/lib/supplierValidation.ts) for the shared fields: a two-letter
// country; for a Finnish customer a Y-tunnus with a valid check digit and a
// VAT number that is the one it gives; the email by its shape; and a payment
// term of 0-365 days. Another country's business ID is free text. Change
// together with the backend.
export function validateCustomer(values: CustomerFormValues): CustomerValidation {
  const country = values.country.trim().toUpperCase();
  const finnish = country === 'FI';
  const businessId = finnish
    ? normalizeFinnishBusinessId(values.businessId)
    : values.businessId.trim();
  const vatNumber = normalizeVatNumber(values.vatNumber);
  const email = values.email.trim();
  const termText = values.paymentTermDays.trim();
  const term = /^\d+$/.test(termText) ? Number(termText) : null;

  const errors: CustomerValidation['errors'] = {};
  if (!values.name.trim()) errors.name = { key: 'nameRequired' };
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
  if (email && !EMAIL.test(email)) errors.email = { key: 'emailInvalid' };
  if (termText && (term === null || term > 365)) errors.paymentTermDays = { key: 'termInvalid' };

  const input: CustomerInput = {
    name: values.name.trim(),
    businessId: orNull(businessId),
    vatNumber: orNull(vatNumber),
    email: orNull(email),
    phone: orNull(values.phone.trim()),
    streetAddress: orNull(values.streetAddress.trim()),
    postalCode: orNull(values.postalCode.trim()),
    city: orNull(values.city.trim()),
    country,
    eInvoiceAddress: orNull(compactCode(values.eInvoiceAddress)),
    eInvoiceOperator: orNull(compactCode(values.eInvoiceOperator)),
    paymentTermDays: term,
  };
  return { input, errors, valid: Object.keys(errors).length === 0 };
}
