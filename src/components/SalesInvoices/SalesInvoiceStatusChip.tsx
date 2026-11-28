import { useTranslation } from 'react-i18next';
import { Chip, type ChipProps } from '@mui/material';
import type { SalesInvoiceStatus } from '../../types/salesInvoice';

const STATUS_CHIP: Record<SalesInvoiceStatus, Pick<ChipProps, 'color' | 'variant'>> = {
  DRAFT: { color: 'default', variant: 'outlined' },
  SENT: { color: 'primary', variant: 'filled' },
  PAID: { color: 'success', variant: 'filled' },
  CREDITED: { color: 'warning', variant: 'outlined' },
};

export function SalesInvoiceStatusChip({ status }: { status: SalesInvoiceStatus }) {
  const { t } = useTranslation();
  return <Chip size="small" {...STATUS_CHIP[status]} label={t(`salesInvoices.status.${status}`)} />;
}
