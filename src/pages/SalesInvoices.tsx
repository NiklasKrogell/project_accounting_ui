import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Typography } from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { salesInvoicesApi } from '../api/salesInvoices';
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  SalesInvoiceFilters,
  type SalesInvoiceFilterValues,
} from '../components/SalesInvoices/SalesInvoiceFilters';
import {
  SalesInvoiceTable,
  type SalesInvoiceSort,
} from '../components/SalesInvoices/SalesInvoiceTable';
import type { SalesInvoice } from '../types/salesInvoice';
import { useDebounced } from '../lib/useDebounced';
import { SALES_INVOICES_PATH } from '../components/Header/navConfig';

// The newest invoices first until a column is picked.
const DEFAULT_SORT: SalesInvoiceSort = { field: 'invoiceDate', order: 'desc' };

// How long typing in the search may pause before the list is loaded again.
const SEARCH_DELAY_MS = 300;

// Sales invoices (myyntilaskut) and credit notes: the filters in a pane on the
// left edge and the company's invoices beside it, filtered, sorted and paged
// by the server. A row opens the invoice's page. Layout gives the page the
// whole area under the tabs (WINDOW_FILLING_PATHS), so the two panes scroll
// on their own. Everyone with access can view.
export default function SalesInvoices() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const lang = i18n.language;

  const [invoices, setInvoices] = useState<SalesInvoice[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<SalesInvoiceFilterValues>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SalesInvoiceSort>(DEFAULT_SORT);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const search = useDebounced(filters.search, SEARCH_DELAY_MS);
  const { statuses, kind, invoiceDateFrom, invoiceDateTo, dueFrom, dueTo } = filters;

  // Everything here belongs to the active company.
  useEffect(() => {
    setInvoices(null);
    setPage(0);
    setError(null);
  }, [companyId]);

  useEffect(() => {
    // Guards against a slow response for an earlier filter (or the previous
    // company) landing after the user has moved on.
    let stale = false;
    salesInvoicesApi
      .list({
        statuses,
        kind: kind || undefined,
        invoiceDateFrom: invoiceDateFrom || undefined,
        invoiceDateTo: invoiceDateTo || undefined,
        dueFrom: dueFrom || undefined,
        dueTo: dueTo || undefined,
        search: search || undefined,
        sort: sort.field,
        order: sort.order,
        take: rowsPerPage,
        skip: page * rowsPerPage,
      })
      .then(({ data, meta }) => {
        if (stale) return;
        // Past the last page, as when rows per page grew: go to the last one.
        if (data.length === 0 && meta.total > 0 && page > 0) {
          setPage(Math.ceil(meta.total / rowsPerPage) - 1);
          return;
        }
        setError(null);
        setInvoices(data);
        setTotal(meta.total);
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
    // location.key changes on every navigation, so coming back here from an
    // invoice's page reloads the list.
  }, [
    location.key,
    companyId,
    statuses,
    kind,
    invoiceDateFrom,
    invoiceDateTo,
    dueFrom,
    dueTo,
    search,
    sort,
    page,
    rowsPerPage,
  ]);

  // Filter and sort changes start the list from page one.
  const handleFiltersChange = (values: SalesInvoiceFilterValues) => {
    setFilters(values);
    setPage(0);
  };

  const handleSortChange = (value: SalesInvoiceSort) => {
    setSort(value);
    setPage(0);
  };

  return (
    <Box sx={{ display: 'flex', flex: 1, minWidth: 0, minHeight: 0 }}>
      <Box
        component="aside"
        aria-label={t('salesInvoices.filters.title')}
        sx={{
          width: 280,
          flexShrink: 0,
          overflowY: 'auto',
          p: 2,
          borderRight: 1,
          borderColor: 'divider',
        }}
      >
        <SalesInvoiceFilters values={filters} onChange={handleFiltersChange} />
      </Box>

      <Box
        component="section"
        aria-label={t('salesInvoices.title')}
        sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}
      >
        <Box sx={{ p: 2, pb: 1 }}>
          <Typography variant="h4" component="h1">
            {t('salesInvoices.title')}
          </Typography>
          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </Box>

        <SalesInvoiceTable
          invoices={invoices}
          total={total}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={(value) => {
            setRowsPerPage(value);
            setPage(0);
          }}
          sort={sort}
          onSortChange={handleSortChange}
          onOpen={(invoice) => navigate(`${SALES_INVOICES_PATH}/${invoice.id}`)}
          emptyText={t(
            hasActiveFilters(filters) ? 'salesInvoices.noMatches' : 'salesInvoices.empty',
          )}
          lang={lang}
        />
      </Box>
    </Box>
  );
}
