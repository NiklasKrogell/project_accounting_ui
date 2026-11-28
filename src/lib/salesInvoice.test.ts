import {
  dueDateOf,
  hasAtMostDecimals,
  invoiceTotalsCents,
  rowCents,
  rowNetCents,
} from './salesInvoice';

// The same cases as the backend's tests/unit/salesInvoice.test.ts: the page
// previews what the backend stores, so the two must agree to the cent.
const figures = (quantity: number, unitPrice: number, discountPercent = 0, vatRate = 25.5) => ({
  quantity,
  unitPrice,
  discountPercent,
  vatRate,
});

test('multiplies the quantity by the unit price and takes the discount off', () => {
  expect(rowNetCents(figures(1, 100))).toBe(10000);
  expect(rowNetCents(figures(3, 19.9))).toBe(5970);
  expect(rowNetCents(figures(2.5, 80))).toBe(20000);
  expect(rowNetCents(figures(1, 100, 10))).toBe(9000);
  expect(rowNetCents(figures(4, 12.5, 12.5))).toBe(4375);
});

test('rounds once, half up, to the cent, exactly', () => {
  expect(rowNetCents(figures(3, 0.3333))).toBe(100);
  expect(rowNetCents(figures(1.5, 0.0333))).toBe(5);
  expect(rowNetCents(figures(1, 1.005))).toBe(101);
  expect(rowNetCents(figures(999_999.999, 9_999.9999))).toBe(999_999_989_000);
});

test('gives the VAT on the net amount', () => {
  expect(rowCents(figures(1, 100))).toEqual({ net: 10000, vat: 2550 });
  expect(rowCents(figures(3, 19.9, 0, 13.5))).toEqual({ net: 5970, vat: 806 });
  expect(rowCents(figures(1, 50, 0, 0))).toEqual({ net: 5000, vat: 0 });
});

test('totals the rows with the VAT by rate', () => {
  const totals = invoiceTotalsCents([
    figures(2, 50),
    figures(3, 19.9, 10, 10),
    figures(1, 20),
  ]);
  expect(totals).toEqual({
    net: 17373,
    vat: 3597,
    gross: 20970,
    byRate: [
      { vatRate: 25.5, net: 12000, vat: 3060 },
      { vatRate: 10, net: 5373, vat: 537 },
    ],
  });
});

test('allows float noise but not another decimal', () => {
  expect(hasAtMostDecimals(0.1 + 0.2, 2)).toBe(true);
  expect(hasAtMostDecimals(1.005, 3)).toBe(true);
  expect(hasAtMostDecimals(1.0005, 3)).toBe(false);
});

test('adds the term to the invoice date across months and years', () => {
  expect(dueDateOf('2025-03-10', 14)).toBe('2025-03-24');
  expect(dueDateOf('2025-12-20', 14)).toBe('2026-01-03');
  expect(dueDateOf('2024-02-15', 14)).toBe('2024-02-29');
  expect(dueDateOf('2025-03-10', 0)).toBe('2025-03-10');
});
