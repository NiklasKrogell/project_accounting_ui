import { fireEvent, render, screen } from '@testing-library/react';
import '../../i18n';
import type { JournalEntry } from '../../types/journal';
import { EntryRows } from './EntryRows';

const ENTRY: JournalEntry = {
  id: 'entry-1',
  voucherType: 'SALES',
  voucherNumber: 7,
  date: '2025-01-15',
  description: 'Myyntilasku',
  accountId: 'bank',
  bankStatementId: null,
  createdById: 'user',
  createdAt: '',
  updatedAt: '',
  lines: [
    { id: 'l1', accountId: 'bank', amount: 10, description: 'Rivi', vatRate: 0, vatAmount: 0, type: 'debit', isVat: false, costCenterId: null },
  ],
};

function renderRows(onOpen?: (entry: JournalEntry) => void) {
  render(
    <table>
      <tbody>
        <EntryRows entry={ENTRY} lang="fi" accountLabel={() => '1910 Pankki'} costCenterLabel={() => ''} onOpen={onOpen} />
      </tbody>
    </table>,
  );
}

describe('EntryRows', () => {
  it('opens the entry from its voucher chip, its header row and its lines', () => {
    const onOpen = jest.fn();
    renderRows(onOpen);
    fireEvent.click(screen.getByRole('button', { name: 'Avaa kirjaus Myynti #7' }));
    fireEvent.click(screen.getByText('Myyntilasku'));
    fireEvent.click(screen.getByText('Rivi'));
    expect(onOpen).toHaveBeenCalledTimes(3);
    expect(onOpen).toHaveBeenCalledWith(ENTRY);
  });

  it('has no button without onOpen', () => {
    renderRows();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
