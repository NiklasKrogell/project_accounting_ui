import { fireEvent, render, screen } from '@testing-library/react';
import '../../i18n';
import type { GeneralLedgerAccount } from '../../types/generalLedger';
import { LedgerAccountRows } from './LedgerAccountRows';

const ACCOUNT: GeneralLedgerAccount = {
  accountId: 'bank',
  accountNumber: '1910',
  accountName: 'Pankkitili',
  accountGroup: null,
  openingBalance: 0,
  debitTotal: 10,
  creditTotal: 0,
  closingBalance: 10,
  lineCount: 1,
  lines: [
    {
      id: 'line-1',
      entryId: 'entry-1',
      date: '2025-01-15',
      voucherType: 'SALES',
      voucherNumber: 7,
      entryDescription: 'Myyntilasku',
      description: '',
      costCenterId: null,
      debit: 10,
      credit: 0,
      vatRate: 0,
      vatAmount: 0,
      isVat: false,
      runningBalance: 10,
    },
  ],
};

function renderRows(onOpenEntry?: (entryId: string) => void) {
  render(
    <table>
      <tbody>
        <LedgerAccountRows account={ACCOUNT} lang="fi" costCenterLabel={() => ''} onOpenEntry={onOpenEntry} />
      </tbody>
    </table>,
  );
}

describe('LedgerAccountRows', () => {
  it("opens a posting's entry from its voucher and from its row", () => {
    const onOpenEntry = jest.fn();
    renderRows(onOpenEntry);
    fireEvent.click(screen.getByRole('button', { name: 'Avaa kirjaus Myynti #7' }));
    fireEvent.click(screen.getByText('Myyntilasku'));
    expect(onOpenEntry).toHaveBeenCalledTimes(2);
    expect(onOpenEntry).toHaveBeenCalledWith('entry-1');
  });

  it('shows the voucher as plain text without onOpenEntry', () => {
    renderRows();
    expect(screen.getByText('Myynti #7')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
