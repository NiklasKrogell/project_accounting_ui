import { useTranslation } from 'react-i18next';
import {
  Box,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { formatDate, formatDateRange } from '../../lib/format';
import type { DocumentRow, StatementDocument } from '../../types/financialStatement';
import { StatementHeading, StatementLine, numeric } from '../Statement/StatementLine';

interface StatementDocumentViewProps {
  document: StatementDocument;
  lang: string;
}

// The statement as the PDF prints it: the server lays it out (rows, labels,
// what is left out), this only draws the rows, with the live reports' lines.
export function StatementDocumentView({ document, lang }: StatementDocumentViewProps) {
  const { t } = useTranslation();
  const hasComparison = document.comparisonPeriod !== null;

  // The income statement is for a period, the balance sheet at its last day.
  const header = (at: 'period' | 'closingDate') => {
    const heading = (period: { start: string; end: string }) =>
      at === 'period' ? formatDateRange(period.start, period.end, lang) : formatDate(period.end, lang);
    return (
      <TableHead>
        <TableRow>
          <TableCell />
          <TableCell align="right" sx={numeric}>
            {heading(document.period)}
          </TableCell>
          {document.comparisonPeriod && (
            <TableCell align="right" sx={numeric}>
              {heading(document.comparisonPeriod)}
            </TableCell>
          )}
        </TableRow>
      </TableHead>
    );
  };

  // `outerLevels`: how many levels are headline items (bold) rather than
  // breakdowns; `indentFrom`: the level that is not indented.
  const rowLine = (row: DocumentRow, index: number, outerLevels: number, indentFrom: number) => {
    if (row.kind === 'section') {
      return <StatementHeading key={`${row.key}-${index}`} label={row.label} hasComparison={hasComparison} />;
    }
    const variant =
      row.kind === 'item' ? (row.level < outerLevels ? 'item' : 'subItem') : 'emphasised';
    return (
      <StatementLine
        key={`${row.key}-${index}`}
        variant={variant}
        depth={Math.max(0, row.level - indentFrom)}
        label={row.label}
        amount={(row.cents ?? 0) / 100}
        comparisonAmount={row.comparisonCents === null ? null : row.comparisonCents / 100}
        hasComparison={hasComparison}
        lang={lang}
      />
    );
  };

  const statementTable = (
    title: string,
    rows: DocumentRow[],
    at: 'period' | 'closingDate',
    outerLevels: number,
    indentFrom: number,
  ) => (
    <Card sx={{ mb: 2 }}>
      <CardContent>
        <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
          {title}
        </Typography>
        <TableContainer>
          <Table size="small" aria-label={title}>
            {header(at)}
            <TableBody>{rows.map((row, index) => rowLine(row, index, outerLevels, indentFrom))}</TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  );

  return (
    <Box>
      {statementTable(t('financialStatements.document.incomeStatement'), document.incomeStatement, 'period', 1, 0)}
      {statementTable(t('financialStatements.document.balanceSheet'), document.balanceSheet, 'closingDate', 2, 1)}
      <Card>
        <CardContent>
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
            {t('financialStatements.document.notes')}
          </Typography>
          {document.notes.map((note) => (
            <Box key={note.key} sx={{ mb: 2 }}>
              <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
                {note.title}
              </Typography>
              {note.text?.split(/\n\s*\n/).map((paragraph, index) => (
                <Typography key={index} sx={{ whiteSpace: 'pre-line', mb: 1 }}>
                  {paragraph}
                </Typography>
              ))}
              {note.rows && (
                <Table size="small" aria-label={note.title}>
                  <TableBody>
                    {note.rows.map((row, index) =>
                      row.kind === 'section' ? (
                        <TableRow key={`${row.key}-${index}`}>
                          <TableCell colSpan={2} sx={{ fontWeight: 600 }}>
                            {row.label}
                          </TableCell>
                        </TableRow>
                      ) : (
                        <StatementLine
                          key={`${row.key}-${index}`}
                          variant={row.kind === 'total' ? 'item' : 'subItem'}
                          depth={row.level}
                          label={row.label}
                          amount={(row.cents ?? 0) / 100}
                          comparisonAmount={null}
                          hasComparison={false}
                          lang={lang}
                        />
                      ),
                    )}
                  </TableBody>
                </Table>
              )}
            </Box>
          ))}
        </CardContent>
      </Card>
    </Box>
  );
}
