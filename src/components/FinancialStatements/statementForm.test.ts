import type { FinancialStatement, NoteDefinition } from '../../types/financialStatement';
import { formOf, parsePersonnel, settingsOf } from './statementForm';

const DEFINITIONS: NoteDefinition[] = [
  { key: 'ACCOUNTING_PRINCIPLES', title: 'Laatimisperiaatteet', kind: 'text', required: true },
  { key: 'EXCEPTIONAL_ITEMS', title: 'Poikkeukselliset erät', kind: 'text', required: false },
  { key: 'AVERAGE_PERSONNEL', title: 'Henkilöstö', kind: 'number', required: true },
  { key: 'EQUITY_CHANGES', title: 'Oman pääoman muutokset', kind: 'computed', required: true },
];

const STATEMENT = {
  sizeClass: 'SMALL',
  abridgedBalanceSheet: false,
  grossResult: true,
  firstFiscalYear: false,
  notes: { ACCOUNTING_PRINCIPLES: 'PMA', AVERAGE_PERSONNEL: 2.5 },
  signingPlace: 'Helsinki',
  signingDate: null,
  audited: false,
  auditorNote: null,
  auditorReport: null,
  signatories: [{ name: 'Maija', role: 'BOARD_CHAIR' }],
  noteDefinitions: DEFINITIONS,
} as unknown as FinancialStatement;

describe('parsePersonnel', () => {
  it('reads a number with a decimal comma or point, to one decimal', () => {
    expect(parsePersonnel('3')).toBe(3);
    expect(parsePersonnel(' 2,5 ')).toBe(2.5);
    expect(parsePersonnel('2.5')).toBe(2.5);
  });

  it('tells an empty field from an invalid one', () => {
    expect(parsePersonnel('  ')).toBeUndefined();
    expect(parsePersonnel('2,25')).toBeNull();
    expect(parsePersonnel('-1')).toBeNull();
    expect(parsePersonnel('kolme')).toBeNull();
  });
});

describe('formOf and settingsOf', () => {
  it('gives back what was stored when nothing is changed', () => {
    const form = formOf(STATEMENT);
    expect(form.notes).toEqual({ ACCOUNTING_PRINCIPLES: 'PMA', AVERAGE_PERSONNEL: '2,5' });
    expect(form.signingDate).toBe('');
    expect(settingsOf(form, DEFINITIONS)).toEqual({
      sizeClass: 'SMALL',
      abridgedBalanceSheet: false,
      grossResult: true,
      firstFiscalYear: false,
      notes: { ACCOUNTING_PRINCIPLES: 'PMA', AVERAGE_PERSONNEL: 2.5 },
      signingPlace: 'Helsinki',
      signingDate: null,
      audited: false,
      auditorNote: null,
      auditorReport: null,
      signatories: [{ name: 'Maija', role: 'BOARD_CHAIR' }],
    });
  });

  it('trims the text, leaves out empty notes and clears empty fields with null', () => {
    const form = {
      ...formOf(STATEMENT),
      notes: { ACCOUNTING_PRINCIPLES: '  PMA 4 luku ', EXCEPTIONAL_ITEMS: '   ', AVERAGE_PERSONNEL: '' },
      signingPlace: '  ',
      signatories: [{ name: ' Maija ', role: 'BOARD_CHAIR' as const }],
    };
    expect(settingsOf(form, DEFINITIONS)).toMatchObject({
      notes: { ACCOUNTING_PRINCIPLES: 'PMA 4 luku' },
      signingPlace: null,
      signatories: [{ name: 'Maija', role: 'BOARD_CHAIR' }],
    });
  });

  it('has nothing to save while a field is invalid', () => {
    expect(settingsOf({ ...formOf(STATEMENT), notes: { AVERAGE_PERSONNEL: '2,25' } }, DEFINITIONS)).toBeNull();
    expect(
      settingsOf({ ...formOf(STATEMENT), signatories: [{ name: ' ', role: 'CEO' }] }, DEFINITIONS),
    ).toBeNull();
  });
});
