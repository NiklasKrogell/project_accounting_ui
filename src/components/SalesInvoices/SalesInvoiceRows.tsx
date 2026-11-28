import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Autocomplete,
  Box,
  Button,
  IconButton,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  type TextFieldProps,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import { formatCurrency } from '../../lib/format';
import { rowCents } from '../../lib/salesInvoice';
import { formatVatRate, VAT_RATES } from '../../lib/vat';
import type { Account } from '../../types/account';
import type { CostCenter } from '../../types/costCenter';
import { SALES_VAT_REASONS, type SalesVatReason } from '../../types/salesInvoice';
import { emptyRow, type RowCheck, type RowDraft, type RowField } from './invoiceDraft';

const accountLabel = (a: Account) => `${a.number} ${a.name}`;

// The accounts sales are booked on come first in the picker.
const SALES_CLASSES = new Set(['REVENUE', 'OTHER_OPERATING_INCOME']);

interface SalesInvoiceRowsProps {
  rows: RowDraft[];
  checks: RowCheck[];
  onChange: (rows: RowDraft[]) => void;
  // Whether a field's error is to be shown yet (it has been left, or a save
  // was tried).
  shown: (rowKey: string, field: RowField) => boolean;
  onTouch: (rowKey: string, field: RowField) => void;
  accounts: Account[];
  costCenters: CostCenter[];
  vatRegistered: boolean;
  readOnly: boolean;
  lang: string;
}

