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
import { suppliersApi } from '../api/suppliers';
import { roleAtLeast } from '../lib/roles';
import { useDebounced } from '../lib/useDebounced';
import { SUPPLIERS_PATH } from '../components/Header/navConfig';
import { SupplierDialog } from '../components/Suppliers/SupplierDialog';
import type { Supplier } from '../types/supplier';

// How long typing in the search may pause before the list is loaded again.
const SEARCH_DELAY_MS = 300;

const COLUMNS = ['name', 'businessId', 'vatNumber', 'city', 'email'] as const;

// Suppliers (toimittajat): the company's suppliers by name, a page at a time,
// with one search over the name, business ID, VAT number, email, phone and
// city (all done by the server). A row opens the supplier's own page.
// Everyone with access can view; adding requires LEDGER+ (mirrors the
// backend).
export default function Suppliers() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canManage = roleAtLeast(activeMembership?.role, 'LEDGER');

  const [suppliers, setSuppliers] = useState<Supplier[] | null>(null);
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
    setSuppliers(null);
    setPaging((p) => ({ ...p, page: 0 }));
    setError(null);
  }, [companyId]);

  useEffect(() => {
    // Guards against a slow response for an earlier search (or the previous
    // company) landing after the user has moved on.
    let stale = false;
    suppliersApi
      .list({ search: search || undefined, take: rowsPerPage, skip: page * rowsPerPage })
      .then(({ data, meta }) => {
        if (stale) return;
        // Past the last page, as when rows per page grew: go to the last one.
        if (data.length === 0 && meta.total > 0 && page > 0) {
          setPaging({ search, page: Math.ceil(meta.total / rowsPerPage) - 1 });
          return;
        }
        setError(null);
        setSuppliers(data);
        setTotal(meta.total);
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
    // location.key changes on every navigation, so coming back here from a
    // supplier's page reloads the list.
  }, [location.key, companyId, search, page, rowsPerPage]);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
        <Typography variant="h4" component="h1">
          {t('suppliers.title')}
        </Typography>
        {canManage && (
          <Button variant="contained" onClick={() => setCreating(true)}>
            {t('suppliers.newButton')}
          </Button>
        )}
      </Box>

      {!canManage && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t('suppliers.readOnlyNote')}
        </Typography>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TextField
        type="search"
        label={t('suppliers.search')}
        helperText={t('suppliers.searchHint')}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        size="small"
        fullWidth
        sx={{ mb: 2 }}
        slotProps={{ htmlInput: { maxLength: 100 } }}
      />

      <Card>
        {suppliers === null ? (
          <CardContent>
            <Typography>{t('common.loading')}</Typography>
          </CardContent>
        ) : suppliers.length === 0 ? (
          <CardContent>
            <Typography color="text.secondary">
              {t(search ? 'suppliers.noMatches' : 'suppliers.empty')}
            </Typography>
          </CardContent>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {COLUMNS.map((column) => (
                    <TableCell key={column} sx={{ whiteSpace: 'nowrap' }}>
                      {t(`suppliers.columns.${column}`)}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {suppliers.map((supplier) => (
                  <TableRow
                    key={supplier.id}
                    hover
                    onClick={() => navigate(`${SUPPLIERS_PATH}/${supplier.id}`)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell sx={{ wordBreak: 'break-word' }}>{supplier.name}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{supplier.businessId ?? ''}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>{supplier.vatNumber ?? ''}</TableCell>
                    <TableCell sx={{ wordBreak: 'break-word' }}>{supplier.city ?? ''}</TableCell>
                    <TableCell sx={{ wordBreak: 'break-word' }}>{supplier.email ?? ''}</TableCell>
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
          labelRowsPerPage={t('suppliers.rowsPerPage')}
          labelDisplayedRows={({ from, to, count }) => t('suppliers.displayedRows', { from, to, count })}
          sx={{ borderTop: 1, borderColor: 'divider' }}
        />
      </Card>

      <SupplierDialog
        target={creating ? { mode: 'create' } : null}
        onClose={() => setCreating(false)}
        onSaved={(supplier) => {
          setCreating(false);
          navigate(`${SUPPLIERS_PATH}/${supplier.id}`);
        }}
      />
    </Box>
  );
}
