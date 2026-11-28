// The rows of a sales invoice as the form edits them, and their checks. Pure,
// so the form and its tests share them. The checks are the backend's
// (sales-invoice.controller.ts and vatReasonProblem in lib/salesInvoice.ts
// there) for what a row can be told by itself; the buyer's side of a VAT
// reason is checked only by the server, when the invoice is sent.

import { decimalText, parseDecimal } from '../../lib/amount';
import {
  DISCOUNT_DECIMALS,
  hasAtMostDecimals,
  QUANTITY_DECIMALS,
  rowNetCents,
  UNIT_PRICE_DECIMALS,
  type SalesRowFigures,
} from '../../lib/salesInvoice';
import type {
  SalesInvoiceLine,
  SalesInvoiceLineInput,
  SalesVatReason,
} from '../../types/salesInvoice';

export interface RowDraft {
  // Identifies the row in the list while it is edited.
  key: string;
  description: string;
  // As typed, with a decimal comma.
  quantity: string;
  unit: string;
  unitPrice: string;
  // '' for no discount.
  discountPercent: string;
  vatRate: number;
  // '' for none.
  vatReason: SalesVatReason | '';
  accountId: string | null;
  costCenterId: string | null;
}

export type RowField = 'quantity' | 'unitPrice' | 'discountPercent' | 'vatReason' | 'accountId';

// An error as a translation key under salesInvoices.page.errors.
export interface RowError {
  key: string;
  params?: Record<string, number>;
}

export interface RowCheck {
  errors: Partial<Record<RowField, RowError>>;
  // The row's own error, when its fields are fine but it comes to nothing.
  rowError: RowError | null;
  // The figures, once the numbers are valid.
  figures: SalesRowFigures | null;
}

let nextKey = 0;
export const newRowKey = () => `row-${++nextKey}`;

export function emptyRow(previous?: RowDraft): RowDraft {
  return {
    key: newRowKey(),
    description: '',
    quantity: '1',
    unit: previous?.unit ?? '',
    unitPrice: '',
    discountPercent: '',
    // A new row goes on the previous row's account at its rate.
    vatRate: previous?.vatRate ?? 25.5,
    vatReason: previous?.vatReason ?? '',
    accountId: previous?.accountId ?? null,
    costCenterId: previous?.costCenterId ?? null,
  };
}

export function rowFromLine(line: SalesInvoiceLine): RowDraft {
  return {
    key: newRowKey(),
    description: line.description,
    quantity: decimalText(line.quantity),
    unit: line.unit,
    unitPrice: decimalText(line.unitPrice),
    discountPercent: line.discountPercent ? decimalText(line.discountPercent) : '',
    vatRate: line.vatRate,
    vatReason: line.vatReason ?? '',
    accountId: line.accountId,
    costCenterId: line.costCenterId,
  };
}

function checkNumber(
  text: string,
  decimals: number,
  { allowZero }: { allowZero: boolean },
): { value: number | null; error?: RowError } {
  const value = parseDecimal(text);
  if (value === null) return { value: null, error: { key: 'numberInvalid' } };
  if (value < 0 || (!allowZero && value === 0)) return { value: null, error: { key: 'notPositive' } };
  if (!hasAtMostDecimals(value, decimals)) {
    return { value: null, error: { key: 'tooManyDecimals', params: { count: decimals } } };
  }
  return { value };
}

// A row of a VAT-registered company needs a reason exactly when it is 0 %;
// one of a company that is not registered is always 0 % and needs none.
export function checkRow(row: RowDraft, vatRegistered: boolean): RowCheck {
  const errors: RowCheck['errors'] = {};
  const quantity = checkNumber(row.quantity, QUANTITY_DECIMALS, { allowZero: false });
  if (quantity.error) errors.quantity = quantity.error;
  const unitPrice = checkNumber(row.unitPrice, UNIT_PRICE_DECIMALS, { allowZero: false });
  if (unitPrice.error) errors.unitPrice = unitPrice.error;
  let discount: number | null = 0;
  if (row.discountPercent.trim()) {
    const checked = checkNumber(row.discountPercent, DISCOUNT_DECIMALS, { allowZero: true });
    discount = checked.value;
    if (checked.error) errors.discountPercent = checked.error;
    else if (discount! > 100) {
      errors.discountPercent = { key: 'discountInvalid' };
      discount = null;
    }
  }
  if (vatRegistered && row.vatRate === 0 && !row.vatReason) {
    errors.vatReason = { key: 'reasonRequired' };
  }
  if (!row.accountId) errors.accountId = { key: 'required' };

  let figures: SalesRowFigures | null = null;
  let rowError: RowError | null = null;
  if (quantity.value !== null && unitPrice.value !== null && discount !== null) {
    figures = {
      quantity: quantity.value,
      unitPrice: unitPrice.value,
      discountPercent: discount,
      vatRate: vatRegistered ? row.vatRate : 0,
    };
    if (rowNetCents(figures) <= 0) rowError = { key: 'amountZero' };
  }
  return { errors, rowError, figures };
}

export function rowIsValid(check: RowCheck): boolean {
  return Object.keys(check.errors).length === 0 && check.rowError === null && check.figures !== null;
}

// The row as the API takes it; only for a valid row. Its rate is the one
// checkRow settled (0 for a company that is not VAT-registered), and a reason
// goes only with a 0 % row.
export function lineInput(row: RowDraft, check: RowCheck): SalesInvoiceLineInput {
  const figures = check.figures!;
  return {
    description: row.description.trim(),
    quantity: figures.quantity,
    unit: row.unit.trim(),
    unitPrice: figures.unitPrice,
    discountPercent: figures.discountPercent,
    vatRate: figures.vatRate,
    vatReason: figures.vatRate === 0 && row.vatReason ? row.vatReason : null,
    accountId: row.accountId!,
    costCenterId: row.costCenterId,
  };
}
