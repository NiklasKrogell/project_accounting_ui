import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, Button, IconButton, Typography } from '@mui/material';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import CloseIcon from '@mui/icons-material/Close';
import type { StoredFile } from '../../types/file';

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
  // The files to add, picked here.
  files: File[];
  onChange: (files: File[]) => void;
  // A saved entry's files, listed first; null while they load. Removing one
  // only marks it (removedIds) until the entry is saved, and it can be taken
  // back until then.
  saved?: StoredFile[] | null;
  removedIds?: string[];
  onRemovedIdsChange?: (ids: string[]) => void;
  disabled?: boolean;
}

// The documents of an entry, picked or dropped here and kept on this computer
// until the entry is saved: the entry and its files then go in one request
// (journalEntriesApi.create or update), and so do the removals of a saved
// entry's files. A file of the wrong type, one larger than the server takes
// and those beyond the limit (counting the saved files kept) are refused
// here, each named in the message.
export default function EntryAttachments({
  files,
  onChange,
  saved,
  removedIds = [],
  onRemovedIdsChange,
  disabled,
}: Props) {
  const { t, i18n } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const take = (picked: File[]) => {
    if (picked.length === 0) return;
    const refused: string[] = [];
    const taken = [...files];
    const kept = (saved ?? []).filter((f) => !removedIds.includes(f.id)).length;
    for (const file of picked) {
      if (!isStorable(file)) refused.push(t('journalEntry.files.wrongType', { name: file.name }));
      else if (file.size > MAX_FILE_SIZE_BYTES) {
        refused.push(t('journalEntry.files.tooLarge', { name: file.name }));
      } else if (kept + taken.length >= MAX_ENTRY_FILES) {
        refused.push(t('journalEntry.files.tooMany', { name: file.name, max: MAX_ENTRY_FILES }));
      } else taken.push(file);
    }
    setErrors(refused);
    if (taken.length !== files.length) onChange(taken);
  };

  const keptCount = (saved ?? []).filter((f) => !removedIds.includes(f.id)).length;
  const full = keptCount + files.length >= MAX_ENTRY_FILES;
  const sizeText = (bytes: number) => {
    const { key, size } = sizeParts(bytes, i18n.language);
    return t(`journalEntry.files.${key}`, { size });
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
          disabled={disabled || full}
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

      {saved === null && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {t('common.loading')}
        </Typography>
      )}
      {((saved?.length ?? 0) > 0 || files.length > 0) && (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1 }}>
          {(saved ?? []).map((file) => {
            const removed = removedIds.includes(file.id);
            return (
              <Box component="li" key={file.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography
                  variant="body2"
                  noWrap
                  color={removed ? 'text.disabled' : undefined}
                  sx={{ minWidth: 0, textDecoration: removed ? 'line-through' : undefined }}
                >
                  {file.originalName}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                  {removed ? t('journalEntry.files.removedOnSave') : sizeText(file.size)}
                </Typography>
                {removed ? (
                  <Button
                    size="small"
                    disabled={disabled}
                    aria-label={t('journalEntry.files.restore', { name: file.originalName })}
                    onClick={() => onRemovedIdsChange?.(removedIds.filter((id) => id !== file.id))}
                  >
                    {t('journalEntry.files.restoreShort')}
                  </Button>
                ) : (
                  <IconButton
                    size="small"
                    aria-label={t('journalEntry.files.remove', { name: file.originalName })}
                    disabled={disabled}
                    onClick={() => {
                      setErrors([]);
                      onRemovedIdsChange?.([...removedIds, file.id]);
                    }}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                )}
              </Box>
            );
          })}
          {files.map((file, index) => (
            <Box
              component="li"
              key={`new-${index}-${file.name}`}
              sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
            >
              <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>
                {file.name}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                {saved ? `${sizeText(file.size)} · ${t('journalEntry.files.addedOnSave')}` : sizeText(file.size)}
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
