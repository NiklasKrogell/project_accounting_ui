import { filingDeadline } from './DigitalStatementSection';

test('is eight months from the end of the fiscal year', () => {
  expect(filingDeadline('2026-12-31')).toBe('2027-08-31');
  expect(filingDeadline('2026-03-15')).toBe('2026-11-15');
});

test('keeps a month-end a month-end', () => {
  expect(filingDeadline('2026-06-30')).toBe('2027-02-28');
  expect(filingDeadline('2027-06-30')).toBe('2028-02-29');
  expect(filingDeadline('2026-04-30')).toBe('2026-12-31');
});
