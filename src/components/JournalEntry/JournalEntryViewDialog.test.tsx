import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '../../i18n';
import { accountsApi } from '../../api/accounts';
import { chartOfAccountsApi } from '../../api/chartOfAccounts';
import { companySettingsApi } from '../../api/companySettings';
import { costCentersApi } from '../../api/costCenters';
import { filesApi } from '../../api/files';
import { journalEntriesApi } from '../../api/journalEntries';
import { useAuth } from '../../auth/AuthContext';
import type { Account } from '../../types/account';
import type { AuthContextValue, Role } from '../../types/auth';
import type { StoredFile } from '../../types/file';
import type { JournalEntry } from '../../types/journal';
import JournalEntryViewDialog from './JournalEntryViewDialog';

jest.mock('../../api/accounts');
jest.mock('../../api/chartOfAccounts');
jest.mock('../../api/companySettings');
jest.mock('../../api/costCenters');
jest.mock('../../api/files');
jest.mock('../../api/journalEntries');
jest.mock('../../auth/AuthContext');
jest.mock('../../lib/pdf');

jest.setTimeout(20000);

const account = (id: string, number: string, name: string): Account => ({
  id,
  number,
  name,
  accountGroupId: null,
  defaultVatRate: null,
  createdAt: '',
  updatedAt: '',
});

const ACCOUNTS = [
  account('bank', '1910', 'Pankkitili'),
  account('vat-payable', '2939', 'Arvonlisäverovelka'),
  account('sales', '3000', 'Myynti'),
];

const ENTRY: JournalEntry = {
  id: 'entry-1',
  voucherType: 'SALES',
  voucherNumber: 7,
  date: '2025-01-15',
  description: 'Myyntilasku 100',
  accountId: 'bank',
  bankStatementId: null,
  createdById: 'user',
  createdAt: '',
  updatedAt: '2025-01-15T10:00:00Z',
  purchaseInvoiceId: null,
  salesInvoiceId: null,
  lines: [
    { id: 'l3', accountId: 'vat-payable', amount: 25.5, description: '', vatRate: 0, vatAmount: 0, type: 'credit', isVat: true, costCenterId: null },
    { id: 'l1', accountId: 'bank', amount: 125.5, description: '', vatRate: 0, vatAmount: 0, type: 'debit', isVat: false, costCenterId: null },
    { id: 'l2', accountId: 'sales', amount: 100, description: 'Tuote', vatRate: 25.5, vatAmount: 25.5, type: 'credit', isVat: false, costCenterId: null },
  ],
};

const file = (id: string, originalName: string, mimeType: string): StoredFile => ({
  id,
  originalName,
  mimeType,
  size: 10,
  sha256: '',
  journalEntryId: 'entry-1',
  purchaseInvoiceId: null,
  uploadedById: 'user',
  createdAt: '',
});

function setup({ role = 'LEDGER' as Role, entry = ENTRY, files = [] as StoredFile[] } = {}) {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  jest.mocked(journalEntriesApi.get).mockResolvedValue(entry);
  jest.mocked(accountsApi.list).mockResolvedValue(ACCOUNTS);
  jest.mocked(costCentersApi.list).mockResolvedValue([]);
  jest.mocked(filesApi.listForEntry).mockResolvedValue(files);
  jest.mocked(chartOfAccountsApi.getVatAccounts).mockResolvedValue({
    vatReceivableAccountId: null,
    vatPayableAccountId: 'vat-payable',
  });
  jest.mocked(companySettingsApi.get).mockResolvedValue({ vatRegistered: true });
  const onClose = jest.fn();
  const onChanged = jest.fn();
  const onDeleted = jest.fn();
  render(
    <JournalEntryViewDialog
      entryId={entry.id}
      onClose={onClose}
      onChanged={onChanged}
      onDeleted={onDeleted}
    />,
  );
  return { onClose, onChanged, onDeleted };
}

const editButton = () => screen.queryByRole('button', { name: 'Muokkaa' });
const deleteButton = () => screen.queryByRole('button', { name: 'Poista' });

// Deleting is offered only in the form.
async function startEditing() {
  await screen.findByText('Kirjaus Myynti #7');
  expect(deleteButton()).not.toBeInTheDocument();
  fireEvent.click(editButton()!);
  await screen.findByText('Muokkaa kirjausta Myynti #7');
}

