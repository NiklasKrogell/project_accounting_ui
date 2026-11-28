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
  Typography,
  type TextFieldProps,
} from '@mui/material';
import { ApiError } from '../../api/client';
import { customersApi } from '../../api/customers';
import {
  CUSTOMER_FIELD_MAX_LENGTH,
  customerFormValues,
  EMPTY_CUSTOMER_FORM,
  validateCustomer,
  type CustomerFormField,
  type CustomerFormValues,
} from '../../lib/customerValidation';
import type { Customer } from '../../types/customer';

// What the dialog is open for: a new customer, or an existing one to edit.
export type CustomerDialogTarget = { mode: 'create' } | { mode: 'edit'; customer: Customer };

interface CustomerDialogProps {
  // null keeps the dialog closed.
  target: CustomerDialogTarget | null;
  onClose: () => void;
  onSaved: (customer: Customer) => void;
}

// Create/edit dialog for a customer with all of its fields, like the
// supplier dialog. The checks (src/lib/customerValidation.ts) mirror the
// backend's. The update is a full replace, so every field is sent. The
// payment term only prefills the customer's new invoices.
export function CustomerDialog({ target, onClose, onSaved }: CustomerDialogProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<CustomerFormValues>(EMPTY_CUSTOMER_FORM);
  // A field's error is held back until it has been left once.
  const [touched, setTouched] = useState<Partial<Record<CustomerFormField, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reload the form whenever the dialog is opened for something else.
  useEffect(() => {
    if (!target) return;
    setValues(target.mode === 'edit' ? customerFormValues(target.customer) : EMPTY_CUSTOMER_FORM);
    setTouched({});
    setBusy(false);
    setError(null);
  }, [target]);

  const { input, errors, valid } = validateCustomer(values);

  const shownError = (field: CustomerFormField) => {
    const fieldError = touched[field] ? errors[field] : undefined;
    return fieldError && t(`customers.errors.${fieldError.key}`, fieldError.params);
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!target || !valid) return;
    setBusy(true);
    setError(null);
    try {
      const saved =
        target.mode === 'edit'
          ? await customersApi.update(target.customer.id, input)
          : await customersApi.create(input);
      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('customers.errors.duplicateBusinessId')
          : (err as Error).message,
      );
      setBusy(false);
    }
  }

  const field = (name: CustomerFormField, extra: TextFieldProps = {}) => (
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
          {t(target?.mode === 'edit' ? 'customers.dialog.editTitle' : 'customers.dialog.createTitle')}
        </DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {section('customers.dialog.basics')}
            {field('name', { required: true, autoFocus: true })}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 2fr 2fr' }, gap: 2 }}>
              {field('country', {
                required: true,
                helperText: shownError('country') ?? t('customers.fields.countryHint'),
                ...upper,
              })}
              {field('businessId')}
              {field('vatNumber', upper)}
            </Box>

            {section('customers.dialog.contact')}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2 }}>
              {field('email', { type: 'email' })}
              {field('phone', { type: 'tel' })}
            </Box>
            {field('streetAddress')}
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 2fr' }, gap: 2 }}>
              {field('postalCode')}
              {field('city')}
            </Box>

            {section('customers.dialog.invoicing')}
            <Typography variant="body2" color="text.secondary" sx={{ mt: -1 }}>
              {t('customers.dialog.invoicingHint')}
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2 }}>
              {field('eInvoiceAddress', upper)}
              {field('eInvoiceOperator', upper)}
            </Box>
            {field('paymentTermDays', {
              helperText: shownError('paymentTermDays') ?? t('customers.fields.paymentTermHint'),
              slotProps: { htmlInput: { inputMode: 'numeric' } },
            })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="contained" disabled={busy || !valid}>
            {busy ? t('customers.dialog.submitting') : t('customers.dialog.submit')}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
