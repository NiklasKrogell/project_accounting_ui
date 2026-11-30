import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { financialStatementsApi } from '../api/financialStatements';
import { filesApi } from '../api/files';
import { openPdf, type PdfDocumentHandle } from '../lib/pdf';
import { useAuth } from '../auth/AuthContext';
import type { AuthContextValue, Role } from '../types/auth';
import type {
  FinancialStatement,
  NoteDefinition,
  StatementDocument,
} from '../types/financialStatement';
import FinancialStatementPage from './FinancialStatementPage';

jest.mock('../api/financialStatements');
jest.mock('../api/files');
jest.mock('../auth/AuthContext');
jest.mock('../lib/pdf');

const DEFINITIONS: NoteDefinition[] = [
  { key: 'ACCOUNTING_PRINCIPLES', title: 'Tilinpäätöksen laatimisperiaatteet', kind: 'text', required: true },
  { key: 'EXCEPTIONAL_ITEMS', title: 'Poikkeukselliset tuotot ja kulut', kind: 'text', required: false },
  { key: 'AVERAGE_PERSONNEL', title: 'Henkilöstö', kind: 'number', required: true },
  { key: 'EQUITY_CHANGES', title: 'Oman pääoman muutokset', kind: 'computed', required: true },
];

const STATEMENT: FinancialStatement = {
  id: 'st-1',
  status: 'DRAFT',
  fiscalYear: { id: 'fy-2026', startDate: '2026-01-01', endDate: '2026-12-31', status: 'OPEN' },
  comparisonFiscalYear: { id: 'fy-2025', startDate: '2025-01-01', endDate: '2025-12-31' },
  sizeClass: 'SMALL',
  abridgedBalanceSheet: false,
  grossResult: false,
  firstFiscalYear: false,
  notes: { ACCOUNTING_PRINCIPLES: 'Pienyrityssäännökset.' },
  signingPlace: 'Helsinki',
  signingDate: null,
  audited: false,
  auditorNote: null,
  auditorReport: null,
  signatories: [],
  finalizedAt: null,
  confirmedOn: null,
  profitDecision: null,
  pdfFile: null,
  ixbrlFile: null,
  digitalStatementAvailable: false,
  noteDefinitions: DEFINITIONS,
  problems: [
    { code: 'FISCAL_YEAR_OPEN' },
    { code: 'MISSING_NOTES', notes: ['AVERAGE_PERSONNEL'] },
    { code: 'NO_SIGNATORIES' },
  ],
  warnings: [],
};

const DOCUMENT = {
  version: 1,
  period: { start: '2026-01-01', end: '2026-12-31' },
  comparisonPeriod: { start: '2025-01-01', end: '2025-12-31' },
  incomeStatement: [
    { key: 'REVENUE', kind: 'item', level: 0, label: 'Liikevaihto', cents: 300000, comparisonCents: 100000 },
    {
      key: 'PROFIT_FOR_THE_FINANCIAL_YEAR',
      kind: 'subtotal',
      level: 0,
      label: 'Tilikauden voitto (tappio)',
      cents: 180000,
      comparisonCents: 100000,
    },
  ],
  balanceSheet: [
    { key: 'ASSETS', kind: 'section', level: 0, label: 'Vastaavaa', cents: null, comparisonCents: null },
    { key: 'CASH_AND_BANK', kind: 'item', level: 2, label: 'Rahat ja pankkisaamiset', cents: 530000, comparisonCents: 350000 },
    { key: 'ASSETS_TOTAL', kind: 'total', level: 0, label: 'Vastaavaa yhteensä', cents: 530000, comparisonCents: 350000 },
  ],
  notes: [{ key: 'ACCOUNTING_PRINCIPLES', title: 'Tilinpäätöksen laatimisperiaatteet', text: 'Pienyrityssäännökset.', value: null, rows: null }],
} as unknown as StatementDocument;

