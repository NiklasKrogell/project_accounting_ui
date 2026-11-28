import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { JournalEntry } from '../../types/journal';
import JournalEntryDialog from './JournalEntryDialog';
import JournalEntryViewDialog from './JournalEntryViewDialog';

interface OpenCreateOptions {
  onSaved?: (entry: JournalEntry) => void;
}

interface OpenEntryOptions {
  // After the entry was changed in the dialog.
  onChanged?: (entry: JournalEntry) => void;
  // After the entry was deleted in the dialog.
  onDeleted?: (entryId: string) => void;
}

interface JournalEntryDialogValue {
  openCreate: (opts?: OpenCreateOptions) => void;
  // Shows a saved entry read-only, with an edit button (JournalEntryViewDialog).
  openEntry: (entryId: string, opts?: OpenEntryOptions) => void;
}

const JournalEntryDialogContext = createContext<JournalEntryDialogValue | null>(null);

// Mounts the journal entry dialogs once (inside Layout) so any component — the
// TabBar's "Uusi → Kirjaus" action, a page button, a row of the journal or the
// general ledger — can open them via useJournalEntryDialog(): openCreate for a
// new entry, openEntry for a saved one.
export function JournalEntryDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; onSaved?: (entry: JournalEntry) => void }>({
    open: false,
  });
  const [viewed, setViewed] = useState<({ entryId: string } & OpenEntryOptions) | null>(null);

  const openCreate = useCallback((opts?: OpenCreateOptions) => {
    setState({ open: true, onSaved: opts?.onSaved });
  }, []);

  const openEntry = useCallback((entryId: string, opts?: OpenEntryOptions) => {
    setViewed({ entryId, onChanged: opts?.onChanged, onDeleted: opts?.onDeleted });
  }, []);

  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const closeEntry = useCallback(() => setViewed(null), []);

  return (
    <JournalEntryDialogContext.Provider value={{ openCreate, openEntry }}>
      {children}
      <JournalEntryDialog open={state.open} onClose={close} onSaved={state.onSaved} />
      <JournalEntryViewDialog
        entryId={viewed?.entryId ?? null}
        onClose={closeEntry}
        onChanged={viewed?.onChanged}
        onDeleted={viewed?.onDeleted}
      />
    </JournalEntryDialogContext.Provider>
  );
}

export function useJournalEntryDialog(): JournalEntryDialogValue {
  const value = useContext(JournalEntryDialogContext);
  if (!value) {
    throw new Error('useJournalEntryDialog must be used within JournalEntryDialogProvider');
  }
  return value;
}
