import type {
  FinancialStatement,
  NoteDefinition,
  Signatory,
  StatementSettings,
} from '../../types/financialStatement';

// A draft statement as its form edits it: every field as typed. settingsOf
// turns it into the PUT body the backend takes, or null while a field can't
// be sent.
export interface StatementForm {
  sizeClass: StatementSettings['sizeClass'];
  abridgedBalanceSheet: boolean;
  grossResult: boolean;
  firstFiscalYear: boolean;
  audited: boolean;
  // Every note as text, the number notes with a decimal comma.
  notes: Record<string, string>;
  signingPlace: string;
  signingDate: string;
  auditorNote: string;
  auditorReport: string;
  signatories: Signatory[];
}

// The average number of personnel, as the backend takes it: not negative, at
// most one decimal, written with a comma or a point. undefined: left empty;
// null: not a valid number.
export function parsePersonnel(text: string): number | undefined | null {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  if (!/^\d+([.,]\d)?$/.test(trimmed)) return null;
  return Number(trimmed.replace(',', '.'));
}

const formatNumber = (value: number) => String(value).replace('.', ',');

export function formOf(statement: FinancialStatement): StatementForm {
  const notes: Record<string, string> = {};
  for (const [key, value] of Object.entries(statement.notes)) {
    notes[key] = typeof value === 'number' ? formatNumber(value) : value;
  }
  return {
    sizeClass: statement.sizeClass,
    abridgedBalanceSheet: statement.abridgedBalanceSheet,
    grossResult: statement.grossResult,
    firstFiscalYear: statement.firstFiscalYear,
    audited: statement.audited,
    notes,
    signingPlace: statement.signingPlace ?? '',
    signingDate: statement.signingDate ?? '',
    auditorNote: statement.auditorNote ?? '',
    auditorReport: statement.auditorReport ?? '',
    signatories: statement.signatories.map(({ name, role }) => ({ name, role })),
  };
}

const textOrNull = (text: string) => (text.trim() === '' ? null : text.trim());

export function settingsOf(
  form: StatementForm,
  definitions: NoteDefinition[],
): StatementSettings | null {
  const notes: StatementSettings['notes'] = {};
  for (const definition of definitions) {
    const text = form.notes[definition.key] ?? '';
    if (definition.kind === 'number') {
      const value = parsePersonnel(text);
      if (value === null) return null;
      if (value !== undefined) notes[definition.key] = value;
    } else if (definition.kind === 'text' && text.trim() !== '') {
      notes[definition.key] = text.trim();
    }
  }
  if (form.signatories.some((signatory) => signatory.name.trim() === '')) return null;
  return {
    sizeClass: form.sizeClass,
    abridgedBalanceSheet: form.abridgedBalanceSheet,
    grossResult: form.grossResult,
    firstFiscalYear: form.firstFiscalYear,
    notes,
    signingPlace: textOrNull(form.signingPlace),
    signingDate: form.signingDate === '' ? null : form.signingDate,
    audited: form.audited,
    auditorNote: textOrNull(form.auditorNote),
    auditorReport: textOrNull(form.auditorReport),
    signatories: form.signatories.map(({ name, role }) => ({ name: name.trim(), role })),
  };
}
