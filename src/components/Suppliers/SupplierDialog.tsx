import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
  type TextFieldProps,
} from '@mui/material';
import { ApiError } from '../../api/client';
import { accountsApi } from '../../api/accounts';
import { companySettingsApi } from '../../api/companySettings';
import { suppliersApi } from '../../api/suppliers';
import {
  EMPTY_SUPPLIER_FORM,
  orNull,
  SUPPLIER_FIELD_MAX_LENGTH,
  validateSupplier,
  type SupplierFormField,
  type SupplierFormValues,
} from '../../lib/supplierValidation';
import { formatVatRate, VAT_RATES } from '../../lib/vat';
import type { Supplier } from '../../types/supplier';

// What the dialog is open for: a new supplier, or an existing one to edit.
export type SupplierDialogTarget = { mode: 'create' } | { mode: 'edit'; supplier: Supplier };

interface SupplierDialogProps {
  // null keeps the dialog closed.
  target: SupplierDialogTarget | null;
  onClose: () => void;
  onSaved: (supplier: Supplier) => void;
}

type AccountOption = { id: string; number: string; name: string };

const accountLabel = (account: AccountOption) => `${account.number} ${account.name}`;

function formValues(supplier: Supplier): SupplierFormValues {
  return {
    name: supplier.name,
    country: supplier.country,
    businessId: supplier.businessId ?? '',
    vatNumber: supplier.vatNumber ?? '',
    iban: supplier.iban ?? '',
    bic: supplier.bic ?? '',
    email: supplier.email ?? '',
    phone: supplier.phone ?? '',
    streetAddress: supplier.streetAddress ?? '',
    postalCode: supplier.postalCode ?? '',
    city: supplier.city ?? '',
  };
}

