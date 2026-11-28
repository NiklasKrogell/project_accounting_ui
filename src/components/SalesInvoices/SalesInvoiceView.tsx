import { useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Link,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { journalEntriesApi } from '../../api/journalEntries';
import { salesInvoicesApi } from '../../api/salesInvoices';
import { decimalText } from '../../lib/amount';
import { formatCurrency, formatDate, formatTimestampDate } from '../../lib/format';
import { formatIban } from '../../lib/iban';
import { formatPaymentReference } from '../../lib/paymentReference';
import { invoiceTotalsCents, todayIso } from '../../lib/salesInvoice';
import { formatVatRate } from '../../lib/vat';
import type { JournalEntry } from '../../types/journal';
import type { InvoiceParty, SalesInvoice } from '../../types/salesInvoice';
import { SALES_INVOICES_PATH } from '../Header/navConfig';
import { InvoiceTotals } from './InvoiceTotals';
import { SalesInvoiceStatusChip } from './SalesInvoiceStatusChip';

interface SalesInvoiceViewProps {
  // Sent, paid or credited.
  invoice: SalesInvoice;
  canEdit: boolean;
  onChanged: (invoice: SalesInvoice) => void;
  // A draft credit note was made from the invoice.
  onCreditNote: (creditNote: SalesInvoice) => void;
}

const EMPTY = '–';

// A sent sales invoice or credit note, as it was sent: its number and
// reference, the frozen buyer and seller, the payment details, the rows and
// totals, its voucher, and (for an invoice) the credit notes made from it. It
// can't be changed; LEDGER+ marks an invoice paid (and takes the mark off),
// and credits it, which makes a draft credit note and opens it.
export function SalesInvoiceView({ invoice, canEdit, onChanged, onCreditNote }: SalesInvoiceViewProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const isCreditNote = invoice.kind === 'CREDIT_NOTE';

  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paidDialog, setPaidDialog] = useState(false);
  const [paymentDate, setPaymentDate] = useState(todayIso());
  const [creditDialog, setCreditDialog] = useState(false);
  const [creditDate, setCreditDate] = useState(todayIso());

  const entryId = invoice.journalEntryId;
  useEffect(() => {
    if (!entryId) return undefined;
    let stale = false;
    journalEntriesApi
      .get(entryId)
      .then((found) => {
        if (!stale) setEntry(found);
      })
      .catch(() => {
        // The voucher number is only extra; the invoice stands without it.
      });
    return () => {
      stale = true;
    };
  }, [entryId]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const markPaid = () =>
    run(async () => {
      setPaidDialog(false);
      onChanged(await salesInvoicesApi.setStatus(invoice.id, { status: 'PAID', paymentDate }));
    });
  const unmarkPaid = () =>
    run(async () => {
      onChanged(await salesInvoicesApi.setStatus(invoice.id, { status: 'SENT' }));
    });
  const credit = () =>
    run(async () => {
      setCreditDialog(false);
      onCreditNote(await salesInvoicesApi.createCreditNote(invoice.id, creditDate));
    });

  const totals = invoiceTotalsCents(invoice.lines);
  const canCredit = !isCreditNote && (invoice.status === 'SENT' || invoice.status === 'PAID');

  return (
    <Box>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        <SalesInvoiceStatusChip status={invoice.status} />
        {invoice.issuedAt && (
          <Typography variant="body2" color="text.secondary">
            {t('salesInvoices.view.sentOn', { date: formatTimestampDate(invoice.issuedAt, lang) })}
          </Typography>
        )}
        {invoice.paymentDate && (
          <Typography variant="body2" color="text.secondary">
            · {t('salesInvoices.view.paidOn', { date: formatDate(invoice.paymentDate, lang) })}
          </Typography>
        )}
        {canEdit && (
          <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
            {invoice.status === 'SENT' && !isCreditNote && (
              <Button variant="contained" onClick={() => setPaidDialog(true)} disabled={busy}>
                {t('salesInvoices.view.markPaid')}
              </Button>
            )}
            {invoice.status === 'PAID' && (
              <Button variant="outlined" onClick={() => void unmarkPaid()} disabled={busy}>
                {t('salesInvoices.view.unmarkPaid')}
              </Button>
            )}
            {canCredit && (
              <Button variant="outlined" color="warning" onClick={() => setCreditDialog(true)} disabled={busy}>
                {t('salesInvoices.view.credit')}
              </Button>
            )}
          </Box>
        )}
      </Box>

      <Card sx={{ mb: 2 }}>
        <CardContent
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' },
            columnGap: 4,
            rowGap: 2,
          }}
        >
          <Group title={t('salesInvoices.page.details')}>
            <Detail label={t('salesInvoices.view.invoiceNumber')} value={String(invoice.invoiceNumber ?? '')} />
            {invoice.paymentReference && (
              <Detail
                label={t('salesInvoices.view.paymentReference')}
                value={formatPaymentReference(invoice.paymentReference)}
              />
            )}
            <Detail label={t('salesInvoices.page.invoiceDate')} value={formatDate(invoice.invoiceDate, lang)} />
            {invoice.deliveryDate && (
              <Detail label={t('salesInvoices.page.deliveryDate')} value={formatDate(invoice.deliveryDate, lang)} />
            )}
            {!isCreditNote && (
              <>
                <Detail label={t('salesInvoices.page.dueDate')} value={formatDate(invoice.dueDate, lang)} />
                <Detail
                  label={t('salesInvoices.page.paymentTermDays')}
                  value={String(invoice.paymentTermDays)}
                />
                <Detail
                  label={t('salesInvoices.page.penaltyInterestRate')}
                  value={decimalText(invoice.penaltyInterestRate)}
                />
              </>
            )}
            {invoice.buyerReference && (
              <Detail label={t('salesInvoices.page.buyerReference')} value={invoice.buyerReference} />
            )}
            {invoice.creditedInvoice && (
              <Detail
                label={t('salesInvoices.page.creditsInvoice')}
                value={
                  <Link component={RouterLink} to={`${SALES_INVOICES_PATH}/${invoice.creditedInvoice.id}`}>
                    {invoice.creditedInvoice.invoiceNumber}
                  </Link>
                }
              />
            )}
            {entry && (
              <Detail
                label={t('salesInvoices.view.voucher')}
                value={
                  <Link component={RouterLink} to="/accounting/journal">
                    {`${t(`voucherType.${entry.voucherType}`)} ${entry.voucherNumber}`}
                  </Link>
                }
              />
            )}
          </Group>
          <Group title={t('salesInvoices.view.buyer')}>
            <Party party={invoice.buyer} />
          </Group>
          <Group title={t('salesInvoices.view.seller')}>
            <Party party={invoice.seller} />
            {invoice.iban && (
              <>
                <Detail label={t('salesInvoices.view.iban')} value={formatIban(invoice.iban)} />
                {invoice.bic && <Detail label={t('salesInvoices.view.bic')} value={invoice.bic} />}
              </>
            )}
          </Group>
        </CardContent>
      </Card>

      {invoice.description && (
        <Typography sx={{ mb: 2, whiteSpace: 'pre-wrap' }}>{invoice.description}</Typography>
      )}

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('salesInvoices.page.columns.description')}</TableCell>
                  <TableCell align="right">{t('salesInvoices.page.columns.quantity')}</TableCell>
                  <TableCell>{t('salesInvoices.page.columns.unit')}</TableCell>
                  <TableCell align="right">{t('salesInvoices.page.columns.unitPrice')}</TableCell>
                  <TableCell align="right">{t('salesInvoices.page.columns.discountPercent')}</TableCell>
                  <TableCell>{t('salesInvoices.page.columns.vatRate')}</TableCell>
                  <TableCell align="right">{t('salesInvoices.page.columns.net')}</TableCell>
                  <TableCell align="right">{t('salesInvoices.page.columns.vat')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invoice.lines.map((line) => (
                  <TableRow key={line.id}>
                    <TableCell sx={{ wordBreak: 'break-word' }}>{line.description || EMPTY}</TableCell>
                    <TableCell align="right">{decimalText(line.quantity)}</TableCell>
                    <TableCell>{line.unit}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {decimalText(line.unitPrice)}
                    </TableCell>
                    <TableCell align="right">
                      {line.discountPercent ? decimalText(line.discountPercent) : ''}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatVatRate(line.vatRate)}
                      {line.vatReason && (
                        <Typography variant="caption" color="text.secondary" component="div">
                          {t(`salesInvoices.vatReason.${line.vatReason}`)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCurrency(line.amount, lang)}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCurrency(line.vatAmount, lang)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <InvoiceTotals totals={totals} lang={lang} />
        </CardContent>
      </Card>

      {!isCreditNote && invoice.creditNotes && invoice.creditNotes.length > 0 && (
        <Card>
          <CardContent>
            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
              {t('salesInvoices.view.creditNotes')}
            </Typography>
            <Typography variant="body2" sx={{ mb: 1 }}>
              {t('salesInvoices.view.credited', {
                credited: formatCurrency(invoice.creditedTotal ?? 0, lang),
                total: formatCurrency(invoice.totalAmount, lang),
              })}
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 3 }}>
              {invoice.creditNotes.map((note) => (
                <li key={note.id}>
                  <Link component={RouterLink} to={`${SALES_INVOICES_PATH}/${note.id}`}>
                    {note.invoiceNumber ?? t('salesInvoices.view.draft')}
                  </Link>
                  {` · ${formatDate(note.invoiceDate, lang)} · ${formatCurrency(note.totalAmount, lang)} · `}
                  {t(`salesInvoices.status.${note.status}`)}
                </li>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      <Dialog open={paidDialog} onClose={() => setPaidDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('salesInvoices.view.paidDialog.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>{t('salesInvoices.view.paidDialog.body')}</DialogContentText>
          <TextField
            type="date"
            label={t('salesInvoices.view.paidDialog.paymentDate')}
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaidDialog(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={() => void markPaid()} disabled={!paymentDate}>
            {t('salesInvoices.view.paidDialog.confirm')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={creditDialog} onClose={() => setCreditDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('salesInvoices.view.creditDialog.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>{t('salesInvoices.view.creditDialog.body')}</DialogContentText>
          <TextField
            type="date"
            label={t('salesInvoices.view.creditDialog.invoiceDate')}
            value={creditDate}
            onChange={(e) => setCreditDate(e.target.value)}
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreditDialog(false)}>{t('common.cancel')}</Button>
          <Button variant="contained" onClick={() => void credit()} disabled={!creditDate}>
            {t('salesInvoices.view.creditDialog.confirm')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section">
      <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
        {title}
      </Typography>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5 }}>
        {children}
      </Box>
    </Box>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <>
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, wordBreak: 'break-word' }}>
        {value || EMPTY}
      </Typography>
    </>
  );
}

// A party's frozen details: name, IDs and address.
function Party({ party }: { party: InvoiceParty | null }) {
  const { t } = useTranslation();
  if (!party) return <Detail label="" value={EMPTY} />;
  const address = [
    party.streetAddress,
    [party.postalCode, party.city].filter(Boolean).join(' '),
    party.country,
  ].filter(Boolean);
  return (
    <>
      <Detail label={t('customers.fields.name')} value={party.name} />
      {party.businessId && <Detail label={t('customers.fields.businessId')} value={party.businessId} />}
      {party.vatNumber && <Detail label={t('customers.fields.vatNumber')} value={party.vatNumber} />}
      {address.length > 0 && <Detail label={t('customers.detail.address')} value={address.join(', ')} />}
    </>
  );
}
