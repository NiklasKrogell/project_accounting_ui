import { useTranslation } from 'react-i18next';
import { Box, Typography } from '@mui/material';
import { formatCurrency } from '../../lib/format';
import type { InvoiceTotalsCents } from '../../lib/salesInvoice';
import { formatVatRate } from '../../lib/vat';

// The totals of the rows: net, the VAT by rate, the VAT and the gross total.
export function InvoiceTotals({
  totals,
  lang,
}: {
  totals: InvoiceTotalsCents;
  lang: string;
}) {
  const { t } = useTranslation();
  const line = (label: string, cents: number, strong = false) => (
    <Box key={label} sx={{ display: 'contents' }}>
      <Typography variant="body2" sx={{ fontWeight: strong ? 600 : undefined }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: strong ? 600 : undefined }}
      >
        {formatCurrency(cents / 100, lang)}
      </Typography>
    </Box>
  );
  return (
    <Box
      aria-label={t('salesInvoices.page.totals.gross')}
      sx={{
        display: 'grid',
        gridTemplateColumns: 'auto auto',
        columnGap: 4,
        rowGap: 0.5,
        justifyContent: 'end',
        mt: 2,
      }}
    >
      {line(t('salesInvoices.page.totals.net'), totals.net)}
      {totals.byRate
        .filter((r) => r.vatRate !== 0)
        .map((r) => line(t('salesInvoices.page.totals.vatAt', { rate: formatVatRate(r.vatRate) }), r.vat))}
      {line(t('salesInvoices.page.totals.vat'), totals.vat)}
      {line(t('salesInvoices.page.totals.gross'), totals.gross, true)}
    </Box>
  );
}