// Create/edit dialog for a supplier with all of its fields. The checks are
// those of the quick-add (src/lib/supplierValidation.ts), which mirror the
// backend's. The update is a full replace, so every field is sent. The
// default account and VAT rate only prefill new purchase invoice rows; the
// VAT rate can't be picked while the company is not VAT-registered, but a
// stored one is kept.
export function SupplierDialog({ target, onClose, onSaved }: SupplierDialogProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<SupplierFormValues>(EMPTY_SUPPLIER_FORM);
  const [defaultAccount, setDefaultAccount] = useState<AccountOption | null>(null);
  // '' for none, else one of VAT_RATES as a string.
  const [defaultVatRate, setDefaultVatRate] = useState('');
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [vatRegistered, setVatRegistered] = useState(true);
  // A field's error is held back until it has been left once.
  const [touched, setTouched] = useState<Partial<Record<SupplierFormField, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reload the form whenever the dialog is opened for something else.
  useEffect(() => {
    if (!target) return;
    const supplier = target.mode === 'edit' ? target.supplier : null;
    setValues(supplier ? formValues(supplier) : EMPTY_SUPPLIER_FORM);
    setDefaultAccount(supplier?.defaultAccount ?? null);
    setDefaultVatRate(supplier?.defaultVatRate != null ? String(supplier.defaultVatRate) : '');
    setTouched({});
    setBusy(false);
    setError(null);

    let stale = false;
    accountsApi
      .list()
      .then((list) => {
        if (!stale) setAccounts(list.map(({ id, number, name }) => ({ id, number, name })));
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    companySettingsApi
      .get()
      .then((settings) => {
        if (!stale) setVatRegistered(settings.vatRegistered);
      })
      .catch(() => {
        // The rate stays pickable; the backend has the final word.
      });
    return () => {
      stale = true;
    };
  }, [target]);

  const { normalized, errors, valid } = validateSupplier(values);

  const shownError = (field: SupplierFormField) => {
    const fieldError = touched[field] ? errors[field] : undefined;
    return fieldError && t(`suppliers.errors.${fieldError.key}`, fieldError.params);
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!target || !valid) return;
    setBusy(true);
    setError(null);
    const input = {
      name: normalized.name,
      businessId: orNull(normalized.businessId),
      vatNumber: orNull(normalized.vatNumber),
      email: orNull(normalized.email),
      phone: orNull(normalized.phone),
      streetAddress: orNull(normalized.streetAddress),
      postalCode: orNull(normalized.postalCode),
      city: orNull(normalized.city),
      country: normalized.country,
      iban: orNull(normalized.iban),
      bic: orNull(normalized.bic),
      defaultAccountId: defaultAccount?.id ?? null,
      defaultVatRate: defaultVatRate === '' ? null : Number(defaultVatRate),
    };
    try {
      const saved =
        target.mode === 'edit'
          ? await suppliersApi.update(target.supplier.id, input)
          : await suppliersApi.create(input);
      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('suppliers.errors.duplicateBusinessId')
          : (err as Error).message,
      );
      setBusy(false);
    }
  }

  const field = (name: SupplierFormField, extra: TextFieldProps = {}) => (
    <TextField
      label={t(`suppliers.fields.${name}`)}
      value={values[name]}
      onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
      onBlur={() => setTouched((v) => ({ ...v, [name]: true }))}
      error={Boolean(shownError(name))}
      helperText={shownError(name)}
      fullWidth
      {...extra}
      slotProps={{
        ...extra.slotProps,
        htmlInput: {
          maxLength: SUPPLIER_FIELD_MAX_LENGTH[name],
          ...(extra.slotProps?.htmlInput as object | undefined),
        },
      }}
    />
  );

  const section = (titleKey: string) => (
    <Typography variant="subtitle2" color="text.secondary" sx={{ mt: 1 }}>
      {t(titleKey)}
    </Typography>
  );

  const upper = { slotProps: { htmlInput: { autoCapitalize: 'characters', spellCheck: false } } };

  return (
    <Dialog open={target !== null} onClose={busy ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle>
          {t(target?.mode === 'edit' ? 'suppliers.dialog.editTitle' : 'suppliers.dialog.createTitle')}
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {section('suppliers.dialog.basics')}
            {field('name', { required: true, autoFocus: true })}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 2fr 2fr' }, gap: 2 }}>
              {field('country', {
                required: true,
                helperText: shownError('country') ?? t('suppliers.fields.countryHint'),
                ...upper,
              })}
              {field('businessId')}
              {field('vatNumber', upper)}
            </Box>

            {section('suppliers.dialog.contact')}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2 }}>
              {field('email', { type: 'email' })}
              {field('phone', { type: 'tel' })}
            </Box>
            {field('streetAddress')}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 2fr' }, gap: 2 }}>
              {field('postalCode')}
              {field('city')}
            </Box>

            {section('suppliers.dialog.bank')}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '2fr 1fr' }, gap: 2 }}>
              {field('iban', upper)}
              {field('bic', upper)}
            </Box>

            {section('suppliers.dialog.defaults')}
            <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
              {t('suppliers.dialog.defaultsHint')}
            </Typography>
            <Autocomplete
              options={accounts}
              value={defaultAccount}
              onChange={(_, account) => setDefaultAccount(account)}
              getOptionLabel={accountLabel}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField {...params} label={t('suppliers.fields.defaultAccount')} />
              )}
            />
            <TextField
              select
              label={t('suppliers.fields.defaultVatRate')}
              value={defaultVatRate}
              onChange={(e) => setDefaultVatRate(e.target.value)}
              disabled={!vatRegistered}
              helperText={vatRegistered ? undefined : t('suppliers.dialog.vatNotRegistered')}
              fullWidth
            >
              <MenuItem value="">{t('suppliers.dialog.noDefaultVatRate')}</MenuItem>
              {VAT_RATES.map((rate) => (
                <MenuItem key={rate} value={String(rate)}>
                  {formatVatRate(rate)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="contained" disabled={busy || !valid}>
            {busy ? t('suppliers.dialog.submitting') : t('suppliers.dialog.submit')}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