// The rows of a sales invoice as a table: description, quantity, unit, unit
// price net of VAT, discount, VAT rate (and its reason on a 0 % row of a
// VAT-registered company), account and cost center, with the net amount and
// VAT each row comes to, computed as the backend will (lib/salesInvoice.ts).
// A new row takes the previous row's unit, account, rate and cost center;
// picking an account takes its default VAT rate while the company is
// VAT-registered.
export function SalesInvoiceRows({
  rows,
  checks,
  onChange,
  shown,
  onTouch,
  accounts,
  costCenters,
  vatRegistered,
  readOnly,
  lang,
}: SalesInvoiceRowsProps) {
  const { t } = useTranslation();

  const accountOptions = useMemo(
    () =>
      [...accounts].sort((a, b) => {
        const aSales = SALES_CLASSES.has(a.accountGroup?.mainClass ?? '') ? 0 : 1;
        const bSales = SALES_CLASSES.has(b.accountGroup?.mainClass ?? '') ? 0 : 1;
        return aSales - bSales || a.number.localeCompare(b.number, undefined, { numeric: true });
      }),
    [accounts],
  );

  const update = (key: string, patch: Partial<RowDraft>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const pickAccount = (row: RowDraft, account: Account | null) => {
    const patch: Partial<RowDraft> = { accountId: account?.id ?? null };
    if (vatRegistered && account?.defaultVatRate != null) {
      patch.vatRate = account.defaultVatRate;
      if (account.defaultVatRate !== 0) patch.vatReason = '';
    }
    update(row.key, patch);
  };

  const errorText = (row: RowDraft, check: RowCheck, field: RowField) => {
    const error = shown(row.key, field) ? check.errors[field] : undefined;
    return error ? t(`salesInvoices.page.errors.${error.key}`, error.params) : undefined;
  };

  const numberField = (row: RowDraft, check: RowCheck, field: 'quantity' | 'unitPrice' | 'discountPercent', extra: TextFieldProps = {}) => {
    const error = errorText(row, check, field);
    return (
      <TextField
        size="small"
        variant="standard"
        value={row[field]}
        onChange={(e) => update(row.key, { [field]: e.target.value })}
        onBlur={() => onTouch(row.key, field)}
        error={Boolean(error)}
        helperText={error}
        disabled={readOnly}
        fullWidth
        {...extra}
        slotProps={{
          htmlInput: {
            inputMode: 'decimal',
            maxLength: 20,
            style: { textAlign: 'right' },
            'aria-label': t(`salesInvoices.page.columns.${field}`),
          },
        }}
      />
    );
  };

  const showCostCenters = costCenters.length > 0 || rows.some((r) => r.costCenterId);

  return (
    <Box>
      <TableContainer>
        <Table size="small" sx={{ '& td, & th': { px: 1 }, '& td': { verticalAlign: 'top' } }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ minWidth: 200 }}>{t('salesInvoices.page.columns.description')}</TableCell>
              <TableCell align="right" sx={{ width: 80 }}>{t('salesInvoices.page.columns.quantity')}</TableCell>
              <TableCell sx={{ width: 70 }}>{t('salesInvoices.page.columns.unit')}</TableCell>
              <TableCell align="right" sx={{ width: 110 }}>{t('salesInvoices.page.columns.unitPrice')}</TableCell>
              <TableCell align="right" sx={{ width: 70 }}>{t('salesInvoices.page.columns.discountPercent')}</TableCell>
              <TableCell sx={{ width: 90 }}>{t('salesInvoices.page.columns.vatRate')}</TableCell>
              {vatRegistered && (
                <TableCell sx={{ width: 190 }}>{t('salesInvoices.page.columns.vatReason')}</TableCell>
              )}
              <TableCell sx={{ minWidth: 220 }}>{t('salesInvoices.page.columns.account')}</TableCell>
              {showCostCenters && (
                <TableCell sx={{ width: 150 }}>{t('salesInvoices.page.columns.costCenter')}</TableCell>
              )}
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{t('salesInvoices.page.columns.net')}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>{t('salesInvoices.page.columns.vat')}</TableCell>
              {!readOnly && <TableCell sx={{ width: 40 }} />}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row, index) => {
              const check = checks[index]!;
              const cents = check.figures ? rowCents(check.figures) : null;
              const account = accounts.find((a) => a.id === row.accountId) ?? null;
              const accountError = errorText(row, check, 'accountId');
              const reasonError = errorText(row, check, 'vatReason');
              return (
                <TableRow key={row.key}>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      value={row.description}
                      onChange={(e) => update(row.key, { description: e.target.value })}
                      disabled={readOnly}
                      fullWidth
                      multiline
                      slotProps={{
                        htmlInput: {
                          maxLength: 500,
                          'aria-label': t('salesInvoices.page.columns.description'),
                        },
                      }}
                    />
                    {check.rowError && shown(row.key, 'quantity') && shown(row.key, 'unitPrice') && (
                      <Typography variant="caption" color="error">
                        {t(`salesInvoices.page.errors.${check.rowError.key}`)}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{numberField(row, check, 'quantity')}</TableCell>
                  <TableCell>
                    <TextField
                      size="small"
                      variant="standard"
                      value={row.unit}
                      onChange={(e) => update(row.key, { unit: e.target.value })}
                      disabled={readOnly}
                      fullWidth
                      slotProps={{
                        htmlInput: { maxLength: 20, 'aria-label': t('salesInvoices.page.columns.unit') },
                      }}
                    />
                  </TableCell>
                  <TableCell>{numberField(row, check, 'unitPrice')}</TableCell>
                  <TableCell>{numberField(row, check, 'discountPercent')}</TableCell>
                  <TableCell>
                    <TextField
                      select
                      size="small"
                      variant="standard"
                      value={vatRegistered ? String(row.vatRate) : '0'}
                      onChange={(e) => {
                        const vatRate = Number(e.target.value);
                        update(row.key, { vatRate, ...(vatRate !== 0 ? { vatReason: '' } : {}) });
                      }}
                      disabled={readOnly || !vatRegistered}
                      fullWidth
                      slotProps={{
                        htmlInput: { 'aria-label': t('salesInvoices.page.columns.vatRate') },
                      }}
                    >
                      {VAT_RATES.map((rate) => (
                        <MenuItem key={rate} value={String(rate)}>
                          {formatVatRate(rate)}
                        </MenuItem>
                      ))}
                    </TextField>
                  </TableCell>
                  {vatRegistered && (
                    <TableCell>
                      {row.vatRate === 0 && (
                        <TextField
                          select
                          size="small"
                          variant="standard"
                          value={row.vatReason}
                          onChange={(e) => update(row.key, { vatReason: e.target.value as SalesVatReason })}
                          onBlur={() => onTouch(row.key, 'vatReason')}
                          error={Boolean(reasonError)}
                          helperText={reasonError}
                          disabled={readOnly}
                          fullWidth
                          slotProps={{
                            htmlInput: { 'aria-label': t('salesInvoices.page.columns.vatReason') },
                          }}
                        >
                          {SALES_VAT_REASONS.map((reason) => (
                            <MenuItem key={reason} value={reason}>
                              {t(`salesInvoices.vatReason.${reason}`)}
                            </MenuItem>
                          ))}
                        </TextField>
                      )}
                    </TableCell>
                  )}
                  <TableCell>
                    <Autocomplete
                      size="small"
                      options={accountOptions}
                      value={account}
                      onChange={(_, picked) => pickAccount(row, picked)}
                      onBlur={() => onTouch(row.key, 'accountId')}
                      getOptionLabel={accountLabel}
                      isOptionEqualToValue={(a, b) => a.id === b.id}
                      disabled={readOnly}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          variant="standard"
                          placeholder={t('salesInvoices.page.columns.account')}
                          error={Boolean(accountError)}
                          helperText={accountError}
                        />
                      )}
                    />
                  </TableCell>
                  {showCostCenters && (
                    <TableCell>
                      <TextField
                        select
                        size="small"
                        variant="standard"
                        value={row.costCenterId ?? ''}
                        onChange={(e) => update(row.key, { costCenterId: e.target.value || null })}
                        disabled={readOnly}
                        fullWidth
                        slotProps={{
                          htmlInput: { 'aria-label': t('salesInvoices.page.columns.costCenter') },
                        }}
                      >
                        <MenuItem value="">–</MenuItem>
                        {costCenters.map((cc) => (
                          <MenuItem key={cc.id} value={cc.id}>
                            {`${cc.code} ${cc.name}`}
                          </MenuItem>
                        ))}
                      </TextField>
                    </TableCell>
                  )}
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', pt: 1.5 }}>
                    {cents ? formatCurrency(cents.net / 100, lang) : '–'}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', pt: 1.5 }}>
                    {cents ? formatCurrency(cents.vat / 100, lang) : '–'}
                  </TableCell>
                  {!readOnly && (
                    <TableCell>
                      <Tooltip title={t('salesInvoices.page.removeRow')}>
                        <IconButton
                          size="small"
                          aria-label={t('salesInvoices.page.removeRow')}
                          onClick={() => onChange(rows.filter((r) => r.key !== row.key))}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {rows.length === 0 && (
        <Typography color="text.secondary" sx={{ p: 1 }}>
          {t('salesInvoices.page.noRows')}
        </Typography>
      )}
      {!readOnly && (
        <Button
          startIcon={<AddIcon />}
          onClick={() => onChange([...rows, emptyRow(rows[rows.length - 1])])}
          sx={{ mt: 1 }}
        >
          {t('salesInvoices.page.addRow')}
        </Button>
      )}
    </Box>
  );
}
