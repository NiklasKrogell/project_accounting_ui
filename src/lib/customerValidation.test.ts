import { EMPTY_CUSTOMER_FORM, validateCustomer } from './customerValidation';

const values = (overrides: Partial<typeof EMPTY_CUSTOMER_FORM>) => ({
  ...EMPTY_CUSTOMER_FORM,
  name: 'Asiakas Oy',
  ...overrides,
});

test('normalizes the fields as the backend stores them', () => {
  const { input, valid } = validateCustomer(
    values({
      name: ' Asiakas Oy ',
      businessId: '1234567 1',
      vatNumber: 'fi 1234 5671',
      email: ' laskut@asiakas.fi ',
      eInvoiceAddress: '0037 12345671',
      eInvoiceOperator: 'e204503',
      paymentTermDays: '30',
    }),
  );
  expect(valid).toBe(true);
  expect(input).toEqual({
    name: 'Asiakas Oy',
    businessId: '1234567-1',
    vatNumber: 'FI12345671',
    email: 'laskut@asiakas.fi',
    phone: null,
    streetAddress: null,
    postalCode: null,
    city: null,
    country: 'FI',
    eInvoiceAddress: '003712345671',
    eInvoiceOperator: 'E204503',
    paymentTermDays: 30,
  });
});

test('checks a Finnish business ID and the VAT number it gives', () => {
  expect(validateCustomer(values({ businessId: '1234567-2' })).errors.businessId).toEqual({
    key: 'businessIdInvalid',
  });
  expect(
    validateCustomer(values({ businessId: '1234567-1', vatNumber: 'FI76543210' })).errors.vatNumber,
  ).toEqual({ key: 'vatNumberMismatch', params: { expected: 'FI12345671' } });
  expect(validateCustomer(values({ country: 'de', businessId: 'HRB 1' })).valid).toBe(true);
});

test('takes a payment term of 0-365 days, or none', () => {
  expect(validateCustomer(values({ paymentTermDays: '' })).input.paymentTermDays).toBeNull();
  expect(validateCustomer(values({ paymentTermDays: '0' })).input.paymentTermDays).toBe(0);
  expect(validateCustomer(values({ paymentTermDays: '366' })).errors.paymentTermDays).toEqual({
    key: 'termInvalid',
  });
  expect(validateCustomer(values({ paymentTermDays: '1,5' })).valid).toBe(false);
});

test('wants a name and a two-letter country', () => {
  const { errors } = validateCustomer(values({ name: ' ', country: 'Suomi' }));
  expect(errors.name).toEqual({ key: 'nameRequired' });
  expect(errors.country).toEqual({ key: 'countryInvalid' });
});
