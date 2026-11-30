import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Button, Card, CardContent, Chip, Tab, Tabs, Typography } from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { useAuth } from '../auth/AuthContext';
import { financialStatementsApi } from '../api/financialStatements';
import { FINANCIAL_STATEMENTS_PATH } from '../components/Header/navConfig';
import { BasicsTab } from '../components/FinancialStatements/BasicsTab';
import { FinishTab } from '../components/FinancialStatements/FinishTab';
import { NotesTab } from '../components/FinancialStatements/NotesTab';
import { SignaturesTab } from '../components/FinancialStatements/SignaturesTab';
import { StatementDocumentView } from '../components/FinancialStatements/StatementDocumentView';
import { StatementProblems } from '../components/FinancialStatements/StatementProblems';
import {
  formOf,
  settingsOf,
  type StatementForm,
} from '../components/FinancialStatements/statementForm';
import { formatDateRange } from '../lib/format';
import { roleAtLeast } from '../lib/roles';
import type { FinancialStatement, StatementDocument } from '../types/financialStatement';

const TABS = ['basics', 'statements', 'notes', 'signatures', 'finish'] as const;
type TabKey = (typeof TABS)[number];

// One fiscal year's financial statements (tilinpäätös). A draft is edited on
// the tabs and saved whole with Tallenna (PUT); the server answers with what
// still stands between it and finalizing. The Laskelmat tab shows the
// statement as it would be printed, built by the server from the books. Only
// ACCOUNTANT+ edits (mirroring the backend), and a final statement is
// read-only for everyone.
export default function FinancialStatementPage() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canPrepare = roleAtLeast(activeMembership?.role, 'ACCOUNTANT');

  const [statement, setStatement] = useState<FinancialStatement | null>(null);
  const [form, setForm] = useState<StatementForm | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [tab, setTab] = useState<TabKey>('basics');
  const [document, setDocument] = useState<StatementDocument | null>(null);
  // Bumped by every save, so the Laskelmat tab reads the statement again.
  const [revision, setRevision] = useState(0);
  // Finalizing or returning to a draft is under way.
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stale = false;
    setStatement(null);
    setForm(null);
    setLoadError(null);
    financialStatementsApi
      .get(id)
      .then((loaded) => {
        if (stale) return;
        setStatement(loaded);
        setForm(formOf(loaded));
      })
      .catch((err) => {
        if (!stale) setLoadError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [id, companyId]);

  useEffect(() => {
    if (tab !== 'statements') return;
    let stale = false;
    setDocument(null);
    financialStatementsApi
      .document(id)
      .then((loaded) => {
        if (!stale) setDocument(loaded);
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [id, tab, revision]);

  const lang = i18n.language;

  if (loadError) return <Alert severity="error">{loadError}</Alert>;
  if (!statement || !form) return <Typography>{t('common.loading')}</Typography>;

  const definitions = statement.noteDefinitions;
  const isDraft = statement.status === 'DRAFT';
  const editable = canPrepare && isDraft;
  const settings = settingsOf(form, definitions);
  const stored = settingsOf(formOf(statement), definitions);
  const dirty = JSON.stringify(settings) !== JSON.stringify(stored);
  const period = formatDateRange(statement.fiscalYear.startDate, statement.fiscalYear.endDate, lang);

  const change = (patch: Partial<StatementForm>) => {
    setForm((current) => current && { ...current, ...patch });
    setSaveState('idle');
  };

  async function save() {
    if (!settings) return;
    setSaveState('saving');
    setError(null);
    try {
      const saved = await financialStatementsApi.update(id, settings);
      setStatement(saved);
      setForm(formOf(saved));
      setSaveState('saved');
      setRevision((r) => r + 1);
    } catch (err) {
      setError((err as Error).message);
      setSaveState('idle');
    }
  }

  // Finalizing and returning to a draft answer with the statement as it now
  // is; the form follows it.
  async function changeStatus(action: () => Promise<FinancialStatement>) {
    setBusy(true);
    setError(null);
    try {
      const changed = await action();
      setStatement(changed);
      setForm(formOf(changed));
      setSaveState('idle');
      setRevision((r) => r + 1);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(t('financialStatements.page.deleteConfirm'))) return;
    setError(null);
    try {
      await financialStatementsApi.remove(id);
      navigate(FINANCIAL_STATEMENTS_PATH);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Box>
      <Button
        component={RouterLink}
        to={FINANCIAL_STATEMENTS_PATH}
        startIcon={<ArrowBackIcon />}
        size="small"
        sx={{ mb: 1 }}
      >
        {t('financialStatements.page.back')}
      </Button>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <Typography variant="h4" component="h1">
          {t('financialStatements.page.title', { period })}
        </Typography>
        <Chip
          label={t(`financialStatements.status.${statement.status}`)}
          color={isDraft ? 'default' : 'success'}
        />
        <Box sx={{ flex: 1 }} />
        {editable && (
          <>
            {saveState === 'saved' && !dirty && (
              <Typography role="status" color="success.main">
                {t('financialStatements.page.saved')}
              </Typography>
            )}
            {dirty && saveState !== 'saving' && (
              <Typography color="text.secondary">{t('financialStatements.page.unsaved')}</Typography>
            )}
            <Button color="error" onClick={() => void remove()}>
              {t('financialStatements.page.delete')}
            </Button>
            <Button
              variant="contained"
              onClick={() => void save()}
              disabled={!dirty || settings === null || saveState === 'saving'}
            >
              {saveState === 'saving' ? t('financialStatements.page.saving') : t('financialStatements.page.save')}
            </Button>
          </>
        )}
      </Box>

      {!isDraft && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t('financialStatements.page.finalReadOnly')}
        </Alert>
      )}
      {isDraft && !canPrepare && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t('financialStatements.page.readOnly')}
        </Typography>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {isDraft && (
        <StatementProblems
          problems={statement.problems}
          warnings={statement.warnings}
          noteDefinitions={definitions}
          lang={lang}
        />
      )}

      <Tabs value={tab} onChange={(_, value: TabKey) => setTab(value)} sx={{ mb: 2 }}>
        {TABS.map((key) => (
          <Tab key={key} value={key} label={t(`financialStatements.page.tabs.${key}`)} />
        ))}
      </Tabs>

      {tab === 'statements' ? (
        <>
          {isDraft && (
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              {t('financialStatements.document.draftNote')}
            </Typography>
          )}
          {document ? (
            <StatementDocumentView document={document} lang={lang} />
          ) : (
            <Typography>{t('common.loading')}</Typography>
          )}
        </>
      ) : (
        <Card>
          <CardContent>
            {tab === 'basics' && (
              <BasicsTab
                form={form}
                onChange={change}
                disabled={!editable}
                comparisonFiscalYear={statement.comparisonFiscalYear}
                lang={lang}
              />
            )}
            {tab === 'notes' && (
              <NotesTab
                definitions={definitions}
                notes={form.notes}
                onChange={(notes) => change({ notes })}
                disabled={!editable}
              />
            )}
            {tab === 'signatures' && <SignaturesTab form={form} onChange={change} disabled={!editable} />}
            {tab === 'finish' && (
              <FinishTab
                statement={statement}
                canPrepare={canPrepare}
                dirty={dirty}
                busy={busy}
                onFinalize={() => void changeStatus(() => financialStatementsApi.finalize(id))}
                onUnfinalize={() => void changeStatus(() => financialStatementsApi.unfinalize(id))}
                onConfirm={(confirmation) =>
                  void changeStatus(() => financialStatementsApi.confirm(id, confirmation))
                }
                onGenerateIxbrl={() => void changeStatus(() => financialStatementsApi.generateIxbrl(id))}
                lang={lang}
              />
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
