import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Autocomplete,
  Box,
  Divider,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../../../auth/AuthContext';
import { accountsApi } from '../../../api/accounts';
import { bankAccountsApi } from '../../../api/bankAccounts';
import { chartOfAccountsApi } from '../../../api/chartOfAccounts';
import { salesSettingsApi } from '../../../api/salesSettings';
import { parseDecimal, decimalText } from '../../../lib/amount';
import { hasAtMostDecimals } from '../../../lib/salesInvoice';
import { formatIban } from '../../../lib/iban';
import { roleAtLeast } from '../../../lib/roles';
import type { Account } from '../../../types/account';
import type { BankAccount } from '../../../types/bankAccount';
import type { SalesSettings, SalesSettingsPatch } from '../../../types/salesInvoice';
import { SettingsSection } from '../SettingsSection';

const accountLabel = (a: Account) => `${a.number} ${a.name}`;

// The smallest number the series may continue from (the backend's
// MIN_INVOICE_NUMBER: a reference number needs three digits before its check
// digit).
const MIN_INVOICE_NUMBER = 100;

interface Draft {
  term: string;
  penalty: string;
  bankAccountId: string;
  nextNumber: string;
}

const draftOf = (settings: SalesSettings): Draft => ({
  term: String(settings.defaultPaymentTermDays),
  penalty: decimalText(settings.penaltyInterestRate),
  bankAccountId: settings.defaultBankAccountId ?? '',
  nextNumber: String(settings.nextInvoiceNumber),
});

