import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { useAuth } from '../../auth/AuthContext';
import { accountsApi } from '../../api/accounts';
import { costCentersApi } from '../../api/costCenters';
import { filesApi } from '../../api/files';
import { journalEntriesApi } from '../../api/journalEntries';
import type { Account } from '../../types/account';
import type { CostCenter } from '../../types/costCenter';
import type { StoredFile } from '../../types/file';
import type { JournalEntry } from '../../types/journal';
import { roleAtLeast } from '../../lib/roles';
import JournalEntryDetails from './JournalEntryDetails';
import EntryFilePreview from './EntryFilePreview';
import JournalEntryForm from './JournalEntryForm';

interface Props {
  // The entry to show; the dialog is open while it is set.
  entryId: string | null;
  onClose: () => void;
  // After the entry was changed through the dialog.
  onChanged?: (entry: JournalEntry) => void;
  // After the entry was deleted through the dialog, which then closes.
  onDeleted?: (entryId: string) => void;
}

interface Loaded {
  entry: JournalEntry;
  accounts: Account[];
  costCenters: CostCenter[];
}

// A saved entry in a dialog, opened from the journal and the general ledger
// with useJournalEntryDialog().openEntry(). It opens read-only; "Muokkaa"
// (LEDGER+, and not on an entry booked from an invoice, which the backend
// refuses to change) turns it into the journal entry form, and saving or
// cancelling there brings the view back. While editing, "Poista" deletes it,
// after asking. The entry's documents are listed under it and one at a
// time is shown beside it.
export default function JournalEntryViewDialog({ entryId, onClose, onChanged, onDeleted }: Props) {
  const { t } = useTranslation();
  const { activeMembership } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [files, setFiles] = useState<StoredFile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [openFile, setOpenFile] = useState<StoredFile | null>(null);
  const [deleting, setDeleting] = useState(false);
  // Bumped to read the entry again after it was saved.
  const [reloads, setReloads] = useState(0);

  // Everything starts over for another entry.
  useEffect(() => {
    setLoaded(null);
    setFiles(null);
    setError(null);
    setEditing(false);
    setOpenFile(null);
    setDeleting(false);
  }, [entryId]);

  useEffect(() => {
    if (!entryId) return;
    let stale = false;
    Promise.all([journalEntriesApi.get(entryId), accountsApi.list(), costCentersApi.list()])
      .then(([entry, accounts, costCenters]) => {
        if (!stale) setLoaded({ entry, accounts, costCenters });
      })
      .catch((err: unknown) => {
        if (!stale) setError((err as Error).message);
      });
    filesApi
      .listForEntry(entryId)
      .then((list) => {
        if (!stale) setFiles(list);
      })
      .catch((err: unknown) => {
        if (!stale) setError((err as Error).message);
      });
    return () => {
      stale = true;
    };
  }, [entryId, reloads]);

  const entry = loaded?.entry ?? null;
  const canEdit =
    roleAtLeast(activeMembership?.role, 'LEDGER') &&
    entry !== null &&
    !entry.purchaseInvoiceId &&
    !entry.salesInvoiceId;

  const handleSaved = useCallback(
    (saved: JournalEntry) => {
      setEditing(false);
      setReloads((n) => n + 1);
      onChanged?.(saved);
    },
    [onChanged],
  );

  // Deleting asks first. The entry's files are not deleted with it: they stay
  // with the company, unlinked, which the question says when it has any. A
  // refusal (a closed period) is shown in the dialog, which stays open.
  const handleDelete = async () => {
    if (!entry) return;
    const voucher = `${t(`voucherType.${entry.voucherType}`)} #${entry.voucherNumber}`;
    const question = t('journalEntry.view.confirmDelete', { voucher });
    const filesNote =
      files && files.length > 0 ? `\n\n${t('journalEntry.view.deleteKeepsFiles')}` : '';
    if (!window.confirm(question + filesNote)) return;
    setDeleting(true);
    setError(null);
    try {
      await journalEntriesApi.remove(entry.id);
      onDeleted?.(entry.id);
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  // While the form is open, a click outside or Escape doesn't throw the
  // changes away: Peruuta does, back to the view.
  const handleDialogClose = () => {
    if (!editing) onClose();
  };

  const title = entry
    ? t('journalEntry.view.title', {
        voucher: `${t(`voucherType.${entry.voucherType}`)} #${entry.voucherNumber}`,
      })
    : t('journalEntry.view.loadingTitle');

  return (
    <Dialog
      open={entryId !== null}
      onClose={handleDialogClose}
      maxWidth="lg"
      fullWidth
      aria-labelledby="journal-entry-view-title"
    >
      {editing && entry && loaded ? (
        <JournalEntryForm
          key={`${entry.id}-${entry.updatedAt}`}
          target={{ mode: 'edit', entry }}
          onCancel={() => {
            setError(null);
            setEditing(false);
          }}
          onSaved={handleSaved}
        >
          {({ title: formTitle, body, actions }) => (
            <>
              <DialogTitle id="journal-entry-view-title">{formTitle}</DialogTitle>
              <DialogContent>
                {/* Why a deletion was refused; the form shows its own errors. */}
                {error && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                  </Alert>
                )}
                {body}
              </DialogContent>
              <DialogActions>
                {/* Deleting is offered only while editing, standing apart on
                    the left of the form's own buttons. */}
                <Button
                  color="error"
                  onClick={() => void handleDelete()}
                  disabled={deleting}
                  sx={{ mr: 'auto' }}
                >
                  {deleting ? t('journalEntry.view.deleting') : t('journalEntry.view.delete')}
                </Button>
                {actions}
              </DialogActions>
            </>
          )}
        </JournalEntryForm>
      ) : (
        <>
          <DialogTitle id="journal-entry-view-title">{title}</DialogTitle>
          <DialogContent>
            {error && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            {!loaded ? (
              !error && <Typography color="text.secondary">{t('common.loading')}</Typography>
            ) : (
              <Box sx={{ display: 'flex', gap: 2, alignItems: 'stretch' }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <JournalEntryDetails
                    entry={loaded.entry}
                    accounts={loaded.accounts}
                    costCenters={loaded.costCenters}
                    files={files}
                    openFileId={openFile?.id ?? null}
                    onOpenFile={(file) => setOpenFile((open) => (open?.id === file.id ? null : file))}
                  />
                </Box>
                {openFile && (
                  <Box
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      height: '70vh',
                      display: 'flex',
                      flexDirection: 'column',
                      border: 1,
                      borderColor: 'divider',
                      borderRadius: 1,
                      overflow: 'hidden',
                    }}
                  >
                    <EntryFilePreview
                      key={openFile.id}
                      file={openFile}
                      onClose={() => setOpenFile(null)}
                    />
                  </Box>
                )}
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            {/* Closing is what a look at an entry usually ends in, so it is
                the main button; editing is the lesser one beside it. */}
            {canEdit && (
              <Button
                variant="outlined"
                onClick={() => {
                  setError(null);
                  setEditing(true);
                }}
              >
                {t('journalEntry.view.edit')}
              </Button>
            )}
            <Button variant="contained" onClick={onClose}>
              {t('common.close')}
            </Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
