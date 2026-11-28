// Euro amounts as the forms take them: text with a Finnish decimal comma.

// Accepts Finnish comma decimals ('123,45' / '-123,45'). Returns null when not a number.
export function parseAmount(value: string): number | null {
  if (!value.trim()) return null;
  const n = parseFloat(value.trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

// A plain decimal as a form takes it (a quantity, a unit price, a percent):
// '1,5', '0.25' or '12'. Unlike parseAmount the whole text must be the number,
// so '1,5 kpl' is no number. Returns null when blank or not a number.
export function parseDecimal(value: string): number | null {
  const text = value.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

// A decimal as a field shows it, with a comma and no trailing zeros: 1,5.
export function decimalText(value: number): string {
  return String(value).replace('.', ',');
}

// An amount as an amount field shows it: 125,50 or -100,00.
export function amountText(amount: number): string {
  return amount.toFixed(2).replace('.', ',');
}

export function toCents(value: number): number {
  return Math.round(value * 100);
}