// Company settings for invoicing: the defaults of new sales invoices (payment
// term, penalty interest, the bank account they are paid to), the next number
// of the invoice series, and the trade receivables account sent invoices are
// booked on. The first group is the sales settings (ACCOUNTANT+ changes, as
// the backend enforces), the account a chart setting (LEDGER+); each is saved
// only when it changed. Reloaded whenever the active company changes.
export function InvoicingSettings() {
  const { t } = useTranslation();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canEditSettings = roleAtLeast(activeMembership?.role, 'ACCOUNTANT');
  const canEditAccount = roleAtLeast(activeMembership?.role, 'LEDGER');

  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  // What the backend has; the draft and receivable below are being edited.
  const [stored, setStored] = useState<SalesSettings | null>(null);
  const [storedReceivableId, setStoredReceivableId] = useState<string | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft>({ term: '', penalty: '', bankAccountId: '', nextNumber: '' });
  const [receivable, setReceivable] = useState<Account | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    // Guards against a slow response for the previous company landing after
    // the user has switched to another one.
    let stale = false;
    setAccounts(null);
    setStored(null);
    setStoredReceivableId(undefined);
    setReceivable(null);
    setLoadError(null);
    Promise.all([
      accountsApi.list(),
      bankAccountsApi.list(),
      salesSettingsApi.get(),
      chartOfAccountsApi.getTradeReceivablesAccount(),
    ])
      .then(([accountList, bankAccountList, settings, receivables]) => {
        if (stale) return;
        setAccounts(accountList);
        setBankAccounts(bankAccountList);
        setStored(settings);
        setDraft(draftOf(settings));
        setStoredReceivableId(receivables.tradeReceivablesAccountId);
        setReceivable(
          accountList.find((a) => a.id === receivables.tradeReceivablesAccountId) ?? null,
        );
      })
      .catch((err) => {
        if (!stale) setLoadError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [companyId]);

  // The fields as numbers, null when not valid.
  const term = /^\d+$/.test(draft.term.trim()) ? Number(draft.term.trim()) : null;
  const termValid = term !== null && term <= 365;
  const penalty = parseDecimal(draft.penalty);
  const penaltyValid = penalty !== null && penalty >= 0 && penalty <= 100 && hasAtMostDecimals(penalty, 2);
  const nextNumber = /^\d+$/.test(draft.nextNumber.trim()) ? Number(draft.nextNumber.trim()) : null;
  const nextNumberValid = nextNumber !== null && nextNumber >= MIN_INVOICE_NUMBER;

  const patch: SalesSettingsPatch = {};
  if (stored) {
    if (termValid && term !== stored.defaultPaymentTermDays) patch.defaultPaymentTermDays = term!;
    if (penaltyValid && penalty !== stored.penaltyInterestRate) patch.penaltyInterestRate = penalty!;
    if ((draft.bankAccountId || null) !== stored.defaultBankAccountId) {
      patch.defaultBankAccountId = draft.bankAccountId || null;
    }
    if (nextNumberValid && nextNumber !== stored.nextInvoiceNumber) patch.nextInvoiceNumber = nextNumber!;
  }
  const settingsValid = termValid && penaltyValid && nextNumberValid;
  const settingsDirty = Object.keys(patch).length > 0;
  const receivableDirty =
    storedReceivableId !== undefined && (receivable?.id ?? null) !== storedReceivableId;

  async function save() {
    if (settingsDirty) {
      const saved = await salesSettingsApi.update(patch);
      setStored(saved);
      setDraft(draftOf(saved));
    }
    if (receivableDirty) {
      const saved = await chartOfAccountsApi.setTradeReceivablesAccount({
        tradeReceivablesAccountId: receivable?.id ?? null,
      });
      setStoredReceivableId(saved.tradeReceivablesAccountId);
    }
  }

  const settingsDisabled = !canEditSettings || stored === null;
  // The default may be one taken out of use since; it is still shown.
  const bankOptions = bankAccounts.filter((b) => b.isActive || b.id === draft.bankAccountId);

  return (
    <SettingsSection
      // Remounted per company so a "saved" note or error never carries over.
      key={companyId}
      title={t('invoicingSettings.title')}
      // Nothing is saved while a field is not valid, so no half of a change
      // goes through without the other.
      dirty={(settingsDirty || receivableDirty) && settingsValid}
      onSave={save}
      readOnlyNote={canEditAccount ? undefined : t('invoicingSettings.readOnlyNote')}
    >
      {loadError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {loadError}
        </Alert>
      )}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 480 }}>
        <Typography variant="subtitle2" color="text.secondary">
          {t('invoicingSettings.defaults')}
        </Typography>
        <TextField
          label={t('invoicingSettings.defaultPaymentTermDays')}
          value={draft.term}
          onChange={(e) => setDraft((d) => ({ ...d, term: e.target.value }))}
          disabled={settingsDisabled}
          error={stored !== null && !termValid}
          helperText={stored !== null && !termValid ? t('invoicingSettings.errors.termInvalid') : undefined}
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 3 } }}
        />
        <TextField
          label={t('invoicingSettings.penaltyInterestRate')}
          value={draft.penalty}
          onChange={(e) => setDraft((d) => ({ ...d, penalty: e.target.value }))}
          disabled={settingsDisabled}
          error={stored !== null && !penaltyValid}
          helperText={
            stored !== null && !penaltyValid
              ? t('invoicingSettings.errors.penaltyInvalid')
              : t('invoicingSettings.penaltyInterestHint')
          }
          slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 6 } }}
        />
        <TextField
          select
          label={t('invoicingSettings.defaultBankAccount')}
          value={draft.bankAccountId}
          onChange={(e) => setDraft((d) => ({ ...d, bankAccountId: e.target.value }))}
          disabled={settingsDisabled}
        >
          <MenuItem value="">{t('invoicingSettings.noBankAccount')}</MenuItem>
          {bankOptions.map((bank) => (
            <MenuItem key={bank.id} value={bank.id}>
              {`${bank.name} (${formatIban(bank.iban)})`}
            </MenuItem>
          ))}
        </TextField>

        <Divider sx={{ my: 1 }} />
        <Typography variant="subtitle2" color="text.secondary">
          {t('invoicingSettings.numbering')}
        </Typography>
        <TextField
          label={t('invoicingSettings.nextInvoiceNumber')}
          value={draft.nextNumber}
          onChange={(e) => setDraft((d) => ({ ...d, nextNumber: e.target.value }))}
          disabled={settingsDisabled}
          error={stored !== null && !nextNumberValid}
          helperText={
            stored !== null && !nextNumberValid
              ? t('invoicingSettings.errors.numberInvalid')
              : t('invoicingSettings.nextInvoiceNumberHint')
          }
          slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 9 } }}
        />

        <Divider sx={{ my: 1 }} />
        <Typography variant="subtitle2" color="text.secondary">
          {t('invoicingSettings.accounting')}
        </Typography>
        <Autocomplete
          options={accounts ?? []}
          value={receivable}
          onChange={(_, account) => setReceivable(account)}
          getOptionLabel={accountLabel}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          loading={accounts === null}
          loadingText={t('common.loading')}
          disabled={!canEditAccount || storedReceivableId === undefined}
          renderInput={(params) => (
            <TextField
              {...params}
              label={t('invoicingSettings.receivablesAccount')}
              helperText={t('invoicingSettings.receivablesHint')}
              fullWidth
            />
          )}
        />
      </Box>
    </SettingsSection>
  );
}
