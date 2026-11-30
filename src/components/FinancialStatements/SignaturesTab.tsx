import { useTranslation } from 'react-i18next';
import { Box, Button, IconButton, MenuItem, TextField, Typography } from '@mui/material';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import { SIGNATORY_ROLES, type Signatory, type SignatoryRole } from '../../types/financialStatement';
import type { StatementForm } from './statementForm';

interface SignaturesTabProps {
  form: StatementForm;
  onChange: (patch: Partial<StatementForm>) => void;
  disabled: boolean;
}

// Päiväys ja allekirjoitukset: place, date and who signs, in the order
// printed.
export function SignaturesTab({ form, onChange, disabled }: SignaturesTabProps) {
  const { t } = useTranslation();
  const signatories = form.signatories;
  const setSignatories = (next: Signatory[]) => onChange({ signatories: next });

  const update = (index: number, patch: Partial<Signatory>) =>
    setSignatories(signatories.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...signatories];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    setSignatories(next);
  };
  // The first one is the chair, the rest members, until changed.
  const add = () =>
    setSignatories([
      ...signatories,
      {
        name: '',
        role: signatories.some((s) => s.role === 'BOARD_CHAIR') ? 'BOARD_MEMBER' : 'BOARD_CHAIR',
      },
    ]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 720 }}>
      <Typography color="text.secondary">{t('financialStatements.signatures.intro')}</Typography>
      <Box sx={{ display: 'flex', gap: 2 }}>
        <TextField
          label={t('financialStatements.signatures.place')}
          value={form.signingPlace}
          onChange={(e) => onChange({ signingPlace: e.target.value })}
          disabled={disabled}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <TextField
          type="date"
          label={t('financialStatements.signatures.date')}
          value={form.signingDate}
          onChange={(e) => onChange({ signingDate: e.target.value })}
          helperText={t('financialStatements.signatures.dateHint')}
          disabled={disabled}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Box>

      {signatories.length === 0 && (
        <Typography color="text.secondary">{t('financialStatements.signatures.empty')}</Typography>
      )}
      {signatories.map((signatory, index) => (
        <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TextField
            label={t('financialStatements.signatures.name')}
            value={signatory.name}
            onChange={(e) => update(index, { name: e.target.value })}
            error={signatory.name.trim() === ''}
            disabled={disabled}
            size="small"
            sx={{ flex: 1 }}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            select
            label={t('financialStatements.signatures.role')}
            value={signatory.role}
            onChange={(e) => update(index, { role: e.target.value as SignatoryRole })}
            disabled={disabled}
            size="small"
            sx={{ width: 240 }}
          >
            {SIGNATORY_ROLES.map((role) => (
              <MenuItem key={role} value={role}>
                {t(`financialStatements.signatoryRole.${role}`)}
              </MenuItem>
            ))}
          </TextField>
          {!disabled && (
            <>
              <IconButton
                aria-label={t('financialStatements.signatures.moveUp')}
                onClick={() => move(index, -1)}
                disabled={index === 0}
                size="small"
              >
                <ArrowUpwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                aria-label={t('financialStatements.signatures.moveDown')}
                onClick={() => move(index, 1)}
                disabled={index === signatories.length - 1}
                size="small"
              >
                <ArrowDownwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                aria-label={t('financialStatements.signatures.remove')}
                onClick={() => setSignatories(signatories.filter((_, i) => i !== index))}
                size="small"
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </>
          )}
        </Box>
      ))}
      {!disabled && (
        <Box>
          <Button variant="outlined" onClick={add} disabled={signatories.length >= 20}>
            {t('financialStatements.signatures.add')}
          </Button>
        </Box>
      )}
    </Box>
  );
}
