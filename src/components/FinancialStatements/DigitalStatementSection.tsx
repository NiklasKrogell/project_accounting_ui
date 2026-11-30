import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import { filesApi } from '../../api/files';
import { downloadBlob } from '../../lib/download';
import { formatDate } from '../../lib/format';
import type { FinancialStatement } from '../../types/financialStatement';

interface DigitalStatementSectionProps {
  statement: FinancialStatement;
  canPrepare: boolean;
  busy: boolean;
  onConfirm: (confirmation: { confirmedOn: string; profitDecision: string }) => void;
  onGenerate: () => void;
  lang: string;
}

// The last day a statement can be filed free of charge: eight months from the
// end of the fiscal year (a month-end stays a month-end).
export function filingDeadline(endIso: string): string {
  const [year, month, day] = endIso.split('-').map(Number);
  const lastOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const target = new Date(Date.UTC(year, month - 1 + 8, 1));
  const targetYear = target.getUTCFullYear();
  const targetMonth = target.getUTCMonth() + 1;
  const targetLast = lastOfMonth(targetYear, targetMonth);
  const targetDay = day === lastOfMonth(year, month) ? targetLast : Math.min(day, targetLast);
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(targetDay).padStart(2, '0')}`;
}

// A final statement's confirmation by the general meeting, and its digital
// version (iXBRL) for the trade register, made once it is confirmed and
// downloaded to be filed in YTJ.
export function DigitalStatementSection({
  statement,
  canPrepare,
  busy,
  onConfirm,
  onGenerate,
  lang,
}: DigitalStatementSectionProps) {
  const { t } = useTranslation();
  const [confirmedOn, setConfirmedOn] = useState(statement.confirmedOn ?? '');
  const [profitDecision, setProfitDecision] = useState(statement.profitDecision ?? '');
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmedOn(statement.confirmedOn ?? '');
    setProfitDecision(statement.profitDecision ?? '');
  }, [statement.confirmedOn, statement.profitDecision]);

  const confirmed = statement.confirmedOn !== null && statement.profitDecision !== null;
  const changed =
    confirmedOn !== (statement.confirmedOn ?? '') ||
    profitDecision.trim() !== (statement.profitDecision ?? '');
  const complete = confirmedOn !== '' && profitDecision.trim() !== '';

  async function download() {
    if (!statement.ixbrlFile) return;
    setDownloadError(null);
    try {
      const blob = await filesApi.content(statement.ixbrlFile.id);
      downloadBlob(new Blob([blob], { type: 'application/xhtml+xml' }), statement.ixbrlFile.name);
    } catch (err) {
      setDownloadError((err as Error).message);
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 720 }}>
      <Typography variant="h6" component="h2">
        {t('financialStatements.digital.confirmationTitle')}
      </Typography>
      <Typography color="text.secondary">{t('financialStatements.digital.confirmationIntro')}</Typography>
      <TextField
        type="date"
        label={t('financialStatements.digital.confirmedOn')}
        value={confirmedOn}
        onChange={(e) => setConfirmedOn(e.target.value)}
        disabled={!canPrepare}
        slotProps={{ inputLabel: { shrink: true } }}
        sx={{ maxWidth: 240 }}
      />
      <TextField
        label={t('financialStatements.digital.profitDecision')}
        value={profitDecision}
        onChange={(e) => setProfitDecision(e.target.value)}
        disabled={!canPrepare}
        multiline
        minRows={2}
        slotProps={{ htmlInput: { maxLength: 5000 } }}
      />
      {canPrepare && (
        <Box>
          <Button
            variant="outlined"
            disabled={!changed || !complete || busy}
            onClick={() => onConfirm({ confirmedOn, profitDecision: profitDecision.trim() })}
          >
            {t('financialStatements.digital.saveConfirmation')}
          </Button>
        </Box>
      )}

      <Typography variant="h6" component="h2" sx={{ mt: 2 }}>
        {t('financialStatements.digital.title')}
      </Typography>
      <Typography color="text.secondary">{t('financialStatements.digital.intro')}</Typography>
      <Typography>
        {t('financialStatements.digital.deadline', {
          date: formatDate(filingDeadline(statement.fiscalYear.endDate), lang),
        })}
      </Typography>
      {!statement.digitalStatementAvailable ? (
        <Alert severity="info">{t('financialStatements.digital.notAvailable')}</Alert>
      ) : (
        <>
          {!confirmed && (
            <Typography color="warning.main">{t('financialStatements.digital.confirmFirst')}</Typography>
          )}
          <Box sx={{ display: 'flex', gap: 1 }}>
            {canPrepare && (
              <Button variant="contained" disabled={!confirmed || busy} onClick={onGenerate}>
                {statement.ixbrlFile
                  ? t('financialStatements.digital.regenerate')
                  : t('financialStatements.digital.generate')}
              </Button>
            )}
            {statement.ixbrlFile && (
              <Button variant="outlined" onClick={() => void download()}>
                {t('financialStatements.digital.download')}
              </Button>
            )}
          </Box>
          {downloadError && <Alert severity="error">{downloadError}</Alert>}
        </>
      )}
    </Box>
  );
}
