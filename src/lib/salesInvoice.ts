// Sales invoice row arithmetic, mirroring the backend's src/lib/salesInvoice.ts,
// which is what computes and stores a row's amount and VAT — the invoice page
// only previews them, so the two must round identically. Change both together.

import { vatCents } from './vat';

// How many decimals each entered figure of a row may have (the backend refuses
// more).
export const QUANTITY_DECIMALS = 3;
export const UNIT_PRICE_DECIMALS = 4;
export const DISCOUNT_DECIMALS = 2;

// Whether a number has at most that many decimals (allowing for the binary
// noise of a float typed with them).
export function hasAtMostDecimals(value: number, decimals: number): boolean {
  const scaled = value * 10 ** decimals;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

export interface SalesRowFigures {
  quantity: number;
  // Net of VAT.
  unitPrice: number;
  // Percent, 0-100.
  discountPercent: number;
  vatRate: number;
}

// The net amount of a row in cents: quantity × unit price × (1 - discount),
// rounded half up to the cent once, computed in BigInt on the figures scaled
// to integers. (BigInt() calls rather than literals: the build targets ES6.)
export function rowNetCents(row: Omit<SalesRowFigures, 'vatRate'>): number {
  const quantity = BigInt(Math.round(row.quantity * 10 ** QUANTITY_DECIMALS));
  const price = BigInt(Math.round(row.unitPrice * 10 ** UNIT_PRICE_DECIMALS));
  const kept = BigInt(10000 - Math.round(row.discountPercent * 10 ** DISCOUNT_DECIMALS));
  // In 10^-11 euros, of which a cent is 10^9.
  const product = quantity * price * kept;
  const perCent = BigInt(1000000000);
  const two = BigInt(2);
  return Number((two * product + perCent) / (two * perCent));
}

// A row's net amount and VAT in cents, as the backend stores them.
export function rowCents(row: SalesRowFigures): { net: number; vat: number } {
  const net = rowNetCents(row);
  return { net, vat: vatCents(net, row.vatRate) };
}

export interface InvoiceTotalsCents {
  net: number;
  vat: number;
  gross: number;
  // The VAT by rate, in the order the rates first appear.
  byRate: { vatRate: number; net: number; vat: number }[];
}

export function invoiceTotalsCents(rows: readonly SalesRowFigures[]): InvoiceTotalsCents {
  const byRate: InvoiceTotalsCents['byRate'] = [];
  let net = 0;
  let vat = 0;
  for (const row of rows) {
    const cents = rowCents(row);
    net += cents.net;
    vat += cents.vat;
    const rate = byRate.find((r) => r.vatRate === row.vatRate);
    if (rate) {
      rate.net += cents.net;
      rate.vat += cents.vat;
    } else {
      byRate.push({ vatRate: row.vatRate, net: cents.net, vat: cents.vat });
    }
  }
  return { net, vat, gross: net + vat, byRate };
}

// A due date: the invoice date and the term in days, as 'YYYY-MM-DD'.
export function dueDateOf(invoiceDate: string, termDays: number): string {
  const [year, month, day] = invoiceDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + termDays)).toISOString().slice(0, 10);
}

// Today in the viewer's own calendar, as 'YYYY-MM-DD'.
export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
