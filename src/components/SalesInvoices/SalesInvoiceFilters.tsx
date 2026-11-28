import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  InputAdornment,
  Radio,
  RadioGroup,
  TextField,
  Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import {
  SALES_INVOICE_STATUSES,
  type SalesInvoiceKind,
  type SalesInvoiceStatus,
} from '../../types/salesInvoice';

// What the list is narrowed down to. Dates are 'YYYY-MM-DD' or '' for open.
export interface SalesInvoiceFilterValues {
  search: string;
  // Any of these; all statuses when empty.
  statuses: SalesInvoiceStatus[];
  // Invoices or credit notes only; '' for both.
  kind: SalesInvoiceKind | '';
  invoiceDateFrom: string;
  invoiceDateTo: string;
  dueFrom: string;
  dueTo: string;
}

export const EMPTY_FILTERS: SalesInvoiceFilterValues = {
  search: '',
  statuses: [],
  kind: '',
  invoiceDateFrom: '',
  invoiceDateTo: '',
  dueFrom: '',
  dueTo: '',
};

export function hasActiveFilters(values: SalesInvoiceFilterValues): boolean {
  return (
    values.search.trim() !== '' ||
    values.statuses.length > 0 ||
    values.kind !== '' ||
    values.invoiceDateFrom !== '' ||
    values.invoiceDateTo !== '' ||
    values.dueFrom !== '' ||
    values.dueTo !== ''
  );
}

interface SalesInvoiceFiltersProps {
  values: SalesInvoiceFilterValues;
  onChange: (values: SalesInvoiceFilterValues) => void;
}

type DateField = 'invoiceDateFrom' | 'invoiceDateTo' | 'dueFrom' | 'dueTo';

// The left-hand pane of the sales invoice page: a search over the invoice
// number, the customer, the reference and the amount, the statuses to show,
// invoices or credit notes only, and a range for the invoice date and for the
// due date. Every change is handed up at once; the page decides when to load.
export function SalesInvoiceFilters({ values, onChange }: SalesInvoiceFiltersProps) {
  const { t } = useTranslation();

  const toggleStatus = (status: SalesInvoiceStatus, checked: boolean) => {
    // Kept in the order of SALES_INVOICE_STATUSES.
    const statuses = SALES_INVOICE_STATUSES.filter((s) =>
      s === status ? checked : values.statuses.includes(s),
    );
    onChange({ ...values, statuses });
  };

  const dateField = (field: DateField, labelKey: string) => (
    <TextField
      type="date"
      size="small"
      fullWidth
      label={t(labelKey)}
      value={values[field]}
      onChange={(e) => onChange({ ...values, [field]: e.target.value })}
      slotProps={{ inputLabel: { shrink: true } }}
    />
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h6" component="h2">
        {t('salesInvoices.filters.title')}
      </Typography>

      <TextField
        type="search"
        size="small"
        fullWidth
        label={t('salesInvoices.filters.search')}
        helperText={t('salesInvoices.filters.searchHint')}
        value={values.search}
        onChange={(e) => onChange({ ...values, search: e.target.value })}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
      />

      <FormControl component="fieldset">
        <FormLabel component="legend" sx={{ mb: 0.5 }}>
          {t('salesInvoices.filters.status')}
        </FormLabel>
        <FormGroup>
          {SALES_INVOICE_STATUSES.map((status) => (
            <FormControlLabel
              key={status}
              label={t(`salesInvoices.status.${status}`)}
              control={
                <Checkbox
                  size="small"
                  checked={values.statuses.includes(status)}
                  onChange={(e) => toggleStatus(status, e.target.checked)}
                />
              }
            />
          ))}
        </FormGroup>
      </FormControl>

      <FormControl component="fieldset">
        <FormLabel component="legend" sx={{ mb: 0.5 }}>
          {t('salesInvoices.filters.kind')}
        </FormLabel>
        <RadioGroup
          value={values.kind}
          onChange={(e) => onChange({ ...values, kind: e.target.value as SalesInvoiceKind | '' })}
        >
          <FormControlLabel value="" control={<Radio size="small" />} label={t('salesInvoices.filters.kindAll')} />
          <FormControlLabel
            value="INVOICE"
            control={<Radio size="small" />}
            label={t('salesInvoices.filters.kindInvoice')}
          />
          <FormControlLabel
            value="CREDIT_NOTE"
            control={<Radio size="small" />}
            label={t('salesInvoices.filters.kindCreditNote')}
          />
        </RadioGroup>
      </FormControl>

      <FormControl component="fieldset" sx={{ gap: 1.5 }}>
        <FormLabel component="legend" sx={{ mb: 1.5 }}>
          {t('salesInvoices.filters.invoiceDate')}
        </FormLabel>
        {dateField('invoiceDateFrom', 'salesInvoices.filters.from')}
        {dateField('invoiceDateTo', 'salesInvoices.filters.to')}
      </FormControl>

      <FormControl component="fieldset" sx={{ gap: 1.5 }}>
        <FormLabel component="legend" sx={{ mb: 1.5 }}>
          {t('salesInvoices.filters.dueDate')}
        </FormLabel>
        {dateField('dueFrom', 'salesInvoices.filters.from')}
        {dateField('dueTo', 'salesInvoices.filters.to')}
      </FormControl>

      <Button
        variant="outlined"
        disabled={!hasActiveFilters(values)}
        onClick={() => onChange(EMPTY_FILTERS)}
      >
        {t('salesInvoices.filters.clear')}
      </Button>
    </Box>
  );
}