describe('JournalEntryViewDialog', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the entry read-only: its lines, totals and attachments', async () => {
    setup({ files: [file('f1', 'kuitti.pdf', 'application/pdf')] });

    expect(await screen.findByText('Kirjaus Myynti #7')).toBeInTheDocument();
    expect(screen.getByText('Myyntilasku 100')).toBeInTheDocument();
    expect(screen.getByText('1910 Pankkitili')).toBeInTheDocument();
    expect(screen.getByText('3000 Myynti')).toBeInTheDocument();
    expect(screen.getByText('2939 Arvonlisäverovelka')).toBeInTheDocument();
    expect(screen.getByText('Yhteensä')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'kuitti.pdf' })).toBeInTheDocument();
    // Nothing to type into until Muokkaa is pressed.
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(editButton()).toBeInTheDocument();
    expect(filesApi.listForEntry).toHaveBeenCalledWith('entry-1');
  });

  it('says so when the entry has no attachments', async () => {
    setup();
    expect(await screen.findByText('Ei liitteitä.')).toBeInTheDocument();
  });

  it('offers no editing to a viewer', async () => {
    setup({ role: 'VIEWER' });
    await screen.findByText('Kirjaus Myynti #7');
    expect(editButton()).not.toBeInTheDocument();
    expect(deleteButton()).not.toBeInTheDocument();
  });

  it('offers no editing of an entry booked from a purchase invoice', async () => {
    setup({ entry: { ...ENTRY, purchaseInvoiceId: 'invoice-1' } });
    expect(
      await screen.findByText('Kirjaus on tehty ostolaskulta, ja sitä muutetaan laskun kautta.'),
    ).toBeInTheDocument();
    expect(editButton()).not.toBeInTheDocument();
    expect(deleteButton()).not.toBeInTheDocument();
  });

  it('turns into the form on Muokkaa, and back on Peruuta', async () => {
    const { onChanged } = setup();
    await screen.findByText('Kirjaus Myynti #7');
    fireEvent.click(editButton()!);

    expect(await screen.findByText('Muokkaa kirjausta Myynti #7')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Selite/)).toHaveValue('Myyntilasku 100');
    fireEvent.click(screen.getByRole('button', { name: 'Peruuta' }));

    expect(await screen.findByText('Kirjaus Myynti #7')).toBeInTheDocument();
    expect(journalEntriesApi.update).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('saves a change and shows the entry as saved', async () => {
    const saved = { ...ENTRY, description: 'Korjattu selite', updatedAt: '2025-01-16T10:00:00Z' };
    const { onChanged } = setup();
    jest.mocked(journalEntriesApi.update).mockResolvedValue(saved);
    await screen.findByText('Kirjaus Myynti #7');
    fireEvent.click(editButton()!);

    const description = await screen.findByLabelText(/^Selite/);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tallenna kirjaus' })).toBeEnabled());
    jest.mocked(journalEntriesApi.get).mockResolvedValue(saved);
    fireEvent.change(description, { target: { value: 'Korjattu selite' } });
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna kirjaus' }));

    await waitFor(() => expect(journalEntriesApi.update).toHaveBeenCalledTimes(1));
    expect(jest.mocked(journalEntriesApi.update).mock.calls[0][0]).toBe('entry-1');
    expect(jest.mocked(journalEntriesApi.update).mock.calls[0][1].description).toBe('Korjattu selite');
    expect(await screen.findByText('Korjattu selite')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(onChanged).toHaveBeenCalledWith(saved);
  });

  it('shows an attachment beside the entry when its name is clicked', async () => {
    const createObjectURL = jest.fn(() => 'blob:kuva');
    Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() });
    setup({ files: [file('f2', 'kuva.png', 'image/png')] });
    jest.mocked(filesApi.content).mockResolvedValue(new Blob(['x'], { type: 'image/png' }));

    fireEvent.click(await screen.findByRole('button', { name: 'kuva.png' }));
    expect(await screen.findByRole('img', { name: 'kuva.png' })).toHaveAttribute('src', 'blob:kuva');
    expect(filesApi.content).toHaveBeenCalledWith('f2');

    fireEvent.click(screen.getByRole('button', { name: 'Sulje liite' }));
    expect(screen.queryByRole('img', { name: 'kuva.png' })).not.toBeInTheDocument();
  });

  it('adds and removes attachments with the change, and takes a removal back', async () => {
    const saved = { ...ENTRY, updatedAt: '2025-01-16T10:00:00Z' };
    const { onChanged } = setup({
      files: [file('f1', 'vanha.pdf', 'application/pdf'), file('f2', 'pois.png', 'image/png')],
    });
    jest.mocked(journalEntriesApi.update).mockResolvedValue(saved);
    await screen.findByText('Kirjaus Myynti #7');
    fireEvent.click(editButton()!);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tallenna kirjaus' })).toBeEnabled());

    // Removing a saved file only marks it; it can be taken back.
    fireEvent.click(await screen.findByRole('button', { name: 'Poista liite vanha.pdf' }));
    fireEvent.click(screen.getByRole('button', { name: 'Palauta liite vanha.pdf' }));
    fireEvent.click(screen.getByRole('button', { name: 'Poista liite pois.png' }));
    expect(screen.getByText('poistetaan tallennettaessa')).toBeInTheDocument();

    const added = new File(['x'], 'uusi.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByTestId('entry-attachments-input'), { target: { files: [added] } });
    expect(screen.getByText('uusi.pdf')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tallenna kirjaus' }));
    await waitFor(() => expect(journalEntriesApi.update).toHaveBeenCalledTimes(1));
    const [id, , files, removeFileIds] = jest.mocked(journalEntriesApi.update).mock.calls[0];
    expect(id).toBe('entry-1');
    expect(files).toEqual([added]);
    expect(removeFileIds).toEqual(['f2']);
    await waitFor(() => expect(onChanged).toHaveBeenCalledWith(saved));
    // The view reads the files again.
    await waitFor(() => expect(filesApi.listForEntry).toHaveBeenCalledTimes(3));
  });

  it('counts the saved files kept against the limit of ten', async () => {
    const ten = Array.from({ length: 10 }, (_, i) => file(`f${i}`, `liite${i}.pdf`, 'application/pdf'));
    setup({ files: ten });
    await screen.findByText('Kirjaus Myynti #7');
    fireEvent.click(editButton()!);
    await screen.findByRole('button', { name: 'Poista liite liite0.pdf' });
    expect(screen.getByRole('button', { name: 'Lisää liitteitä' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Poista liite liite0.pdf' }));
    expect(screen.getByRole('button', { name: 'Lisää liitteitä' })).toBeEnabled();
  });

  describe('deleting', () => {
    let confirm: jest.SpyInstance;
    beforeEach(() => {
      confirm = jest.spyOn(window, 'confirm');
    });
    afterEach(() => confirm.mockRestore());

    it('deletes the entry after asking, and closes', async () => {
      confirm.mockReturnValue(true);
      const { onClose, onDeleted } = setup({ files: [file('f1', 'kuitti.pdf', 'application/pdf')] });
      jest.mocked(journalEntriesApi.remove).mockResolvedValue(undefined);
      await screen.findByRole('button', { name: 'kuitti.pdf' });
      await startEditing();
      // The question needs the entry's files, which the form lists as well.
      await screen.findByRole('button', { name: 'Poista liite kuitti.pdf' });
      fireEvent.click(deleteButton()!);

      // The question says the attachments stay.
      expect(confirm.mock.calls[0][0]).toContain('Poistetaanko kirjaus Myynti #7?');
      expect(confirm.mock.calls[0][0]).toContain('Kirjauksen liitteitä ei poisteta');
      await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('entry-1'));
      expect(journalEntriesApi.remove).toHaveBeenCalledWith('entry-1');
      expect(onClose).toHaveBeenCalled();
    });

    it('leaves the attachments out of the question when there are none', async () => {
      confirm.mockReturnValue(false);
      setup();
      await screen.findByText('Ei liitteitä.');
      await startEditing();
      fireEvent.click(deleteButton()!);
      expect(confirm.mock.calls[0][0]).not.toContain('liitteitä');
    });

    it('does nothing when the question is answered no', async () => {
      confirm.mockReturnValue(false);
      const { onClose, onDeleted } = setup();
      await startEditing();
      fireEvent.click(deleteButton()!);
      expect(journalEntriesApi.remove).not.toHaveBeenCalled();
      expect(onDeleted).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('stays open with the reason when the deletion is refused', async () => {
      confirm.mockReturnValue(true);
      const { onClose, onDeleted } = setup();
      jest.mocked(journalEntriesApi.remove).mockRejectedValue(new Error('Accounting period is closed'));
      await startEditing();
      fireEvent.click(deleteButton()!);
      expect(await screen.findByText('Accounting period is closed')).toBeInTheDocument();
      expect(onDeleted).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      // Still in the form, which can be saved or deleted again.
      expect(deleteButton()).toBeEnabled();
      expect(screen.getByText('Muokkaa kirjausta Myynti #7')).toBeInTheDocument();
    });
  });
});
