import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { customersApi } from '../api/customers';
import { roleAtLeast } from '../lib/roles';
import { useDebounced } from '../lib/useDebounced';
import { CUSTOMERS_PATH } from '../components/Header/navConfig';
import { CustomerDialog } from '../components/Customers/CustomerDialog';
import type { Customer } from '../types/customer';

// How long typing in the search may pause before the list is loaded again.
const SEARCH_DELAY_MS = 300;

const COLUMNS = ['name', 'businessId', 'vatNumber', 'city', 'email'] as const;

// Customers (asiakkaat): the company's customers by name, a page at a time,
// with one search over the name, business ID, VAT number, email, phone and
// city (all done by the server). A row opens the customer's own page.
// Everyone with access can view; adding requires LEDGER+ (mirrors the
// backend).
export default function Customers() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canManage = roleAtLeast(activeMembership?.role, 'LEDGER');

  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const search = useDebounced(searchText.trim(), SEARCH_DELAY_MS);
  // The page belongs to the search it was picked for: a new search starts
  // from page one without loading the old page for it first.
  const [paging, setPaging] = useState({ search: '', page: 0 });
  const page = paging.search === search ? paging.page : 0;
  const setPage = (value: number) => setPaging({ search, page: value });

  // Everything here belongs to the active company.
  useEffect(() => {
    setCustomers(null);
    setPaging((p) => ({ ...p, page: 0 }));
    setError(null);
  }, [companyId]);

  useEffect(() => {
    // Guards against a slow response for an earlier search (or the previous
    // company) landing after the user has moved on.
    let stale = false;
    customersApi
      .list({ search: search || undefined, take: rowsPerPage, skip: page * rowsPerPage })
      .then(({ data, meta }) => {
        if (stale) return;
        // Past the last page, as when rows per page grew: go to the last one.
        if (data.length === 0 && meta.total > 0 && page > 0) {
          setPaging({ search, page: Math.ceil(meta.total / rowsPerPage) - 1 });
          return;
        }
        setError(null);
        setCustomers(data);
        setTotal(meta.total);
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
    // location.key changes on every navigation, so coming back here from a
    // customer's page reloads the list.
  }, [location.key, companyId, search, page, rowsPerPage]);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
        <Typography variant="h4" component="h1">
          {t('customers.title')}
        </Typography>
        {canManage && (
          <Button variant="contained" onClick={() => setCreating(true)}>
            {t('customers.newButton')}
          </Button>
        )}
      </Box>

      {!canManage && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t('customers.readOnlyNote')}
        </Typography>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TextField
        type="search"
        label={t('customers.search')}
        helperText={t('customers.searchHint')}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        size="small"
        fullWidth
        sx={{ mb: 2 }}
        slotProps={{ htmlInput: { maxLength: 100 } }}
      />

      <Card>
        {customers === null ? (
          <CardContent>
            <Typography>{t('common.loading')}</Typography>
          </CardContent>
        ) : customers.length === 0 ? (
          <CardContent>
            <Typography color="text.secondary">
              {t(search ? 'customers.noMatches' : 'customers.empty')}
            </Typography>
          </CardContent>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {COLUMNS.map((column) => (
                    <TableCell key={column} sx={{ whiteSpace: 'nowrap' }}>
                      {t(`customers.columns.${column}`)}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {customers.map((customer) => (
                  <TableRow
                    key={customer.id}
                    hover
                    onClick={() => navigate(`${CUSTOMERS_PATH}/${customer.id}`)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell sx={{ wordBreak: 'break-word' }}>{customer.name}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{customer.businessId ?? ''}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{customer.vatNumber ?? ''}</TableCell>
                    <TableCell sx={{ wordBreak: 'break-word' }}>{customer.city ?? ''}</TableCell>
                    <TableCell sx={{ wordBreak: 'break-word' }}>{customer.email ?? ''}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[25, 50, 100]}
          labelRowsPerPage={t('customers.rowsPerPage')}
          labelDisplayedRows={({ from, to, count }) => t('customers.displayedRows', { from, to, count })}
          sx={{ borderTop: 1, borderColor: 'divider' }}
        />
      </Card>

      <CustomerDialog
        target={creating ? { mode: 'create' } : null}
        onClose={() => setCreating(false)}
        onSaved={(customer) => {
          setCreating(false);
          navigate(`${CUSTOMERS_PATH}/${customer.id}`);
        }}
      />
    </Box>
  );
}
