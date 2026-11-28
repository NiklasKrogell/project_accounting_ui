import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Link, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { salesInvoicesApi } from '../api/salesInvoices';
import { roleAtLeast } from '../lib/roles';
import { SALES_INVOICES_PATH } from '../components/Header/navConfig';
import { SalesInvoiceForm } from '../components/SalesInvoices/SalesInvoiceForm';
import { SalesInvoiceView } from '../components/SalesInvoices/SalesInvoiceView';
import type { SalesInvoice } from '../types/salesInvoice';

// The id in the path that stands for a new invoice (NEW_SALES_INVOICE_PATH).
const NEW_ID = 'new';

// One sales invoice or credit note (/sales/invoices/:id), or a new invoice
// (/sales/invoices/new, ?customerId= to pick its customer). A draft is shown
// in the form, editable by LEDGER+; a sent one in the read-only view, with
// its paid mark and crediting. A new invoice's path becomes its own once it
// is first saved, without the form starting over.
export default function SalesInvoicePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id = NEW_ID } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canEdit = roleAtLeast(activeMembership?.role, 'LEDGER');

  const [invoice, setInvoice] = useState<SalesInvoice | null>(null);
  const [loading, setLoading] = useState(id !== NEW_ID);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Changes when the form must start over from what the server has: another
  // invoice, or the same one loaded again.
  const [formKey, setFormKey] = useState(0);
  // The invoice the page already holds, so the path changing to it (a new
  // invoice saved) loads nothing.
  const heldId = useRef<string | null>(null);
  const dirty = useRef(false);

  useEffect(() => {
    if (id === NEW_ID) {
      heldId.current = null;
      setInvoice(null);
      setLoading(false);
      setNotFound(false);
      setFormKey((k) => k + 1);
      return undefined;
    }
    if (heldId.current === id) return undefined;
    let stale = false;
    setLoading(true);
    setNotFound(false);
    setError(null);
    salesInvoicesApi
      .get(id)
      .then((found) => {
        if (stale) return;
        heldId.current = found.id;
        setInvoice(found);
        setFormKey((k) => k + 1);
      })
      .catch((err) => {
        if (stale) return;
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
        else setError((err as Error).message);
      })
      .finally(() => {
        if (!stale) setLoading(false);
      });
    return () => {
      stale = true;
    };
  }, [id, companyId]);

  // A saved or changed invoice replaces the one held, and a new one takes its
  // own path.
  const hold = useCallback(
    (saved: SalesInvoice) => {
      heldId.current = saved.id;
      setInvoice(saved);
      if (id !== saved.id) navigate(`${SALES_INVOICES_PATH}/${saved.id}`, { replace: true });
    },
    [id, navigate],
  );

  const onDirtyChange = useCallback((value: boolean) => {
    dirty.current = value;
  }, []);

  const backLink = (
    <Link
      component={RouterLink}
      to={SALES_INVOICES_PATH}
      underline="hover"
      onClick={(e) => {
        if (dirty.current && !window.confirm(t('salesInvoices.page.discardConfirm'))) e.preventDefault();
      }}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, mb: 2 }}
    >
      <ArrowBackIcon fontSize="small" />
      {t('salesInvoices.page.back')}
    </Link>
  );

  if (notFound) {
    return (
      <Box>
        {backLink}
        <Alert severity="info">{t('salesInvoices.page.notFound')}</Alert>
      </Box>
    );
  }
  if (loading || (id !== NEW_ID && !invoice)) {
    return (
      <Box>
        {backLink}
        {error ? <Alert severity="error">{error}</Alert> : <Typography>{t('common.loading')}</Typography>}
      </Box>
    );
  }

  const isDraft = !invoice || invoice.status === 'DRAFT';
  const isCreditNote = invoice?.kind === 'CREDIT_NOTE';
  const title = !invoice
    ? t('salesInvoices.page.newTitle')
    : isDraft
      ? t(isCreditNote ? 'salesInvoices.page.creditNoteDraftTitle' : 'salesInvoices.page.draftTitle')
      : t(isCreditNote ? 'salesInvoices.page.creditNoteTitle' : 'salesInvoices.page.invoiceTitle', {
          number: invoice.invoiceNumber,
        });

  return (
    <Box>
      {backLink}
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {title}
      </Typography>
      {invoice && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {invoice.customer.name}
          {isDraft && invoice.creditedInvoice && (
            <>
              {' · '}
              {t('salesInvoices.page.creditsInvoice')}{' '}
              <Link component={RouterLink} to={`${SALES_INVOICES_PATH}/${invoice.creditedInvoice.id}`}>
                {invoice.creditedInvoice.invoiceNumber}
              </Link>
            </>
          )}
        </Typography>
      )}

      {invoice && !isDraft ? (
        <SalesInvoiceView
          invoice={invoice}
          canEdit={canEdit}
          onChanged={hold}
          onCreditNote={(note) => navigate(`${SALES_INVOICES_PATH}/${note.id}`)}
        />
      ) : (
        <SalesInvoiceForm
          key={formKey}
          invoice={invoice}
          initialCustomerId={searchParams.get('customerId')}
          canEdit={canEdit}
          onDirtyChange={onDirtyChange}
          onSaved={hold}
          onSent={(sent) => {
            dirty.current = false;
            hold(sent);
          }}
          onDeleted={() => {
            dirty.current = false;
            navigate(SALES_INVOICES_PATH);
          }}
        />
      )}
    </Box>
  );
}
