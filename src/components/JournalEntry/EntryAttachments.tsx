import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, IconButton, Typography } from '@mui/material';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import CloseIcon from '@mui/icons-material/Close';

// The backend's limits: a stored file (MAX_FILE_SIZE_BYTES) and the files sent
// with one new entry (MAX_FILES_PER_UPLOAD).
export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_ENTRY_FILES = 10;

// What the backend stores (STORABLE_MIME_TYPES). It decides by the file's
// first bytes; here the type or the name's extension is only a first sieve.
const ACCEPT = 'application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp';
const STORABLE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const STORABLE_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];

function isStorable(file: File): boolean {
  if (STORABLE_TYPES.includes(file.type)) return true;
  const name = file.name.toLowerCase();
  return STORABLE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

// The number in the user's language; the unit comes with the translation.
function sizeParts(bytes: number, lang: string): { key: 'kb' | 'mb'; size: string } {
  if (bytes < 1024 * 1024) {
    return { key: 'kb', size: Math.max(1, Math.round(bytes / 1024)).toLocaleString(lang) };
  }
  return {
    key: 'mb',
    size: (bytes / (1024 * 1024)).toLocaleString(lang, { maximumFractionDigits: 1 }),
  };
}

interface Props {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}

// The documents of a new entry, picked or dropped here and kept on this
// computer until the entry is saved: the entry and its files then go in one
// request (journalEntriesApi.create). A file of the wrong type, one larger
// than the server takes and those beyond the limit are refused here, each
// named in the message.
export default function EntryAttachments({ files, onChange, disabled }: Props) {
  const { t, i18n } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const take = (picked: File[]) => {
    if (picked.length === 0) return;
    const refused: string[] = [];
    const taken = [...files];
    for (const file of picked) {
      if (!isStorable(file)) refused.push(t('journalEntry.files.wrongType', { name: file.name }));
      else if (file.size > MAX_FILE_SIZE_BYTES) {
        refused.push(t('journalEntry.files.tooLarge', { name: file.name }));
      } else if (taken.length >= MAX_ENTRY_FILES) {
        refused.push(t('journalEntry.files.tooMany', { name: file.name, max: MAX_ENTRY_FILES }));
      } else taken.push(file);
    }
    setErrors(refused);
    if (taken.length !== files.length) onChange(taken);
  };

  const handlePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    // Cleared so that picking the same file again is still a change.
    e.target.value = '';
    take(picked);
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!disabled) setDragging(true);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) take(Array.from(e.dataTransfer.files));
  };

  return (
    <Box
      data-testid="entry-attachments"
      onDragOver={handleDragOver}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      sx={{
        mt: 3,
        p: 1.5,
        border: 1,
        borderStyle: 'dashed',
        borderRadius: 1,
        borderColor: dragging ? 'primary.main' : 'divider',
        bgcolor: dragging ? 'action.hover' : 'transparent',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Typography variant="subtitle1" component="h3">
          {t('journalEntry.files.title')}
        </Typography>
        <Button
          size="small"
          startIcon={<AttachFileIcon />}
          disabled={disabled || files.length >= MAX_ENTRY_FILES}
          onClick={() => fileInput.current?.click()}
        >
          {t('journalEntry.files.add')}
        </Button>
        <Typography variant="caption" color="text.secondary">
          {t('journalEntry.files.hint', { max: MAX_ENTRY_FILES })}
        </Typography>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          accept={ACCEPT}
          onChange={handlePicked}
          data-testid="entry-attachments-input"
        />
      </Box>

      {errors.length > 0 && (
        <Alert severity="warning" sx={{ mt: 1 }} onClose={() => setErrors([])}>
          {errors.map((message, i) => (
            <div key={i}>{message}</div>
          ))}
        </Alert>
      )}

      {files.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1 }}>
          {files.map((file, index) => (
            <Box
              component="li"
              key={`${index}-${file.name}`}
              sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
            >
              <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>
                {file.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                {(() => {
                  const { key, size } = sizeParts(file.size, i18n.language);
                  return t(`journalEntry.files.${key}`, { size });
                })()}
              </Typography>
              <IconButton
                size="small"
                aria-label={t('journalEntry.files.remove', { name: file.name })}
                disabled={disabled}
                onClick={() => {
                  setErrors([]);
                  onChange(files.filter((_, i) => i !== index));
                }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
