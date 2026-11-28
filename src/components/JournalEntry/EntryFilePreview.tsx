import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Box, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { filesApi } from '../../api/files';
import type { StoredFile } from '../../types/file';
import { PdfViewer } from '../Pdf/PdfViewer';

interface Props {
  file: StoredFile;
  onClose: () => void;
}

// One document of an entry, shown beside the entry in its dialog: a PDF in
// our own viewer, an image as it is. The bytes are fetched through the file
// API, which serves them only behind the session cookie.
export default function EntryFilePreview({ file, onClose }: Props) {
  const { t } = useTranslation();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const isPdf = file.mimeType === 'application/pdf';

  useEffect(() => {
    let stale = false;
    setBlob(null);
    setError(null);
    filesApi
      .content(file.id)
      .then((loaded) => {
        if (!stale) setBlob(loaded);
      })
      .catch((err: unknown) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [file.id]);

  useEffect(() => {
    if (!blob || isPdf) return;
    const url = URL.createObjectURL(blob);
    setImageUrl(url);
    return () => {
      setImageUrl(null);
      URL.revokeObjectURL(url);
    };
  }, [blob, isPdf]);

  const message = error ? <Alert severity="error">{error}</Alert> : undefined;

  if (isPdf) {
    return (
      <PdfViewer
        file={blob}
        fileName={file.originalName}
        closeLabel={t('journalEntry.view.closeFile')}
        onClose={onClose}
        message={message}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: 1,
          py: 0.5,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
          {file.originalName}
        </Typography>
        <IconButton
          aria-label={t('journalEntry.view.closeFile')}
          title={t('journalEntry.view.closeFile')}
          onClick={onClose}
        >
          <CloseIcon />
        </IconButton>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 1 }}>
        {message ??
          (imageUrl ? (
            <Box
              component="img"
              src={imageUrl}
              alt={file.originalName}
              sx={{ display: 'block', maxWidth: '100%', mx: 'auto' }}
            />
          ) : (
            <Typography color="text.secondary">{t('common.loading')}</Typography>
          ))}
      </Box>
    </Box>
  );
}