function renderPage(role: Role = 'ACCOUNTANT') {
  jest.mocked(useAuth).mockReturnValue({
    activeMembership: { companyId: 'company-a', companyName: 'Yritys A', role },
  } as unknown as AuthContextValue);
  render(
    <MemoryRouter initialEntries={['/reports/financial-statements/st-1']}>
      <Routes>
        <Route path="/reports/financial-statements" element={<p>statement list</p>} />
        <Route path="/reports/financial-statements/:id" element={<FinancialStatementPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const saveButton = () => screen.getByRole('button', { name: 'Tallenna' });
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }));
const lastSaved = () => jest.mocked(financialStatementsApi.update).mock.calls.at(-1)![1];

beforeEach(() => {
  jest.mocked(financialStatementsApi.get).mockResolvedValue(STATEMENT);
  jest.mocked(financialStatementsApi.document).mockResolvedValue(DOCUMENT);
  jest
    .mocked(financialStatementsApi.update)
    .mockImplementation(async (_id, settings) => ({ ...STATEMENT, ...settings, problems: [] }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('shows the draft with what stands between it and finalizing', async () => {
  renderPage();
  expect(await screen.findByRole('heading', { name: 'Tilinpäätös 01.01.2026 – 31.12.2026' })).toBeInTheDocument();
  expect(screen.getByText('Luonnos')).toBeInTheDocument();
  expect(screen.getByText(/Tilikausi on vielä avoin/)).toBeInTheDocument();
  expect(screen.getByText('Pakollisia liitetietoja puuttuu: Henkilöstö.')).toBeInTheDocument();
  expect(screen.getByText(/ainakin yksi hallituksen jäsen/)).toBeInTheDocument();
  expect(screen.getByText('Vertailutiedot tilikaudelta 01.01.2025 – 31.12.2025.')).toBeInTheDocument();
  expect(saveButton()).toBeDisabled();
});

test('saves the basic choices and shows what is left', async () => {
  renderPage();
  await screen.findByText(/Tilikausi on vielä avoin/);

  fireEvent.mouseDown(screen.getByLabelText('Kokoluokka'));
  fireEvent.click(within(screen.getByRole('listbox')).getByText('Mikroyritys'));
  fireEvent.click(screen.getByLabelText('Lyhennetty tase'));
  fireEvent.click(saveButton());

  expect(await screen.findByRole('status')).toHaveTextContent('Tallennettu');
  expect(lastSaved()).toMatchObject({ sizeClass: 'MICRO', abridgedBalanceSheet: true, grossResult: false });
  expect(screen.getByText('Tilinpäätöksessä ei ole puutteita.')).toBeInTheDocument();
  expect(saveButton()).toBeDisabled();
});

test('edits the notes, the personnel as a number', async () => {
  renderPage();
  await screen.findByText(/Tilikausi on vielä avoin/);
  tab('Liitetiedot');

  expect(screen.getAllByText('Pakollinen').length).toBeGreaterThan(0);
  expect(screen.getByText(/Lasketaan kirjanpidosta/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Poikkeukselliset tuotot ja kulut'), {
    target: { value: 'Kertaluonteinen myyntivoitto.' },
  });
  fireEvent.change(screen.getByLabelText(/Henkilöstön keskimääräinen lukumäärä/), {
    target: { value: '2,25' },
  });
  expect(screen.getByText('Anna luku, enintään yksi desimaali.')).toBeInTheDocument();
  expect(saveButton()).toBeDisabled();

  fireEvent.change(screen.getByLabelText(/Henkilöstön keskimääräinen lukumäärä/), {
    target: { value: '2,5' },
  });
  fireEvent.click(saveButton());
  await screen.findByRole('status');
  expect(lastSaved().notes).toEqual({
    ACCOUNTING_PRINCIPLES: 'Pienyrityssäännökset.',
    EXCEPTIONAL_ITEMS: 'Kertaluonteinen myyntivoitto.',
    AVERAGE_PERSONNEL: 2.5,
  });
});

test('adds signatories in order', async () => {
  renderPage();
  await screen.findByText(/Tilikausi on vielä avoin/);
  tab('Allekirjoitukset');
  expect(screen.getByText('Ei allekirjoittajia.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Lisää allekirjoittaja' }));
  fireEvent.change(screen.getAllByLabelText('Nimi')[0], { target: { value: 'Matti Meikäläinen' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lisää allekirjoittaja' }));
  fireEvent.change(screen.getAllByLabelText('Nimi')[1], { target: { value: 'Maija Meikäläinen' } });
  fireEvent.mouseDown(screen.getAllByLabelText('Asema')[1]);
  fireEvent.click(within(screen.getByRole('listbox')).getByText('Toimitusjohtaja'));
  fireEvent.click(screen.getAllByRole('button', { name: 'Siirrä ylös' })[1]);
  fireEvent.change(screen.getByLabelText('Päivämäärä'), { target: { value: '2027-03-15' } });

  fireEvent.click(saveButton());
  await screen.findByRole('status');
  expect(lastSaved()).toMatchObject({
    signingDate: '2027-03-15',
    signatories: [
      { name: 'Maija Meikäläinen', role: 'CEO' },
      { name: 'Matti Meikäläinen', role: 'BOARD_CHAIR' },
    ],
  });
});

test('shows the statements as they would be printed', async () => {
  renderPage();
  await screen.findByText(/Tilikausi on vielä avoin/);
  tab('Laskelmat');

  const income = await screen.findByRole('table', { name: 'Tuloslaskelma' });
  const revenue = within(income).getByText('Liikevaihto').closest('tr') as HTMLElement;
  expect(within(revenue).getByText(/3\s000,00\s€/)).toBeInTheDocument();
  expect(within(revenue).getByText(/1\s000,00\s€/)).toBeInTheDocument();
  expect(within(income).getByText('01.01.2026 – 31.12.2026')).toBeInTheDocument();
  const balance = screen.getByRole('table', { name: 'Tase' });
  expect(within(balance).getByText('Vastaavaa yhteensä')).toBeInTheDocument();
  // A balance sheet is at a date.
  expect(within(balance).getByText('31.12.2026')).toBeInTheDocument();
  expect(within(balance).getByText('31.12.2025')).toBeInTheDocument();
  expect(screen.getByText('Pienyrityssäännökset.')).toBeInTheDocument();
  expect(financialStatementsApi.document).toHaveBeenCalledWith('st-1');
});

test('is read-only for someone below accountant', async () => {
  renderPage('LEDGER');
  await screen.findByText(/Tilikausi on vielä avoin/);
  expect(screen.queryByRole('button', { name: 'Tallenna' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Poista luonnos' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Lyhennetty tase')).toBeDisabled();
  expect(screen.getByText(/vaatii kirjanpitäjän oikeudet/)).toBeInTheDocument();
});

test('is read-only once final', async () => {
  jest
    .mocked(financialStatementsApi.get)
    .mockResolvedValue({ ...STATEMENT, status: 'FINAL', problems: [], finalizedAt: '2027-03-01T10:00:00Z' });
  renderPage();
  expect(await screen.findByText('Valmis')).toBeInTheDocument();
  expect(screen.getByText('Tilinpäätös on valmis, eikä sitä voi enää muuttaa.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tallenna' })).not.toBeInTheDocument();
  expect(screen.getByLabelText('Lyhennetty tase')).toBeDisabled();
});

test('deletes a draft after asking, and goes back to the list', async () => {
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  jest.mocked(financialStatementsApi.remove).mockResolvedValue(undefined);
  renderPage();
  await screen.findByText(/Tilikausi on vielä avoin/);
  fireEvent.click(screen.getByRole('button', { name: 'Poista luonnos' }));
  expect(await screen.findByText('statement list')).toBeInTheDocument();
  expect(financialStatementsApi.remove).toHaveBeenCalledWith('st-1');
});

test('shows a save the server refused', async () => {
  jest.mocked(financialStatementsApi.update).mockRejectedValue(new Error('Validation failed'));
  renderPage();
  await screen.findByText(/Tilikausi on vielä avoin/);
  fireEvent.click(screen.getByLabelText('Lyhennetty tase'));
  fireEvent.click(saveButton());
  await waitFor(() => expect(screen.getByText('Validation failed')).toBeInTheDocument());
  expect(saveButton()).toBeEnabled();
});

describe('the Viimeistely tab', () => {
  const READY: FinancialStatement = {
    ...STATEMENT,
    fiscalYear: { ...STATEMENT.fiscalYear, status: 'CLOSED' },
    signatories: [{ name: 'Maija', role: 'BOARD_CHAIR' }],
    notes: { ACCOUNTING_PRINCIPLES: 'PMA', AVERAGE_PERSONNEL: 1 },
    problems: [],
  };
  const FINAL: FinancialStatement = {
    ...READY,
    status: 'FINAL',
    finalizedAt: '2027-03-01T10:00:00Z',
    pdfFile: { id: 'file-pdf', name: 'Tilinpäätös Esimerkki Oy 2026-01-01–2026-12-31.pdf', size: 34000 },
  };
  const finalizeButton = () => screen.getByRole('button', { name: 'Viimeistele tilinpäätös' });

  beforeEach(() => {
    jest.mocked(filesApi.content).mockResolvedValue(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    // The PDF engine can't run under Jest: a one-page document stands in.
    const pdf: PdfDocumentHandle = {
      pageCount: 1,
      pageSize: jest.fn().mockResolvedValue({ width: 595, height: 842 }),
      renderPage: jest.fn(() => ({ done: Promise.resolve(), cancel: jest.fn() })),
      destroy: jest.fn(),
    };
    jest.mocked(openPdf).mockResolvedValue(pdf);
  });

  test('finalizes a draft with nothing missing, after asking', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    jest.mocked(financialStatementsApi.get).mockResolvedValue(READY);
    jest.mocked(financialStatementsApi.finalize).mockResolvedValue(FINAL);
    renderPage();
    await screen.findByText('Tilinpäätöksessä ei ole puutteita.');
    tab('Viimeistely');
    fireEvent.click(finalizeButton());

    expect(await screen.findByText('Valmis')).toBeInTheDocument();
    expect(financialStatementsApi.finalize).toHaveBeenCalledWith('st-1');
    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/jäädytetään/));
    expect(screen.getByRole('button', { name: 'Lataa PDF' })).toBeInTheDocument();
  });

  test('is not offered while something is missing or unsaved', async () => {
    renderPage();
    await screen.findByText(/Tilikausi on vielä avoin/);
    tab('Viimeistely');
    expect(finalizeButton()).toBeDisabled();
    expect(screen.getByText('Korjaa puutteet ennen viimeistelyä.')).toBeInTheDocument();
  });

  test('waits for unsaved changes to be saved', async () => {
    jest.mocked(financialStatementsApi.get).mockResolvedValue(READY);
    renderPage();
    await screen.findByText('Tilinpäätöksessä ei ole puutteita.');
    fireEvent.click(screen.getByLabelText('Lyhennetty tase'));
    tab('Viimeistely');
    expect(finalizeButton()).toBeDisabled();
    expect(screen.getByText('Tallenna muutokset ennen viimeistelyä.')).toBeInTheDocument();
  });

  test('shows the PDF of a final statement and returns it to a draft', async () => {
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    jest.mocked(financialStatementsApi.get).mockResolvedValue(FINAL);
    jest.mocked(financialStatementsApi.unfinalize).mockResolvedValue(READY);
    renderPage();
    await screen.findByText('Valmis');
    tab('Viimeistely');
    expect(await screen.findByText(FINAL.pdfFile!.name)).toBeInTheDocument();
    expect(filesApi.content).toHaveBeenCalledWith('file-pdf');

    fireEvent.click(screen.getByRole('button', { name: 'Palauta luonnokseksi' }));
    expect(await screen.findByText('Luonnos')).toBeInTheDocument();
    expect(financialStatementsApi.unfinalize).toHaveBeenCalledWith('st-1');
  });

  test('lets someone below accountant read the PDF but not change anything', async () => {
    jest.mocked(financialStatementsApi.get).mockResolvedValue(FINAL);
    renderPage('VIEWER');
    await screen.findByText('Valmis');
    tab('Viimeistely');
    expect(screen.getByRole('button', { name: 'Lataa PDF' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Palauta luonnokseksi' })).not.toBeInTheDocument();
  });
});

describe('confirmation and the digital statement', () => {
  const FINAL_STATEMENT: FinancialStatement = {
    ...STATEMENT,
    status: 'FINAL',
    fiscalYear: { ...STATEMENT.fiscalYear, status: 'CLOSED' },
    problems: [],
    finalizedAt: '2027-03-01T10:00:00Z',
    pdfFile: { id: 'file-pdf', name: 'Tilinpäätös.pdf', size: 34000 },
    digitalStatementAvailable: true,
  };
  const CONFIRMED: FinancialStatement = {
    ...FINAL_STATEMENT,
    confirmedOn: '2027-04-20',
    profitDecision: 'Voitto siirretään voittovaroihin.',
  };

  beforeEach(() => {
    jest.mocked(filesApi.content).mockResolvedValue(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
    jest.mocked(openPdf).mockResolvedValue({
      pageCount: 1,
      pageSize: jest.fn().mockResolvedValue({ width: 595, height: 842 }),
      renderPage: jest.fn(() => ({ done: Promise.resolve(), cancel: jest.fn() })),
      destroy: jest.fn(),
    });
  });

  test('records the confirmation of a final statement', async () => {
    jest.mocked(financialStatementsApi.get).mockResolvedValue(FINAL_STATEMENT);
    jest.mocked(financialStatementsApi.confirm).mockResolvedValue(CONFIRMED);
    renderPage();
    await screen.findByText('Valmis');
    tab('Viimeistely');
    expect(screen.getByText('Kirjaa ensin tilinpäätöksen vahvistaminen.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Luo digitaalinen tilinpäätös' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Vahvistamispäivä'), { target: { value: '2027-04-20' } });
    fireEvent.change(screen.getByLabelText('Päätös tilikauden tuloksen käsittelystä'), {
      target: { value: 'Voitto siirretään voittovaroihin.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tallenna vahvistus' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Luo digitaalinen tilinpäätös' })).toBeEnabled(),
    );
    expect(financialStatementsApi.confirm).toHaveBeenCalledWith('st-1', {
      confirmedOn: '2027-04-20',
      profitDecision: 'Voitto siirretään voittovaroihin.',
    });
  });

  test('makes the digital statement and offers it for download, with the filing deadline', async () => {
    jest.mocked(financialStatementsApi.get).mockResolvedValue(CONFIRMED);
    jest.mocked(financialStatementsApi.generateIxbrl).mockResolvedValue({
      ...CONFIRMED,
      ixbrlFile: { id: 'file-ixbrl', name: 'Tilinpäätös.xhtml', size: 20000 },
    });
    renderPage();
    await screen.findByText('Valmis');
    tab('Viimeistely');
    expect(screen.getByText(/31\.08\.2027/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Luo digitaalinen tilinpäätös' }));
    expect(await screen.findByRole('button', { name: 'Lataa digitaalinen tilinpäätös' })).toBeInTheDocument();
    expect(financialStatementsApi.generateIxbrl).toHaveBeenCalledWith('st-1');
    expect(screen.getByRole('button', { name: 'Luo uudelleen' })).toBeInTheDocument();
  });

  test('says when no digital statement can be made for the fiscal year yet', async () => {
    jest.mocked(financialStatementsApi.get).mockResolvedValue({ ...CONFIRMED, digitalStatementAvailable: false });
    renderPage();
    await screen.findByText('Valmis');
    tab('Viimeistely');
    expect(screen.getByText(/ei voi vielä tehdä tälle tilikaudelle/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Luo digitaalinen tilinpäätös' })).not.toBeInTheDocument();
  });

  test('shows the confirmation read-only below accountant', async () => {
    jest.mocked(financialStatementsApi.get).mockResolvedValue(CONFIRMED);
    renderPage('VIEWER');
    await screen.findByText('Valmis');
    tab('Viimeistely');
    expect(screen.getByLabelText('Vahvistamispäivä')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Tallenna vahvistus' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Luo digitaalinen tilinpäätös' })).not.toBeInTheDocument();
  });
});
