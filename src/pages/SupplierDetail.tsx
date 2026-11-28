import { useEffect, useState, type ReactNode } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Link,
  Tooltip,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { suppliersApi } from '../api/suppliers';
import { purchaseInvoicesApi } from '../api/purchaseInvoices';
import { roleAtLeast } from '../lib/roles';
import { formatIban } from '../lib/iban';
import { formatVatRate } from '../lib/vat';
import { SUPPLIERS_PATH } from '../components/Header/navConfig';
import { SupplierDialog } from '../components/Suppliers/SupplierDialog';
import {
  PurchaseInvoiceTable,
  type PurchaseInvoiceSort,
} from '../components/PurchaseInvoices/PurchaseInvoiceTable';
import type { Supplier } from '../types/supplier';
import type { PurchaseInvoice } from '../types/purchaseInvoice';

// The newest invoices first until a column is picked.
const DEFAULT_SORT: PurchaseInvoiceSort = { field: 'invoiceDate', order: 'desc' };

const EMPTY = '–';

// One supplier (/purchases/suppliers/:id): its details, with edit and delete
// for LEDGER+, and its purchase invoices below, paged and sorted by the
// server like the Ostolaskut list. A supplier with invoices can't be deleted
// (the backend answers 409), so the button is off when it has any.
export default function SupplierDetail() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canManage = roleAtLeast(activeMembership?.role, 'LEDGER');

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [invoices, setInvoices] = useState<PurchaseInvoice[] | null>(null);
  const [invoiceTotal, setInvoiceTotal] = useState(0);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [sort, setSort] = useState<PurchaseInvoiceSort>(DEFAULT_SORT);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  useEffect(() => {
    let stale = false;
    setSupplier(null);
    setNotFound(false);
    setError(null);
    suppliersApi
      .get(id)
      .then((found) => {
        if (!stale) setSupplier(found);
      })
      .catch((err) => {
        if (stale) return;
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
        else setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [id, companyId]);

  useEffect(() => {
    let stale = false;
    purchaseInvoicesApi
      .list({
        supplierId: id,
        sort: sort.field,
        order: sort.order,
        take: rowsPerPage,
        skip: page * rowsPerPage,
      })
      .then(({ data, meta }) => {
        if (stale) return;
        setInvoiceError(null);
        setInvoices(data);
        setInvoiceTotal(meta.total);
      })
      .catch((err) => {
        if (!stale) setInvoiceError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [id, companyId, sort, page, rowsPerPage]);

  async function handleDelete(target: Supplier) {
    if (!window.confirm(t('suppliers.detail.confirmDelete', { name: target.name }))) return;
    setDeleting(true);
    setError(null);
    try {
      await suppliersApi.remove(target.id);
      navigate(SUPPLIERS_PATH);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('suppliers.errors.hasInvoices')
          : (err as Error).message,
      );
      setDeleting(false);
    }
  }

  const backLink = (
    <Link
      component={RouterLink}
      to={SUPPLIERS_PATH}
      underline="hover"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: 2 }}
    >
      <ArrowBackIcon fontSize="small" />
      {t('suppliers.detail.back')}
    </Link>
  );

  if (notFound) {
    return (
      <Box>
        {backLink}
        <Alert severity="info">{t('suppliers.detail.notFound')}</Alert>
      </Box>
    );
  }

  if (!supplier) {
    return (
      <Box>
        {backLink}
        {error ? <Alert severity="error">{error}</Alert> : <Typography>{t('common.loading')}</Typography>}
      </Box>
    );
  }

  const hasInvoices = (supplier.invoiceCount ?? 0) > 0;
  const address = [
    supplier.streetAddress,
    [supplier.postalCode, supplier.city].filter(Boolean).join(' '),
    supplier.country,
  ].filter(Boolean);

  return (
    <Box>
      {backLink}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 2,
          mb: 2,
        }}
      >
        <Typography variant="h4" component="h1" sx={{ wordBreak: 'break-word' }}>
          {supplier.name}
        </Typography>
        {canManage && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="contained" onClick={() => setEditing(true)} disabled={deleting}>
              {t('suppliers.detail.edit')}
            </Button>
            <Tooltip title={hasInvoices ? t('suppliers.detail.cannotDelete') : ''}>
              {/* A disabled button gets no hover, so the tooltip sits on a span. */}
              <span>
                <Button
                  color="error"
                  variant="outlined"
                  onClick={() => void handleDelete(supplier)}
                  disabled={deleting || hasInvoices}
                >
                  {deleting ? t('suppliers.detail.deleting') : t('suppliers.detail.delete')}
                </Button>
              </span>
            </Tooltip>
          </Box>
        )}
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card sx={{ mb: 3 }}>
        <CardContent
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            columnGap: 4,
            rowGap: 2,
          }}
        >
          <DetailGroup title={t('suppliers.detail.details')}>
            <Detail label={t('suppliers.fields.businessId')} value={supplier.businessId} />
            <Detail label={t('suppliers.fields.vatNumber')} value={supplier.vatNumber} />
          </DetailGroup>
          <DetailGroup title={t('suppliers.detail.contact')}>
            <Detail label={t('suppliers.fields.email')} value={supplier.email} />
            <Detail label={t('suppliers.fields.phone')} value={supplier.phone} />
            <Detail
              label={t('suppliers.detail.address')}
              value={address.length ? address.join(', ') : null}
            />
          </DetailGroup>
          <DetailGroup title={t('suppliers.detail.bank')}>
            <Detail
              label={t('suppliers.fields.iban')}
              value={supplier.iban ? formatIban(supplier.iban) : null}
            />
            <Detail label={t('suppliers.fields.bic')} value={supplier.bic} />
          </DetailGroup>
          <DetailGroup title={t('suppliers.detail.defaults')}>
            <Detail
              label={t('suppliers.fields.defaultAccount')}
              value={
                supplier.defaultAccount
                  ? `${supplier.defaultAccount.number} ${supplier.defaultAccount.name}`
                  : t('suppliers.detail.noDefault')
              }
            />
            <Detail
              label={t('suppliers.fields.defaultVatRate')}
              value={
                supplier.defaultVatRate !== null
                  ? formatVatRate(supplier.defaultVatRate)
                  : t('suppliers.detail.noDefault')
              }
            />
          </DetailGroup>
        </CardContent>
      </Card>

      <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
        {t('suppliers.detail.invoices')}
      </Typography>
      {invoiceError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {invoiceError}
        </Alert>
      )}
      <Card>
        <PurchaseInvoiceTable
          invoices={invoices}
          total={invoiceTotal}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={setPage}
          onRowsPerPageChange={(value) => {
            setRowsPerPage(value);
            setPage(0);
          }}
          sort={sort}
          onSortChange={(value) => {
            setSort(value);
            setPage(0);
          }}
          emptyText={t('suppliers.detail.noInvoices')}
          lang={lang}
          hideSupplier
        />
      </Card>

      <SupplierDialog
        target={editing ? { mode: 'edit', supplier } : null}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false);
          // The update's answer has no invoice count; it hasn't changed.
          setSupplier({ ...saved, invoiceCount: supplier.invoiceCount });
        }}
      />
    </Box>
  );
}

function DetailGroup({ title, children }: { title: string; children: ReactNode }) {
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

function Detail({ label, value }: { label: string; value: string | null }) {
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
