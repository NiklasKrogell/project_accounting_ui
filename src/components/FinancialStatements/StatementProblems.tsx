import { useTranslation } from 'react-i18next';
import { Alert, AlertTitle, Box } from '@mui/material';
import { formatCurrency } from '../../lib/format';
import type {
  NoteDefinition,
  StatementProblem,
  StatementWarning,
} from '../../types/financialStatement';

interface StatementProblemsProps {
  problems: StatementProblem[];
  warnings: StatementWarning[];
  noteDefinitions: NoteDefinition[];
  lang: string;
}

// What the server says stands between a draft and finalizing it, and what it
// only warns about. Shown above the tabs so it stays in sight while fixing.
export function StatementProblems({ problems, warnings, noteDefinitions, lang }: StatementProblemsProps) {
  const { t } = useTranslation();

  const message = (problem: StatementProblem): string => {
    const key = `financialStatements.problems.${problem.code}`;
    switch (problem.code) {
      case 'UNCLASSIFIED_ACCOUNTS':
        return t(key, { accounts: problem.accounts.join(', ') });
      case 'UNALLOCATED':
        return t(key, { items: problem.items.map((item) => t(`accountMainClass.${item}`)).join(', ') });
      case 'BALANCE_SHEET_DIFFERENCE':
        return t(key, { amount: formatCurrency(problem.cents / 100, lang) });
      case 'MISSING_NOTES':
        return t(key, {
          notes: problem.notes
            .map((note) => noteDefinitions.find((d) => d.key === note)?.title ?? note)
            .join(', '),
        });
      default:
        return t(key);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
      {problems.length === 0 ? (
        <Alert severity="success">{t('financialStatements.problems.none')}</Alert>
      ) : (
        <Alert severity="warning">
          <AlertTitle>{t('financialStatements.problems.title')}</AlertTitle>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {problems.map((problem) => (
              <li key={problem.code}>{message(problem)}</li>
            ))}
          </Box>
        </Alert>
      )}
      {warnings.map((warning) => (
        <Alert key={warning.code} severity="info">
          {t(`financialStatements.warnings.${warning.code}`, {
            suggested: t(`financialStatements.basics.sizeClasses.${warning.suggested}`).toLowerCase(),
          })}
        </Alert>
      ))}
    </Box>
  );
}
