import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  createFilterOptions,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
  type TextFieldProps,
} from '@mui/material';
import { accountsApi } from '../../api/accounts';
import { bankAccountsApi } from '../../api/bankAccounts';
import { companySettingsApi } from '../../api/companySettings';
import { costCentersApi } from '../../api/costCenters';
import { customersApi } from '../../api/customers';
import { salesInvoicesApi } from '../../api/salesInvoices';
import { salesSettingsApi } from '../../api/salesSettings';
import { decimalText, parseDecimal } from '../../lib/amount';
import { formatDate } from '../../lib/format';
import { formatIban } from '../../lib/iban';
import { dueDateOf, hasAtMostDecimals, invoiceTotalsCents, todayIso } from '../../lib/salesInvoice';
import type { Account } from '../../types/account';
import type { BankAccount } from '../../types/bankAccount';
import type { CostCenter } from '../../types/costCenter';
import type { Customer } from '../../types/customer';
import type { SalesInvoice, SalesInvoiceInput, SalesSettings } from '../../types/salesInvoice';
import { CustomerQuickDialog } from '../Customers/CustomerQuickDialog';
import { InvoiceTotals } from './InvoiceTotals';
import { SalesInvoiceRows } from './SalesInvoiceRows';
import {
  checkRow,
  emptyRow,
  lineInput,
  rowFromLine,
  rowIsValid,
  type RowDraft,
  type RowField,
} from './invoiceDraft';

interface SalesInvoiceFormProps {
  // The draft to edit; null for a new invoice.
  invoice: SalesInvoice | null;
  // Picks a customer for a new invoice (the customer page's "Uusi lasku").
  initialCustomerId?: string | null;
  canEdit: boolean;
  // Whether anything differs from what is saved, for the page to ask before
  // leaving.
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (invoice: SalesInvoice) => void;
  onSent: (invoice: SalesInvoice) => void;
  onDeleted: () => void;
}

// An option of the customer picker: a customer, or the last one, which adds a
// customer by the name typed so far.
type CustomerOption = Customer | { addNew: true; name: string };

const isAddNew = (option: CustomerOption): option is { addNew: true; name: string } =>
  'addNew' in option;

const filterCustomers = createFilterOptions<Customer>({
  stringify: (customer) => `${customer.name} ${customer.businessId ?? ''}`,
});

type HeaderField = 'customer' | 'invoiceDate' | 'term' | 'penalty';

interface Loaded {
  customers: Customer[];
  accounts: Account[];
  costCenters: CostCenter[];
  bankAccounts: BankAccount[];
  settings: SalesSettings;
  vatRegistered: boolean;
}

interface Header {
  customerId: string | null;
  invoiceDate: string;
  deliveryDate: string;
  term: string;
  penalty: string;
  // '' for none.
  bankAccountId: string;
  buyerReference: string;
  description: string;
}

// What is compared to tell whether the form differs from what is saved.
const snapshotOf = (header: Header, rows: RowDraft[]) =>
  JSON.stringify({ header, rows: rows.map(({ key, ...row }) => row) });

