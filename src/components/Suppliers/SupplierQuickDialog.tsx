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
import { suppliersApi } from '../../api/suppliers';
import {
  EMPTY_SUPPLIER_FORM,
  orNull,
  SUPPLIER_FIELD_MAX_LENGTH,
  validateSupplier,
  type SupplierFormValues,
} from '../../lib/supplierValidation';
import type { Supplier } from '../../types/supplier';

interface SupplierQuickDialogProps {
  open: boolean;
  // Prefills the name: what was typed into the supplier picker.
  initialName: string;
  onClose: () => void;
  onCreated: (supplier: Supplier) => void;
}

type Field = 'name' | 'country' | 'businessId' | 'vatNumber' | 'iban' | 'bic';

// Adds a supplier from the new purchase invoice dialog with what an invoice
// shows of it: the name, the country, the business ID and VAT number, and the
// bank details, which then prefill the supplier's next invoices. The rest of
// the supplier (contact details, address, default account and VAT rate) is
// left empty, for the full SupplierDialog. The checks are the full dialog's
// (src/lib/supplierValidation.ts), which mirror the backend's.
export function SupplierQuickDialog({ open, initialName, onClose, onCreated }: SupplierQuickDialogProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<SupplierFormValues>(EMPTY_SUPPLIER_FORM);
  // A field's error is held back until it has been left once.
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setValues({ ...EMPTY_SUPPLIER_FORM, name: initialName });
    setTouched({});
    setBusy(false);
    setError(null);
  }, [open, initialName]);

  const { normalized, errors, valid } = validateSupplier(values);

  const shownError = (field: Field) => {
    const fieldError = touched[field] ? errors[field] : undefined;
    return fieldError && t(`suppliers.errors.${fieldError.key}`, fieldError.params);
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      const supplier = await suppliersApi.create({
        name: normalized.name,
        businessId: orNull(normalized.businessId),
        vatNumber: orNull(normalized.vatNumber),
        email: null,
        phone: null,
        streetAddress: null,
        postalCode: null,
        city: null,
        country: normalized.country,
        iban: orNull(normalized.iban),
        bic: orNull(normalized.bic),
        defaultAccountId: null,
        defaultVatRate: null,
      });
      onCreated(supplier);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('suppliers.errors.duplicateBusinessId')
          : (err as Error).message,
      );
      setBusy(false);
    }
  }

  const field = (name: Field, extra: TextFieldProps = {}) => (
    <TextField
      label={t(`suppliers.fields.${name}`)}
      value={values[name]}
      onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
      onBlur={() => setTouched((v) => ({ ...v, [name]: true }))}
      error={Boolean(shownError(name))}
      helperText={shownError(name)}
      fullWidth
      {...extra}
    />
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <Box component="form" noValidate onSubmit={handleSubmit}>
        <DialogTitle>{t('suppliers.quickDialog.title')}</DialogTitle>
        <DialogContent>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            {field('name', { required: true, autoFocus: true, slotProps: { htmlInput: { maxLength: SUPPLIER_FIELD_MAX_LENGTH.name } } })}
            {field('country', {
              required: true,
              helperText: shownError('country') ?? t('suppliers.fields.countryHint'),
              slotProps: { htmlInput: { maxLength: SUPPLIER_FIELD_MAX_LENGTH.country, autoCapitalize: 'characters' } },
            })}
            {field('businessId', { slotProps: { htmlInput: { maxLength: SUPPLIER_FIELD_MAX_LENGTH.businessId } } })}
            {field('vatNumber', { slotProps: { htmlInput: { maxLength: SUPPLIER_FIELD_MAX_LENGTH.vatNumber, autoCapitalize: 'characters' } } })}
            {field('iban', {
              slotProps: { htmlInput: { maxLength: SUPPLIER_FIELD_MAX_LENGTH.iban, autoCapitalize: 'characters', spellCheck: false } },
            })}
            {field('bic', { slotProps: { htmlInput: { maxLength: SUPPLIER_FIELD_MAX_LENGTH.bic, autoCapitalize: 'characters' } } })}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button type="submit" variant="contained" disabled={busy || !valid}>
            {busy ? t('suppliers.quickDialog.submitting') : t('suppliers.quickDialog.submit')}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
