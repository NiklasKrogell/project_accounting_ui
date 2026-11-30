import { useTranslation } from 'react-i18next';
import { Box, Checkbox, FormControlLabel, MenuItem, TextField, Typography } from '@mui/material';
import { formatDateRange } from '../../lib/format';
import { COMPANY_SIZE_CLASSES, type FiscalYearSummary } from '../../types/financialStatement';
import type { StatementForm } from './statementForm';

interface BasicsTabProps {
  form: StatementForm;
  onChange: (patch: Partial<StatementForm>) => void;
  disabled: boolean;
  comparisonFiscalYear: FiscalYearSummary | null;
  lang: string;
}

// The statement's presentation: size class, the reliefs a small company may
// use, the first-year mark and the audit.
export function BasicsTab({ form, onChange, disabled, comparisonFiscalYear, lang }: BasicsTabProps) {
  const { t } = useTranslation();

  const checkbox = (field: 'abridgedBalanceSheet' | 'grossResult' | 'firstFiscalYear' | 'audited') => (
    <FormControlLabel
      control={
        <Checkbox
          checked={form[field]}
          onChange={(e) => onChange({ [field]: e.target.checked })}
          disabled={disabled}
        />
      }
      label={t(`financialStatements.basics.${field}`)}
    />
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 560 }}>
      <TextField
        select
        label={t('financialStatements.basics.sizeClass')}
        value={form.sizeClass}
        onChange={(e) => onChange({ sizeClass: e.target.value as StatementForm['sizeClass'] })}
        helperText={t('financialStatements.basics.sizeClassHint')}
        disabled={disabled}
      >
        {COMPANY_SIZE_CLASSES.map((sizeClass) => (
          <MenuItem key={sizeClass} value={sizeClass}>
            {t(`financialStatements.basics.sizeClasses.${sizeClass}`)}
          </MenuItem>
        ))}
      </TextField>
      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        {checkbox('abridgedBalanceSheet')}
        {checkbox('grossResult')}
      </Box>
      <Box>
        <Typography color="text.secondary">
          {comparisonFiscalYear
            ? t('financialStatements.basics.comparison', {
                period: formatDateRange(comparisonFiscalYear.startDate, comparisonFiscalYear.endDate, lang),
              })
            : t('financialStatements.basics.noComparison')}
        </Typography>
        {!comparisonFiscalYear && checkbox('firstFiscalYear')}
      </Box>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {checkbox('audited')}
        {form.audited && (
          <>
            <TextField
              label={t('financialStatements.basics.auditorNote')}
              value={form.auditorNote}
              onChange={(e) => onChange({ auditorNote: e.target.value })}
              helperText={t('financialStatements.basics.auditorNoteHint')}
              disabled={disabled}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
            <TextField
              label={t('financialStatements.basics.auditorReport')}
              value={form.auditorReport}
              onChange={(e) => onChange({ auditorReport: e.target.value })}
              disabled={disabled}
              multiline
              minRows={6}
              slotProps={{ htmlInput: { maxLength: 50000 } }}
            />
          </>
        )}
      </Box>
    </Box>
  );
}