// The form of a sales invoice draft (or a draft credit note): its details and
// its rows, with totals computed as the backend will. Saving stores the
// draft; sending saves it if needed, asks, and then sends it, which numbers
// and books it. A credit note stays with its invoice's customer and has no
// payment term, penalty interest or bank account of its own.
export function SalesInvoiceForm({
  invoice,
  initialCustomerId,
  canEdit,
  onDirtyChange,
  onSaved,
  onSent,
  onDeleted,
}: SalesInvoiceFormProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const isCreditNote = invoice?.kind === 'CREDIT_NOTE';
  const readOnly = !canEdit;

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [header, setHeader] = useState<Header>({
    customerId: null,
    invoiceDate: todayIso(),
    deliveryDate: '',
    term: '',
    penalty: '',
    bankAccountId: '',
    buyerReference: '',
    description: '',
  });
  // The term follows the customer until it is set by hand (a saved draft's
  // term is its own).
  const [termEdited, setTermEdited] = useState(invoice !== null);
  const [rows, setRows] = useState<RowDraft[]>([]);
  const [customerInput, setCustomerInput] = useState('');
  const [quickAddName, setQuickAddName] = useState<string | null>(null);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  // Set by a save or send that was tried with errors: every error shows.
  const [showAll, setShowAll] = useState(false);
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'send' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const [confirmingSend, setConfirmingSend] = useState(false);

  // The invoice is read once, when the form mounts: the page gives a form
  // for another invoice a new key.
  const initial = useRef({ invoice, initialCustomerId });

  useEffect(() => {
    let stale = false;
    Promise.all([
      customersApi.list(),
      accountsApi.list(),
      costCentersApi.list(),
      bankAccountsApi.list(),
      salesSettingsApi.get(),
      companySettingsApi.get(),
    ])
      .then(([customers, accounts, costCenters, bankAccounts, settings, companySettings]) => {
        if (stale) return;
        const { invoice: draft, initialCustomerId: customerId } = initial.current;
        let start: Header;
        let startRows: RowDraft[];
        if (draft) {
          start = {
            customerId: draft.customerId,
            invoiceDate: draft.invoiceDate,
            deliveryDate: draft.deliveryDate ?? '',
            term: String(draft.paymentTermDays),
            penalty: decimalText(draft.penaltyInterestRate),
            bankAccountId: draft.bankAccountId ?? '',
            buyerReference: draft.buyerReference ?? '',
            description: draft.description,
          };
          startRows = draft.lines.map(rowFromLine);
        } else {
          const customer = customers.data.find((c) => c.id === customerId) ?? null;
          start = {
            customerId: customer?.id ?? null,
            invoiceDate: todayIso(),
            deliveryDate: '',
            term: String(customer?.paymentTermDays ?? settings.defaultPaymentTermDays),
            penalty: decimalText(settings.penaltyInterestRate),
            bankAccountId:
              bankAccounts.find((b) => b.id === settings.defaultBankAccountId && b.isActive)?.id ?? '',
            buyerReference: '',
            description: '',
          };
          startRows = [emptyRow()];
        }
        setLoaded({
          customers: customers.data,
          accounts,
          costCenters,
          bankAccounts,
          settings,
          vatRegistered: companySettings.vatRegistered,
        });
        setHeader(start);
        setRows(startRows);
        // A new invoice counts as changed once anything is entered; a draft
        // once it differs from what was loaded.
        setSnapshot(draft ? snapshotOf(start, startRows) : null);
      })
      .catch((err) => {
        if (!stale) setLoadError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, []);

  const vatRegistered = loaded?.vatRegistered ?? true;
  const customers = loaded?.customers ?? [];
  const customer = customers.find((c) => c.id === header.customerId) ?? null;
  const checks = useMemo(() => rows.map((row) => checkRow(row, vatRegistered)), [rows, vatRegistered]);

  const current = snapshotOf(header, rows);
  const dirty =
    loaded !== null &&
    (snapshot === null
      ? invoice === null &&
        (header.customerId !== null || rows.some((r) => r.description || r.unitPrice))
      : current !== snapshot);
  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  // Before the page is left with the browser (reload, close), ask too.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // The header's checks, as the backend makes them.
  const termText = header.term.trim();
  const term = /^\d+$/.test(termText) ? Number(termText) : null;
  const penalty = parseDecimal(header.penalty);
  const headerErrors: Partial<Record<HeaderField, string>> = {};
  if (!header.customerId) headerErrors.customer = t('salesInvoices.page.errors.required');
  if (!header.invoiceDate) headerErrors.invoiceDate = t('salesInvoices.page.errors.required');
  if (!isCreditNote) {
    if (term === null || term > 365) headerErrors.term = t('salesInvoices.page.errors.termInvalid');
    if (penalty === null || penalty < 0 || penalty > 100 || !hasAtMostDecimals(penalty, 2)) {
      headerErrors.penalty = t('salesInvoices.page.errors.penaltyInvalid');
    }
  }
  const rowsValid = checks.every(rowIsValid);
  const valid = Object.keys(headerErrors).length === 0 && rowsValid;

  const touch = (name: string) =>
    setTouched((set) => (set.has(name) ? set : new Set(set).add(name)));
  const shownHeader = (field: HeaderField) =>
    showAll || touched.has(field) ? headerErrors[field] : undefined;
  const shownRow = (rowKey: string, field: RowField) => showAll || touched.has(`${rowKey}.${field}`);

  const totals = invoiceTotalsCents(checks.flatMap((c) => (c.figures ? [c.figures] : [])));

  const setField = <K extends keyof Header>(key: K, value: Header[K]) => {
    setSavedNote(false);
    setHeader((h) => ({ ...h, [key]: value }));
  };

  const pickCustomer = (picked: Customer | null) => {
    setSavedNote(false);
    setHeader((h) => ({
      ...h,
      customerId: picked?.id ?? null,
      ...(!termEdited && loaded
        ? { term: String(picked?.paymentTermDays ?? loaded.settings.defaultPaymentTermDays) }
        : {}),
    }));
  };

  const handleCustomerCreated = (created: Customer) => {
    setLoaded((l) =>
      l
        ? { ...l, customers: [...l.customers, created].sort((a, b) => a.name.localeCompare(b.name, 'fi')) }
        : l,
    );
    pickCustomer(created);
    setQuickAddName(null);
  };

  const buildInput = (): SalesInvoiceInput => ({
    customerId: header.customerId!,
    invoiceDate: header.invoiceDate,
    deliveryDate: header.deliveryDate || null,
    // A credit note keeps what its invoice gave it (term and interest 0).
    paymentTermDays: isCreditNote ? 0 : term!,
    penaltyInterestRate: isCreditNote ? 0 : penalty!,
    bankAccountId: header.bankAccountId || null,
    buyerReference: header.buyerReference.trim() || null,
    description: header.description.trim(),
    lines: rows.map((row, i) => lineInput(row, checks[i]!)),
  });

  // Saves the form as it is, when it needs saving; returns the saved draft.
  async function persist(): Promise<SalesInvoice> {
    const input = buildInput();
    const saved = invoice
      ? await salesInvoicesApi.update(invoice.id, input)
      : await salesInvoicesApi.create(input);
    setSnapshot(snapshotOf(header, rows));
    onSaved(saved);
    return saved;
  }

  async function handleSave() {
    if (!valid) {
      setShowAll(true);
      return;
    }
    setBusy('save');
    setError(null);
    try {
      await persist();
      setSavedNote(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  function requestSend() {
    if (!valid || rows.length === 0) {
      setShowAll(true);
      if (rows.length === 0) setError(t('salesInvoices.page.errors.noRowsToSend'));
      return;
    }
    setError(null);
    setConfirmingSend(true);
  }

  async function handleSend() {
    setConfirmingSend(false);
    setBusy('send');
    setError(null);
    try {
      const draft = dirty || !invoice ? await persist() : invoice;
      onSent(await salesInvoicesApi.setStatus(draft.id, { status: 'SENT' }));
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (!invoice || !window.confirm(t('salesInvoices.page.confirmDelete'))) return;
    setBusy('delete');
    setError(null);
    try {
      await salesInvoicesApi.remove(invoice.id);
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
      setBusy(null);
    }
  }

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!loaded) return <Typography>{t('common.loading')}</Typography>;

  const headerProps = (field: HeaderField): TextFieldProps => ({
    onBlur: () => touch(field),
    error: Boolean(shownHeader(field)),
    helperText: shownHeader(field),
    disabled: readOnly,
    fullWidth: true,
  });
  const dueDate = header.invoiceDate && term !== null ? dueDateOf(header.invoiceDate, term) : null;
  // A bank account taken out of use since stays on a draft that has it.
  const bankOptions = loaded.bankAccounts.filter((b) => b.isActive || b.id === header.bankAccountId);

  return (
    <Box>
      {readOnly && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t('salesInvoices.page.readOnlyNote')}
        </Typography>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      {savedNote && !dirty && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSavedNote(false)}>
          {t('salesInvoices.page.saved')}
        </Alert>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
            {t('salesInvoices.page.details')}
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' },
              gap: 2,
            }}
          >
            <Autocomplete<CustomerOption>
              sx={{ gridColumn: { md: 'span 2' } }}
              options={customers}
              value={customer}
              onChange={(_, picked) => {
                if (picked && isAddNew(picked)) setQuickAddName(picked.name);
                else pickCustomer(picked);
              }}
              inputValue={customerInput}
              onInputChange={(_, value) => setCustomerInput(value)}
              filterOptions={(options, state) => [
                ...filterCustomers(options.filter((o): o is Customer => !isAddNew(o)), state),
                { addNew: true, name: state.inputValue.trim() },
              ]}
              getOptionLabel={(option) => option.name}
              getOptionKey={(option) => (isAddNew(option) ? 'add-new' : option.id)}
              isOptionEqualToValue={(a, b) => !isAddNew(a) && !isAddNew(b) && a.id === b.id}
              renderOption={({ key, ...props }, option) => (
                <Box component="li" key={key} {...props}>
                  {isAddNew(option) ? (
                    <Typography color="primary">
                      {option.name
                        ? t('salesInvoices.page.addCustomerNamed', { name: option.name })
                        : t('salesInvoices.page.addCustomer')}
                    </Typography>
                  ) : (
                    <Box>
                      <Typography>{option.name}</Typography>
                      {option.businessId && (
                        <Typography variant="caption" color="text.secondary">
                          {option.businessId}
                        </Typography>
                      )}
                    </Box>
                  )}
                </Box>
              )}
              disabled={readOnly || isCreditNote}
              renderInput={(params) => (
                <TextField
                  {...params}
                  {...headerProps('customer')}
                  disabled={readOnly || isCreditNote}
                  label={t('salesInvoices.page.customer')}
                  required
                />
              )}
            />
            <TextField
              {...headerProps('invoiceDate')}
              type="date"
              required
              label={t('salesInvoices.page.invoiceDate')}
              value={header.invoiceDate}
              onChange={(e) => setField('invoiceDate', e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              type="date"
              label={t('salesInvoices.page.deliveryDate')}
              value={header.deliveryDate}
              onChange={(e) => setField('deliveryDate', e.target.value)}
              disabled={readOnly}
              fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
            />

            {!isCreditNote && (
              <>
                <TextField
                  {...headerProps('term')}
                  label={t('salesInvoices.page.paymentTermDays')}
                  value={header.term}
                  onChange={(e) => {
                    setTermEdited(true);
                    setField('term', e.target.value);
                  }}
                  helperText={
                    shownHeader('term') ??
                    (dueDate ? `${t('salesInvoices.page.dueDate')} ${formatDate(dueDate, lang)}` : undefined)
                  }
                  slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 3 } }}
                />
                <TextField
                  {...headerProps('penalty')}
                  label={t('salesInvoices.page.penaltyInterestRate')}
                  value={header.penalty}
                  onChange={(e) => setField('penalty', e.target.value)}
                  slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 6 } }}
                />
                <TextField
                  select
                  sx={{ gridColumn: { md: 'span 2' } }}
                  label={t('salesInvoices.page.bankAccount')}
                  value={header.bankAccountId}
                  onChange={(e) => setField('bankAccountId', e.target.value)}
                  disabled={readOnly}
                  fullWidth
                >
                  <MenuItem value="">{t('salesInvoices.page.noBankAccount')}</MenuItem>
                  {bankOptions.map((bank) => (
                    <MenuItem key={bank.id} value={bank.id}>
                      {`${bank.name} (${formatIban(bank.iban)})`}
                    </MenuItem>
                  ))}
                </TextField>
              </>
            )}
            <TextField
              sx={{ gridColumn: { md: 'span 2' } }}
              label={t('salesInvoices.page.buyerReference')}
              value={header.buyerReference}
              onChange={(e) => setField('buyerReference', e.target.value)}
              disabled={readOnly}
              fullWidth
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              sx={{ gridColumn: { md: 'span 2' } }}
              label={t('salesInvoices.page.description')}
              value={header.description}
              onChange={(e) => setField('description', e.target.value)}
              disabled={readOnly}
              fullWidth
              multiline
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
          </Box>
        </CardContent>
      </Card>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
            {t('salesInvoices.page.rows')}
          </Typography>
          {!vatRegistered && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t('salesInvoices.page.vatNotRegistered')}
            </Typography>
          )}
          <SalesInvoiceRows
            rows={rows}
            checks={checks}
            onChange={(next) => {
              setSavedNote(false);
              setRows(next);
            }}
            shown={shownRow}
            onTouch={(rowKey, field) => touch(`${rowKey}.${field}`)}
            accounts={loaded.accounts}
            costCenters={loaded.costCenters}
            vatRegistered={vatRegistered}
            readOnly={readOnly}
            lang={lang}
          />
          <InvoiceTotals totals={totals} lang={lang} />
        </CardContent>
      </Card>

      {canEdit && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="contained" onClick={requestSend} disabled={busy !== null}>
            {busy === 'send' ? t('salesInvoices.page.sending') : t('salesInvoices.page.send')}
          </Button>
          <Button
            variant="outlined"
            onClick={() => void handleSave()}
            disabled={busy !== null || (invoice !== null && !dirty)}
          >
            {busy === 'save' ? t('salesInvoices.page.saving') : t('salesInvoices.page.save')}
          </Button>
          {invoice && (
            <Button
              color="error"
              onClick={() => void handleDelete()}
              disabled={busy !== null}
              sx={{ ml: 'auto' }}
            >
              {busy === 'delete' ? t('salesInvoices.page.deleting') : t('salesInvoices.page.delete')}
            </Button>
          )}
        </Box>
      )}

      <Dialog open={confirmingSend} onClose={() => setConfirmingSend(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('salesInvoices.page.sendDialog.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t(
              isCreditNote
                ? 'salesInvoices.page.sendDialog.bodyCreditNote'
                : 'salesInvoices.page.sendDialog.body',
              { date: header.invoiceDate ? formatDate(header.invoiceDate, lang) : '' },
            )}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmingSend(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={() => void handleSend()}>
            {t('salesInvoices.page.sendDialog.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      <CustomerQuickDialog
        open={quickAddName !== null}
        initialName={quickAddName ?? ''}
        onClose={() => setQuickAddName(null)}
        onCreated={handleCustomerCreated}
      />
    </Box>
  );
}
