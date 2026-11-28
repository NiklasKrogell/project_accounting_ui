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
import { customersApi } from '../api/customers';
import { salesInvoicesApi } from '../api/salesInvoices';
import { roleAtLeast } from '../lib/roles';
import {
  CUSTOMERS_PATH,
  NEW_SALES_INVOICE_PATH,
  SALES_INVOICES_PATH,
} from '../components/Header/navConfig';
import { CustomerDialog } from '../components/Customers/CustomerDialog';
import {
  SalesInvoiceTable,
  type SalesInvoiceSort,
} from '../components/SalesInvoices/SalesInvoiceTable';
import type { Customer } from '../types/customer';
import type { SalesInvoice } from '../types/salesInvoice';

// The newest invoices first until a column is picked.
const DEFAULT_SORT: SalesInvoiceSort = { field: 'invoiceDate', order: 'desc' };

const EMPTY = '–';

// One customer (/sales/customers/:id): its details, with edit and delete for
// LEDGER+, a new invoice to it, and its sales invoices below, paged and sorted
// by the server like the Myyntilaskut list. A customer with invoices can't be
// deleted (the backend answers 409), so the button is off when it has any.
export default function CustomerDetail() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canManage = roleAtLeast(activeMembership?.role, 'LEDGER');

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [invoices, setInvoices] = useState<SalesInvoice[] | null>(null);
  const [invoiceTotal, setInvoiceTotal] = useState(0);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [sort, setSort] = useState<SalesInvoiceSort>(DEFAULT_SORT);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  useEffect(() => {
    let stale = false;
    setCustomer(null);
    setNotFound(false);
    setError(null);
    customersApi
      .get(id)
      .then((found) => {
        if (!stale) setCustomer(found);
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
    salesInvoicesApi
      .list({
        customerId: id,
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

  async function handleDelete(target: Customer) {
    if (!window.confirm(t('customers.detail.confirmDelete', { name: target.name }))) return;
    setDeleting(true);
    setError(null);
    try {
      await customersApi.remove(target.id);
      navigate(CUSTOMERS_PATH);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? t('customers.errors.hasInvoices')
          : (err as Error).message,
      );
      setDeleting(false);
    }
  }

  const backLink = (
    <Link
      component={RouterLink}
      to={CUSTOMERS_PATH}
      underline="hover"
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: 2 }}
    >
      <ArrowBackIcon fontSize="small" />
      {t('customers.detail.back')}
    </Link>
  );

  if (notFound) {
    return (
      <Box>
        {backLink}
        <Alert severity="info">{t('customers.detail.notFound')}</Alert>
      </Box>
    );
  }

  if (!customer) {
    return (
      <Box>
        {backLink}
        {error ? <Alert severity="error">{error}</Alert> : <Typography>{t('common.loading')}</Typography>}
      </Box>
    );
  }

  const hasInvoices = (customer.invoiceCount ?? 0) > 0;
  const address = [
    customer.streetAddress,
    [customer.postalCode, customer.city].filter(Boolean).join(' '),
    customer.country,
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
          {customer.name}
        </Typography>
        {canManage && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              onClick={() => navigate(`${NEW_SALES_INVOICE_PATH}?customerId=${customer.id}`)}
            >
              {t('customers.detail.newInvoice')}
            </Button>
            <Button variant="contained" onClick={() => setEditing(true)} disabled={deleting}>
              {t('customers.detail.edit')}
            </Button>
            <Tooltip title={hasInvoices ? t('customers.detail.cannotDelete') : ''}>
              {/* A disabled button gets no hover, so the tooltip sits on a span. */}
              <span>
                <Button
                  color="error"
                  variant="outlined"
                  onClick={() => void handleDelete(customer)}
                  disabled={deleting || hasInvoices}
                >
                  {deleting ? t('customers.detail.deleting') : t('customers.detail.delete')}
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
          <DetailGroup title={t('customers.detail.details')}>
            <Detail label={t('customers.fields.businessId')} value={customer.businessId} />
            <Detail label={t('customers.fields.vatNumber')} value={customer.vatNumber} />
          </DetailGroup>
          <DetailGroup title={t('customers.detail.contact')}>
            <Detail label={t('customers.fields.email')} value={customer.email} />
            <Detail label={t('customers.fields.phone')} value={customer.phone} />
            <Detail
              label={t('customers.detail.address')}
              value={address.length ? address.join(', ') : null}
            />
          </DetailGroup>
          <DetailGroup title={t('customers.detail.invoicing')}>
            <Detail
              label={t('customers.fields.paymentTermDays')}
              value={
                customer.paymentTermDays !== null
                  ? t('customers.detail.days', { count: customer.paymentTermDays })
                  : t('customers.detail.defaultTerm')
              }
            />
            <Detail label={t('customers.fields.eInvoiceAddress')} value={customer.eInvoiceAddress} />
            <Detail label={t('customers.fields.eInvoiceOperator')} value={customer.eInvoiceOperator} />
          </DetailGroup>
        </CardContent>
      </Card>

      <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
        {t('customers.detail.invoices')}
      </Typography>
      {invoiceError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {invoiceError}
        </Alert>
      )}
      <Card>
        <SalesInvoiceTable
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
          onOpen={(invoice) => navigate(`${SALES_INVOICES_PATH}/${invoice.id}`)}
          emptyText={t('customers.detail.noInvoices')}
          lang={lang}
          hideCustomer
        />
      </Card>

      <CustomerDialog
        target={editing ? { mode: 'edit', customer } : null}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false);
          // The update's answer has no invoice count; it hasn't changed.
          setCustomer({ ...saved, invoiceCount: customer.invoiceCount });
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
