// Financial statements (tilinpäätös), mirroring the backend's
// src/services/statements/financial-statement.service.ts and
// src/lib/statements/buildStatementDocument.ts.

export type FinancialStatementStatus = 'DRAFT' | 'FINAL';
export type CompanySizeClass = 'MICRO' | 'SMALL';
export const COMPANY_SIZE_CLASSES: CompanySizeClass[] = ['MICRO', 'SMALL'];

export const SIGNATORY_ROLES = ['BOARD_CHAIR', 'BOARD_MEMBER', 'DEPUTY_MEMBER', 'CEO'] as const;
export type SignatoryRole = (typeof SIGNATORY_ROLES)[number];

export interface Signatory {
  name: string;
  role: SignatoryRole;
}

export interface FiscalYearSummary {
  id: string;
  startDate: string;
  endDate: string;
}

// A row of the list: every fiscal year, with its statement if one was started.
export interface StatementListItem {
  fiscalYear: FiscalYearSummary & { status: 'OPEN' | 'CLOSED' };
  statement: { id: string; status: FinancialStatementStatus; finalizedAt: string | null } | null;
}

// The notes entered on a statement, keyed by note: text, or a number for the
// average personnel.
export type NotesContent = Record<string, string | number>;

// A note of the backend's catalog. `required`: whether this statement's size
// class needs it (for a computed note, whether it is included).
export interface NoteDefinition {
  key: string;
  title: string;
  kind: 'text' | 'number' | 'computed';
  required: boolean;
}

// What stands between a draft and finalizing it.
export type StatementProblem =
  | { code: 'LEGAL_FORM' }
  | { code: 'DOMICILE_MISSING' }
  | { code: 'FISCAL_YEAR_OPEN' }
  | { code: 'NO_COMPARISON_YEAR' }
  | { code: 'UNCLASSIFIED_ACCOUNTS'; accounts: string[] }
  | { code: 'UNALLOCATED'; items: string[] }
  | { code: 'BALANCE_SHEET_DIFFERENCE'; cents: number }
  | { code: 'MISSING_NOTES'; notes: string[] }
  | { code: 'NO_SIGNATORIES' };

export type StatementWarning = { code: 'SIZE_CLASS'; suggested: 'SMALL' | 'LARGER' };

export interface StatementFile {
  id: string;
  name: string;
  size: number;
}

// What a draft holds that the user changes; PUT replaces all of it.
export interface StatementSettings {
  sizeClass: CompanySizeClass;
  abridgedBalanceSheet: boolean;
  grossResult: boolean;
  firstFiscalYear: boolean;
  notes: NotesContent;
  signingPlace: string | null;
  signingDate: string | null;
  audited: boolean;
  auditorNote: string | null;
  auditorReport: string | null;
  signatories: Signatory[];
}

export interface FinancialStatement extends StatementSettings {
  id: string;
  status: FinancialStatementStatus;
  fiscalYear: FiscalYearSummary & { status: 'OPEN' | 'CLOSED' };
  // The fiscal year that gives the comparison figures; null when there is none.
  comparisonFiscalYear: FiscalYearSummary | null;
  finalizedAt: string | null;
  confirmedOn: string | null;
  profitDecision: string | null;
  pdfFile: StatementFile | null;
  ixbrlFile: StatementFile | null;
  // Whether a digital statement can be made for the fiscal year: only once
  // the PRH taxonomy that applies to it has been mapped in the backend.
  digitalStatementAvailable: boolean;
  noteDefinitions: NoteDefinition[];
  // Only computed for a draft; empty on a final statement.
  problems: StatementProblem[];
  warnings: StatementWarning[];
}

// The statement as the PDF and the digital statement show it. Amounts are in
// cents; the income statement is credit-positive (expenses negative).
export interface DocumentRow {
  key: string;
  kind: 'section' | 'item' | 'subtotal' | 'total';
  level: number;
  label: string;
  cents: number | null;
  comparisonCents: number | null;
}

export interface DocumentNote {
  key: string;
  title: string;
  text: string | null;
  value: number | null;
  rows: DocumentRow[] | null;
}

export interface StatementDocument {
  version: number;
  company: {
    name: string;
    businessId: string;
    domicile: string | null;
    legalForm: string | null;
    legalFormLabel: string | null;
  };
  period: { start: string; end: string };
  comparisonPeriod: { start: string; end: string } | null;
  sizeClass: CompanySizeClass;
  abridgedBalanceSheet: boolean;
  grossResult: boolean;
  incomeStatement: DocumentRow[];
  balanceSheet: DocumentRow[];
  notes: DocumentNote[];
  signatures: {
    place: string | null;
    date: string | null;
    signatories: (Signatory & { roleLabel: string })[];
  };
  auditorNote: string | null;
  books: { name: string; storage: string }[];
  voucherTypes: { code: string; label: string }[];
}
