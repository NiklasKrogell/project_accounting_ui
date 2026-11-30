import { useTranslation } from 'react-i18next';
import { Box, Chip, TextField, Typography } from '@mui/material';
import type { NoteDefinition } from '../../types/financialStatement';
import { parsePersonnel } from './statementForm';

interface NotesTabProps {
  definitions: NoteDefinition[];
  notes: Record<string, string>;
  onChange: (notes: Record<string, string>) => void;
  disabled: boolean;
}

// Liitetiedot, in the order they are printed. Which notes there are, and
// which this size class needs, comes from the server's catalog.
export function NotesTab({ definitions, notes, onChange, disabled }: NotesTabProps) {
  const { t } = useTranslation();
  const set = (key: string, value: string) => onChange({ ...notes, [key]: value });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 720 }}>
      {definitions.map((definition) => {
        const value = notes[definition.key] ?? '';
        const invalidNumber = definition.kind === 'number' && parsePersonnel(value) === null;
        return (
          <Box key={definition.key}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
                {definition.title}
              </Typography>
              {definition.required && definition.kind !== 'computed' && (
                <Chip size="small" label={t('financialStatements.notes.required')} />
              )}
            </Box>
            {definition.kind === 'computed' ? (
              <Typography color="text.secondary">
                {t(
                  definition.required
                    ? 'financialStatements.notes.computed'
                    : 'financialStatements.notes.computedOff',
                )}
              </Typography>
            ) : definition.kind === 'number' ? (
              <TextField
                label={t('financialStatements.notes.personnel')}
                value={value}
                onChange={(e) => set(definition.key, e.target.value)}
                error={invalidNumber}
                helperText={invalidNumber ? t('financialStatements.notes.personnelInvalid') : undefined}
                disabled={disabled}
                slotProps={{ htmlInput: { inputMode: 'decimal', maxLength: 10 } }}
                sx={{ maxWidth: 320 }}
              />
            ) : (
              <TextField
                value={value}
                onChange={(e) => set(definition.key, e.target.value)}
                disabled={disabled}
                multiline
                minRows={2}
                fullWidth
                slotProps={{ htmlInput: { 'aria-label': definition.title, maxLength: 10000 } }}
              />
            )}
          </Box>
        );
      })}
    </Box>
  );
}
