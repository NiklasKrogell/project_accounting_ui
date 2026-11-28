import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Chip,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import type { Account } from '../../types/account';
import { costCenterLabel, type CostCenter } from '../../types/costCenter';
import type { StoredFile } from '../../types/file';
import type { JournalEntry } from '../../types/journal';
import { formatCurrency, formatDate } from '../../lib/format';
import { formatVatRate } from '../../lib/vat';

interface Props {
  entry: JournalEntry;
  accounts: Account[];
  costCenters: CostCenter[];
  // null while they are still loading.
  files: StoredFile[] | null;
  openFileId: string | null;
  onOpenFile: (file: StoredFile) => void;
}

const numeric = { fontVariantNumeric: 'tabular-nums' } as const;

// A saved entry as it is stored, read-only: its details, every line with the
// generated VAT rows after the entered ones, the totals and its documents.
export default function JournalEntryDetails({
  entry,
  accounts,
  costCenters,
  files,
  openFileId,
  onOpenFile,
}: Props) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;

  const accountLabel = (id: string) => {
    const account = accounts.find((a) => a.id === id);
    return account ? `${account.number} ${account.name}` : '';
  };
  const costCenterOf = (id: string | null) => {
    const costCenter = id ? costCenters.find((c) => c.id === id) : undefined;
    return costCenter ? costCenterLabel(costCenter) : '';
  };

  // Lines carry no stored order: the entered ones first, then the VAT rows.
  const lines = [...entry.lines].sort((a, b) => Number(a.isVat) - Number(b.isVat));
  const totals = lines.reduce(
    (sum, line) => {
      const cents = Math.round(line.amount * 100);
      return line.type === 'debit'
        ? { ...sum, debit: sum.debit + cents }
        : { ...sum, credit: sum.credit + cents };
    },
    { debit: 0, credit: 0 },
  );

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mt: 1 }}>
        <Chip
          color="primary"
          variant="outlined"
          label={`${t(`voucherType.${entry.voucherType}`)} #${entry.voucherNumber}`}
        />
        <Typography sx={{ fontWeight: 600, ...numeric }}>{formatDate(entry.date, lang)}</Typography>
        <Typography>{entry.description}</Typography>
      </Box>

      {entry.purchaseInvoiceId && (
        <Alert severity="info" sx={{ mt: 2 }}>
          {t('journalEntry.view.fromPurchaseInvoice')}
        </Alert>
      )}
      {entry.salesInvoiceId && (
        <Alert severity="info" sx={{ mt: 2 }}>
          {t('journalEntry.view.fromSalesInvoice')}
        </Alert>
      )}
      {entry.bankStatementId && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t('journalEntry.view.fromBankStatement')}
        </Typography>
      )}

      <Box sx={{ overflowX: 'auto', mt: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t('journal.columns.account')}</TableCell>
              <TableCell>{t('journal.columns.description')}</TableCell>
              <TableCell align="right">{t('journal.columns.debit')}</TableCell>
              <TableCell align="right">{t('journal.columns.credit')}</TableCell>
              <TableCell align="right">{t('journal.columns.vat')}</TableCell>
              <TableCell>{t('journal.columns.costCenter')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => (
              <TableRow key={line.id} sx={line.isVat ? { '& td': { color: 'text.secondary' } } : undefined}>
                <TableCell>{accountLabel(line.accountId)}</TableCell>
                <TableCell>{line.description}</TableCell>
                <TableCell align="right" sx={numeric}>
                  {line.type === 'debit' ? formatCurrency(line.amount, lang) : ''}
                </TableCell>
                <TableCell align="right" sx={numeric}>
                  {line.type === 'credit' ? formatCurrency(line.amount, lang) : ''}
                </TableCell>
                <TableCell align="right">
                  {!line.isVat && line.vatRate !== 0 ? formatVatRate(line.vatRate) : ''}
                </TableCell>
                <TableCell>{costCenterOf(line.costCenterId)}</TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TableCell colSpan={2} sx={{ fontWeight: 600 }}>
                {t('journalEntry.view.total')}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, ...numeric }}>
                {formatCurrency(totals.debit / 100, lang)}
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 600, ...numeric }}>
                {formatCurrency(totals.credit / 100, lang)}
              </TableCell>
              <TableCell colSpan={2} />
            </TableRow>
          </TableBody>
        </Table>
      </Box>

      <Typography variant="subtitle1" component="h3" sx={{ mt: 3, mb: 0.5 }}>
        {t('journalEntry.files.title')}
      </Typography>
      {files === null ? (
        <Typography color="text.secondary">{t('common.loading')}</Typography>
      ) : files.length === 0 ? (
        <Typography color="text.secondary">{t('journalEntry.view.noFiles')}</Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {files.map((file) => (
            <Box component="li" key={file.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.25 }}>
              <AttachFileIcon fontSize="small" color="action" />
              <Link
                component="button"
                type="button"
                variant="body2"
                onClick={() => onOpenFile(file)}
                sx={{ fontWeight: file.id === openFileId ? 600 : undefined, textAlign: 'left' }}
              >
                {file.originalName}
              </Link>
            </Box>
          ))}
        </Box>
      )}
    </>
  );
}
