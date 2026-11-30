import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, Typography } from '@mui/material';
import { filesApi } from '../../api/files';
import { downloadBlob } from '../../lib/download';
import { formatTimestampDate } from '../../lib/format';
import type { FinancialStatement, StatementFile } from '../../types/financialStatement';
import { PdfViewer } from '../Pdf/PdfViewer';
import { DigitalStatementSection } from './DigitalStatementSection';

interface FinishTabProps {
  statement: FinancialStatement;
  canPrepare: boolean;
  // Unsaved changes: the statement is finalized as saved, so they come first.
  dirty: boolean;
  busy: boolean;
  onFinalize: () => void;
  onUnfinalize: () => void;
  onConfirm: (confirmation: { confirmedOn: string; profitDecision: string }) => void;
  onGenerateIxbrl: () => void;
  lang: string;
}

// A generated file of the statement: fetched through the file API (with the
// session cookie) and shown in the PDF viewer.
function StatementPdf({ file }: { file: StatementFile }) {
  const { t } = useTranslation();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    let stale = false;
    setBlob(null);
    setError(null);
    filesApi
      .content(file.id)
      .then((content) => {
        if (!stale) setBlob(new Blob([content], { type: 'application/pdf' }));
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [file.id]);

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
        <Button variant="outlined" disabled={!blob} onClick={() => blob && downloadBlob(blob, file.name)}>
          {t('financialStatements.finish.download')}
        </Button>
        {!shown && (
          <Button onClick={() => setShown(true)}>{t('financialStatements.finish.showPdf')}</Button>
        )}
      </Box>
      {shown && (
        <Box sx={{ height: '75vh', border: 1, borderColor: 'divider' }}>
          <PdfViewer
            file={blob}
            fileName={file.name}
            closeLabel={t('financialStatements.finish.hidePdf')}
            onClose={() => setShown(false)}
            message={
              error && (
                <Alert severity="error" sx={{ m: 2 }}>
                  {error}
                </Alert>
              )
            }
          />
        </Box>
      )}
    </Box>
  );
}

// Viimeistely: finalizing a draft into a frozen statement with its PDF, and
// for a final one its PDF and the way back to a draft.
export function FinishTab({
  statement,
  canPrepare,
  dirty,
  busy,
  onFinalize,
  onUnfinalize,
  onConfirm,
  onGenerateIxbrl,
  lang,
}: FinishTabProps) {
  const { t } = useTranslation();

  if (statement.status === 'DRAFT') {
    const blocked = statement.problems.length > 0;
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 720 }}>
        <Typography>{t('financialStatements.finish.draftIntro')}</Typography>
        {blocked && <Typography color="warning.main">{t('financialStatements.finish.fixFirst')}</Typography>}
        {!blocked && dirty && (
          <Typography color="warning.main">{t('financialStatements.finish.saveFirst')}</Typography>
        )}
        {canPrepare && (
          <Box>
            <Button
              variant="contained"
              disabled={blocked || dirty || busy}
              onClick={() => {
                if (window.confirm(t('financialStatements.finish.finalizeConfirm'))) onFinalize();
              }}
            >
              {busy ? t('financialStatements.finish.finalizing') : t('financialStatements.finish.finalize')}
            </Button>
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {statement.finalizedAt && (
        <Typography color="text.secondary">
          {t('financialStatements.finish.finalizedAt', {
            date: formatTimestampDate(statement.finalizedAt, lang),
          })}
        </Typography>
      )}
      <Typography variant="h6" component="h2">
        {t('financialStatements.finish.pdfTitle')}
      </Typography>
      {statement.pdfFile && <StatementPdf file={statement.pdfFile} />}
      <DigitalStatementSection
        statement={statement}
        canPrepare={canPrepare}
        busy={busy}
        onConfirm={onConfirm}
        onGenerate={onGenerateIxbrl}
        lang={lang}
      />
      {canPrepare && (
        <Box>
          <Button
            color="warning"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('financialStatements.finish.unfinalizeConfirm'))) onUnfinalize();
            }}
          >
            {t('financialStatements.finish.unfinalize')}
          </Button>
        </Box>
      )}
    </Box>
  );
}
