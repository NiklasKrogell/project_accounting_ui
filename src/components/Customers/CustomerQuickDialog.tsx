import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  type TextFieldProps,
} from '@mui/material';
import { ApiError } from '../../api/client';
import { customersApi } from '../../api/customers';
import {
  CUSTOMER_FIELD_MAX_LENGTH,
  EMPTY_CUSTOMER_FORM,
  validateCustomer,
  type CustomerFormValues,
} from '../../lib/customerValidation';
import type { Customer } from '../../types/customer';

interface CustomerQuickDialogProps {
  open: boolean;
  // Prefills the name: what was typed into the customer picker.
  initialName: string;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
}

type Field = 'name' | 'country' | 'businessId' | 'vatNumber' | 'email';

// Adds a customer from the invoice page with what the invoice needs of it
// most: the name, the country, the business ID and VAT number (which decide
// what a 0 % row may claim), and an email. The rest is left empty, for the
// full CustomerDialog. The checks are the full dialog's.
export function CustomerQuickDialog({ open, initialName, onClose, onCreated }: CustomerQuickDialogProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<CustomerFormValues>(EMPTY_CUSTOMER_FORM);
  // A field's error is held back until it has been left once.
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValues({ ...EMPTY_CUSTOMER_FORM, name: initialName });
    setTouched({});
    setBusy(false);
    setError(null);
  }, [open, initialName]);

  const { input, errors, valid } = validateCustomer(values);

  const shownError = (field: Field) => {
    const fieldError = touched[field] ? errors[field] : undefined;
    return fieldError && t(`customers.errors.${fieldError.key}`, fieldError.params);
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      onCreated(await customersApi.create(input));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('customers.errors.duplicateBusinessId')
          : (err as Error).message,
      );
      setBusy(false);
    }
  }

  const field = (name: Field, extra: TextFieldProps = {}) => (
    <TextField
      label={t(`customers.fields.${name}`)}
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
          maxLength: CUSTOMER_FIELD_MAX_LENGTH[name],
          ...(extra.slotProps?.htmlInput as object | undefined),
        },
      }}
    />
  );

  const upper = { slotProps: { htmlInput: { autoCapitalize: 'characters' } } };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle>{t('customers.quickDialog.title')}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {field('name', { required: true, autoFocus: true })}
            {field('country', {
              required: true,
              helperText: shownError('country') ?? t('customers.fields.countryHint'),
              ...upper,
            })}
            {field('businessId')}
            {field('vatNumber', upper)}
            {field('email', { type: 'email' })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="contained" disabled={busy || !valid}>
            {busy ? t('customers.quickDialog.submitting') : t('customers.quickDialog.submit')}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
