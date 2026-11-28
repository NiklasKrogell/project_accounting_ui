import { useTranslation } from 'react-i18next';
import {
  Box,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  Typography,
} from '@mui/material';
import type {
  SalesInvoice,
  SalesInvoiceSortField,
  SortOrder,
} from '../../types/salesInvoice';
import { formatCurrency, formatDate } from '../../lib/format';
import { formatPaymentReference } from '../../lib/paymentReference';
import { SalesInvoiceStatusChip } from './SalesInvoiceStatusChip';

export interface SalesInvoiceSort {
  field: SalesInvoiceSortField;
  order: SortOrder;
}

type Column = 'invoiceNumber' | 'customer' | 'invoiceDate' | 'dueDate' | 'paymentReference' | 'totalAmount' | 'status';

// The columns in their order. All but the reference sort the list (the
// server doesn't sort by it).
const COLUMNS: { field: Column; sortable: boolean; align?: 'right' }[] = [
  { field: 'invoiceNumber', sortable: true },
  { field: 'customer', sortable: true },
  { field: 'invoiceDate', sortable: true },
  { field: 'dueDate', sortable: true },
  { field: 'paymentReference', sortable: false },
  { field: 'totalAmount', sortable: true, align: 'right' },
  { field: 'status', sortable: true },
];

interface SalesInvoiceTableProps {
  // Null while the first page is loading.
  invoices: SalesInvoice[] | null;
  total: number;
  page: number;
  rowsPerPage: number;
  onPageChange: (page: number) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  sort: SalesInvoiceSort;
  onSortChange: (sort: SalesInvoiceSort) => void;
  onOpen: (invoice: SalesInvoice) => void;
  // Shown when the page has no invoices.
  emptyText: string;
  lang: string;
  // On a customer's own page every invoice is that customer's.
  hideCustomer?: boolean;
}

// The sales invoices and credit notes a page at a time, sorted by the server:
// a click on a column's header sorts by it, a second click turns the order
// around. A row opens the invoice. A draft has no number yet; a credit note
// is tagged as one. The pagination is pinned under the rows, which scroll on
// their own.
export function SalesInvoiceTable({
  invoices,
  total,
  page,
  rowsPerPage,
  onPageChange,
  onRowsPerPageChange,
  sort,
  onSortChange,
  onOpen,
  emptyText,
  lang,
  hideCustomer = false,
}: SalesInvoiceTableProps) {
  const { t } = useTranslation();
  const columns = hideCustomer ? COLUMNS.filter(({ field }) => field !== 'customer') : COLUMNS;

  const handleSort = (field: SalesInvoiceSortField) => {
    onSortChange(
      field === sort.field
        ? { field, order: sort.order === 'asc' ? 'desc' : 'asc' }
        : { field, order: 'asc' },
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {invoices === null ? (
          <Typography sx={{ p: 2 }}>{t('common.loading')}</Typography>
        ) : invoices.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 2 }}>
            {emptyText}
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {columns.map(({ field, sortable, align }) => {
                    const label = t(`salesInvoices.columns.${field}`);
                    if (!sortable) {
                      return (
                        <TableCell key={field} align={align} sx={{ whiteSpace: 'nowrap' }}>
                          {label}
                        </TableCell>
                      );
                    }
                    const sortField = field as SalesInvoiceSortField;
                    const active = sort.field === sortField;
                    return (
                      <TableCell
                        key={field}
                        align={align}
                        sortDirection={active ? sort.order : false}
                        sx={{ whiteSpace: 'nowrap' }}
                      >
                        <TableSortLabel
                          active={active}
                          direction={active ? sort.order : 'asc'}
                          onClick={() => handleSort(sortField)}
                        >
                          {label}
                        </TableSortLabel>
                      </TableCell>
                    );
                  })}
                </TableRow>
              </TableHead>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow
                    key={invoice.id}
                    hover
                    onClick={() => onOpen(invoice)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {invoice.invoiceNumber ?? '–'}
                      {invoice.kind === 'CREDIT_NOTE' && (
                        <Chip
                          size="small"
                          variant="outlined"
                          label={t('salesInvoices.creditNoteTag')}
                          sx={{ ml: 1 }}
                        />
                      )}
                    </TableCell>
                    {!hideCustomer && (
                      <TableCell sx={{ wordBreak: 'break-word' }}>{invoice.customer.name}</TableCell>
                    )}
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatDate(invoice.invoiceDate, lang)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatDate(invoice.dueDate, lang)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {invoice.paymentReference ? formatPaymentReference(invoice.paymentReference) : ''}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}
                    >
                      {formatCurrency(
                        invoice.kind === 'CREDIT_NOTE' ? -invoice.totalAmount : invoice.totalAmount,
                        lang,
                      )}
                    </TableCell>
                    <TableCell>
                      <SalesInvoiceStatusChip status={invoice.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>

      <TablePagination
        component="div"
        count={total}
        page={page}
        onPageChange={(_, newPage) => onPageChange(newPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(e) => onRowsPerPageChange(parseInt(e.target.value, 10))}
        rowsPerPageOptions={[25, 50, 100]}
        labelRowsPerPage={t('salesInvoices.rowsPerPage')}
        labelDisplayedRows={({ from, to, count }) =>
          t('salesInvoices.displayedRows', { from, to, count })
        }
        sx={{ borderTop: 1, borderColor: 'divider', flexShrink: 0 }}
      />
    </Box>
  );
}
