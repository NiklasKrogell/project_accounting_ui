// Mirrors the backend sales invoice API (see sales-invoice.controller.ts and
// the backend CLAUDE.md, "Customers & sales invoices"). Dates are 'YYYY-MM-DD'
// strings; amounts are euro decimals.

import type { SortOrder } from './purchaseInvoice';

export type { SortOrder };

// A draft until it is sent: sending gives it its number and books it. PAID is
// only a mark; CREDITED is reached by sending credit notes for all of it.
export type SalesInvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'CREDITED';

// Stable order for filters.
export const SALES_INVOICE_STATUSES: SalesInvoiceStatus[] = ['DRAFT', 'SENT', 'PAID', 'CREDITED'];

export type SalesInvoiceKind = 'INVOICE' | 'CREDIT_NOTE';

// Why a 0 % row of a VAT-registered company has no VAT.
export const SALES_VAT_REASONS = [
  'REVERSE_CHARGE_FI',
  'EU_GOODS',
  'EU_SERVICES',
  'EXPORT',
  'EXEMPT',
] as const;
export type SalesVatReason = (typeof SALES_VAT_REASONS)[number];

export interface SalesInvoiceLine {
  id: string;
  description: string;
  quantity: number;
  unit: string;
  // Net of VAT.
  unitPrice: number;
  discountPercent: number;
  vatRate: number;
  vatReason: SalesVatReason | null;
  accountId: string;
  costCenterId: string | null;
  // Computed by the server: net, and its VAT.
  amount: number;
  vatAmount: number;
}

// The buyer's or the seller's details as they were when the invoice was sent.
export interface InvoiceParty {
  name: string;
  businessId: string | null;
  vatNumber: string | null;
  streetAddress: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
}

export interface CreditNoteSummary {
  id: string;
  invoiceNumber: number | null;
  status: SalesInvoiceStatus;
  invoiceDate: string;
  totalAmount: number;
}

export interface SalesInvoice {
  id: string;
  kind: SalesInvoiceKind;
  status: SalesInvoiceStatus;
  customerId: string;
  customer: { id: string; name: string };
  // The invoice a credit note credits.
  creditedInvoiceId: string | null;
  // Null on a draft.
  invoiceNumber: number | null;
  paymentReference: string | null;
  invoiceDate: string;
  deliveryDate: string | null;
  dueDate: string;
  paymentTermDays: number;
  penaltyInterestRate: number;
  buyerReference: string | null;
  description: string;
  bankAccountId: string | null;
  // Copied from the bank account when the invoice is sent.
  iban: string | null;
  bic: string | null;
  // Null on a draft.
  buyer: InvoiceParty | null;
  seller: InvoiceParty | null;
  // The rows' total including VAT.
  totalAmount: number;
  netTotal: number;
  vatTotal: number;
  grossTotal: number;
  // The SALES entry, once sent.
  journalEntryId: string | null;
  createdById: string;
  issuedById: string | null;
  issuedAt: string | null;
  paidById: string | null;
  paidAt: string | null;
  paymentDate: string | null;
  createdAt: string;
  updatedAt: string;
  lines: SalesInvoiceLine[];
  // Only when the invoice is read on its own (GET /:id).
  creditedInvoice?: { id: string; invoiceNumber: number | null } | null;
  creditNotes?: CreditNoteSummary[];
  // What the sent credit notes come to.
  creditedTotal?: number;
}

// A row as entered; the server computes its amount and VAT.
export interface SalesInvoiceLineInput {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  vatRate: number;
  vatReason: SalesVatReason | null;
  accountId: string;
  costCenterId: string | null;
}

// Create and update both send the whole invoice (the update is a PUT). Left
// out, the term comes from the customer or the sales settings, the penalty
// interest and the bank account from the sales settings.
export interface SalesInvoiceInput {
  customerId: string;
  invoiceDate: string;
  deliveryDate: string | null;
  paymentTermDays?: number;
  penaltyInterestRate?: number;
  bankAccountId?: string | null;
  buyerReference: string | null;
  description: string;
  lines: SalesInvoiceLineInput[];
}

// SENT sends a draft, or takes the paid mark off.
export type SalesInvoiceStatusChange = { status: 'SENT' } | { status: 'PAID'; paymentDate: string };

// The columns the list can be sorted by.
export type SalesInvoiceSortField =
  | 'invoiceNumber'
  | 'customer'
  | 'invoiceDate'
  | 'dueDate'
  | 'totalAmount'
  | 'status';

export interface SalesInvoiceListFilter {
  // Any of these; all statuses when empty.
  statuses?: SalesInvoiceStatus[];
  kind?: SalesInvoiceKind;
  customerId?: string;
  // Both ends of each range are inclusive.
  invoiceDateFrom?: string;
  invoiceDateTo?: string;
  dueFrom?: string;
  dueTo?: string;
  // Matched against the number, the customer's name, the reference and the
  // total.
  search?: string;
  // Newest invoice date first when left out.
  sort?: SalesInvoiceSortField;
  order?: SortOrder;
  take?: number;
  skip?: number;
}

// The invoicing settings (GET/PATCH /api/settings/sales).
export interface SalesSettings {
  defaultPaymentTermDays: number;
  penaltyInterestRate: number;
  defaultBankAccountId: string | null;
  // The number the next invoice or credit note sent gets; at least 100, and
  // never at or below one already used.
  nextInvoiceNumber: number;
}

export type SalesSettingsPatch = Partial<SalesSettings>;
