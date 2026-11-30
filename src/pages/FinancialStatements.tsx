import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import { financialStatementsApi } from '../api/financialStatements';
import { FINANCIAL_STATEMENTS_PATH } from '../components/Header/navConfig';
import { formatDateRange } from '../lib/format';
import { roleAtLeast } from '../lib/roles';
import type { StatementListItem } from '../types/financialStatement';

// Tilinpäätökset: every fiscal year with the state of its statement. A
// statement is started here (ACCOUNTANT+, mirroring the backend) and opened
// on a page of its own; everyone in the company can read one.
export default function FinancialStatements() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { activeMembership } = useAuth();
  const companyId = activeMembership?.companyId;
  const canPrepare = roleAtLeast(activeMembership?.role, 'ACCOUNTANT');

  const [items, setItems] = useState<StatementListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    setItems(null);
    setError(null);
    financialStatementsApi
      .list()
      .then((list) => {
        if (!stale) setItems(list);
      })
      .catch((err) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [companyId]);

  async function start(fiscalYearId: string) {
    setStartingId(fiscalYearId);
    setError(null);
    try {
      const created = await financialStatementsApi.create(fiscalYearId);
      navigate(`${FINANCIAL_STATEMENTS_PATH}/${created.id}`);
    } catch (err) {
      setError((err as Error).message);
      setStartingId(null);
    }
  }

  const lang = i18n.language;

  return (
    <Box>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {t('financialStatements.title')}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {t('financialStatements.intro')}
      </Typography>
      {!canPrepare && (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t('financialStatements.readOnlyNote')}
        </Typography>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {items === null ? (
        !error && <Typography>{t('common.loading')}</Typography>
      ) : items.length === 0 ? (
        <Typography color="text.secondary">{t('financialStatements.empty')}</Typography>
      ) : (
        <TableContainer component={Card}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t('financialStatements.columns.fiscalYear')}</TableCell>
                <TableCell>{t('financialStatements.columns.fiscalYearStatus')}</TableCell>
                <TableCell>{t('financialStatements.columns.statement')}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map(({ fiscalYear, statement }) => (
                <TableRow key={fiscalYear.id}>
                  <TableCell>{formatDateRange(fiscalYear.startDate, fiscalYear.endDate, lang)}</TableCell>
                  <TableCell>{t(`financialStatements.fiscalYearStatus.${fiscalYear.status}`)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={t(`financialStatements.status.${statement?.status ?? 'NONE'}`)}
                      color={statement?.status === 'FINAL' ? 'success' : 'default'}
                      variant={statement ? 'filled' : 'outlined'}
                    />
                  </TableCell>
                  <TableCell align="right">
                    {statement ? (
                      <Button
                        size="small"
                        component={RouterLink}
                        to={`${FINANCIAL_STATEMENTS_PATH}/${statement.id}`}
                      >
                        {t('financialStatements.open')}
                      </Button>
                    ) : (
                      canPrepare && (
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={startingId !== null}
                          onClick={() => void start(fiscalYear.id)}
                        >
                          {t('financialStatements.start')}
                        </Button>
                      )
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
