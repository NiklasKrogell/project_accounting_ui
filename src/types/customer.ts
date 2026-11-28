// Mirrors the backend customer API (see customer.controller.ts). Everything on
// a customer is only a prefill for new invoices: a sent invoice keeps a copy of
// the customer's details as they were (SalesInvoice.buyer).

export interface Customer {
  id: string;
  name: string;
  // A Finnish one (country FI) is a Y-tunnus in the form 1234567-8; another
  // country's is free text. Unique within a company when given.
  businessId: string | null;
  vatNumber: string | null;
  email: string | null;
  phone: string | null;
  streetAddress: string | null;
  postalCode: string | null;
  city: string | null;
  // ISO 3166-1 alpha-2.
  country: string;
  // An OVT code or an IBAN, and the operator's code; kept for e-invoicing.
  eInvoiceAddress: string | null;
  eInvoiceOperator: string | null;
  // The customer's payment term in days; null for the sales settings' default.
  paymentTermDays: number | null;
  createdAt: string;
  updatedAt: string;
  // Only from GET /api/customers/:id. A customer with invoices can't be
  // deleted.
  invoiceCount?: number;
}

export interface CustomerListFilter {
  // Name, business ID, VAT number, email, phone or city.
  search?: string;
  // Without take, the whole list.
  take?: number;
  skip?: number;
}

export interface CustomerListMeta {
  total: number;
  take: number | null;
  skip: number;
}

// The update endpoint is a full replace (PUT): a field left null is cleared.
export interface CustomerInput {
  name: string;
  businessId: string | null;
  vatNumber: string | null;
  email: string | null;
  phone: string | null;
  streetAddress: string | null;
  postalCode: string | null;
  city: string | null;
  country: string;
  eInvoiceAddress: string | null;
  eInvoiceOperator: string | null;
  paymentTermDays: number | null;
}
