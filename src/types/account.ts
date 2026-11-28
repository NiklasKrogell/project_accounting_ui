// Mirrors the backend account API (see prisma/models/accounting.prisma and
// the account controller's serializeAccount).

// Income statement classes come first, in the order of the statutory layout
// (PMA 1753/2015, Annex I); see src/lib/incomeStatementScheme.ts. The balance
// sheet classes are the lettered sections of Annex V; see
// src/lib/balanceSheetScheme.ts.
export type AccountMainClass =
  | 'REVENUE'
  | 'CHANGE_IN_FINISHED_GOODS_INVENTORIES'
  | 'PRODUCTION_FOR_OWN_USE'
  | 'OTHER_OPERATING_INCOME'
  | 'MATERIALS_AND_SERVICES'
  | 'PERSONNEL_EXPENSES'
  | 'DEPRECIATION'
  | 'OTHER_OPERATING_EXPENSES'
  | 'FINANCIAL_INCOME_AND_EXPENSES'
  | 'APPROPRIATIONS'
  | 'INCOME_TAXES'
  | 'OTHER_DIRECT_TAXES'
  | 'FIXED_ASSETS'
  | 'CURRENT_ASSETS'
  | 'EQUITY'
  | 'ACCUMULATED_APPROPRIATIONS'
  | 'PROVISIONS'
  | 'LIABILITIES';

// Lettered sub-items of the statutory income statement layout. A group may be
// classified as one that belongs to its main class.
export type IncomeStatementSubItem =
  | 'PURCHASES'
  | 'CHANGE_IN_INVENTORIES'
  | 'EXTERNAL_SERVICES'
  | 'WAGES_AND_SALARIES'
  | 'PENSION_EXPENSES'
  | 'OTHER_SOCIAL_SECURITY_EXPENSES'
  | 'PLANNED_DEPRECIATION'
  | 'IMPAIRMENT_OF_FIXED_ASSETS'
  | 'EXCEPTIONAL_IMPAIRMENT_OF_CURRENT_ASSETS'
  | 'INCOME_FROM_GROUP_UNDERTAKINGS'
  | 'INCOME_FROM_PARTICIPATING_INTERESTS'
  | 'INCOME_FROM_OTHER_FIXED_ASSET_INVESTMENTS'
  | 'INCOME_FROM_OTHER_FIXED_ASSET_INVESTMENTS_GROUP_UNDERTAKINGS'
  | 'OTHER_INTEREST_AND_FINANCIAL_INCOME'
  | 'OTHER_INTEREST_AND_FINANCIAL_INCOME_GROUP_UNDERTAKINGS'
  | 'IMPAIRMENT_OF_FIXED_ASSET_INVESTMENTS'
  | 'IMPAIRMENT_OF_CURRENT_ASSET_SECURITIES'
  | 'INTEREST_AND_OTHER_FINANCIAL_EXPENSES'
  | 'INTEREST_AND_OTHER_FINANCIAL_EXPENSES_GROUP_UNDERTAKINGS'
  | 'CHANGE_IN_DEPRECIATION_DIFFERENCE'
  | 'CHANGE_IN_TAX_BASED_PROVISIONS'
  | 'GROUP_CONTRIBUTION';

// Items of the statutory balance sheet layout a group may be classified as.
// Receivables and liabilities come as LONG_TERM_/SHORT_TERM_ pairs.
export type BalanceSheetItem =
  | 'DEVELOPMENT_EXPENDITURE'
  | 'INTANGIBLE_RIGHTS'
  | 'GOODWILL'
  | 'OTHER_INTANGIBLE_ASSETS'
  | 'INTANGIBLE_ADVANCE_PAYMENTS'
  | 'LAND_AND_WATERS'
  | 'BUILDINGS_AND_STRUCTURES'
  | 'MACHINERY_AND_EQUIPMENT'
  | 'OTHER_TANGIBLE_ASSETS'
  | 'TANGIBLE_ADVANCE_PAYMENTS_AND_CONSTRUCTION_IN_PROGRESS'
  | 'INVESTMENT_HOLDINGS_IN_GROUP_UNDERTAKINGS'
  | 'INVESTMENT_RECEIVABLES_FROM_GROUP_UNDERTAKINGS'
  | 'INVESTMENT_PARTICIPATING_INTERESTS'
  | 'INVESTMENT_RECEIVABLES_FROM_PARTICIPATING_INTERESTS'
  | 'INVESTMENT_OTHER_SHARES_AND_HOLDINGS'
  | 'INVESTMENT_OTHER_RECEIVABLES'
  | 'RAW_MATERIALS_AND_CONSUMABLES'
  | 'WORK_IN_PROGRESS'
  | 'FINISHED_GOODS'
  | 'OTHER_INVENTORIES'
  | 'INVENTORY_ADVANCE_PAYMENTS'
  | 'LONG_TERM_TRADE_RECEIVABLES'
  | 'LONG_TERM_RECEIVABLES_FROM_GROUP_UNDERTAKINGS'
  | 'LONG_TERM_RECEIVABLES_FROM_PARTICIPATING_INTERESTS'
  | 'LONG_TERM_LOAN_RECEIVABLES'
  | 'LONG_TERM_OTHER_RECEIVABLES'
  | 'LONG_TERM_UNPAID_SHARES'
  | 'LONG_TERM_PREPAYMENTS_AND_ACCRUED_INCOME'
  | 'SHORT_TERM_TRADE_RECEIVABLES'
  | 'SHORT_TERM_RECEIVABLES_FROM_GROUP_UNDERTAKINGS'
  | 'SHORT_TERM_RECEIVABLES_FROM_PARTICIPATING_INTERESTS'
  | 'SHORT_TERM_LOAN_RECEIVABLES'
  | 'SHORT_TERM_OTHER_RECEIVABLES'
  | 'SHORT_TERM_UNPAID_SHARES'
  | 'SHORT_TERM_PREPAYMENTS_AND_ACCRUED_INCOME'
  | 'SECURITIES_HOLDINGS_IN_GROUP_UNDERTAKINGS'
  | 'SECURITIES_OTHER_SHARES_AND_HOLDINGS'
  | 'OTHER_SECURITIES'
  | 'CASH_AND_BANK'
  | 'SHARE_CAPITAL'
  | 'SHARE_PREMIUM_RESERVE'
  | 'REVALUATION_RESERVE'
  | 'INVESTED_UNRESTRICTED_EQUITY_RESERVE'
  | 'RESERVE_FUND'
  | 'RESERVES_UNDER_ARTICLES'
  | 'FAIR_VALUE_RESERVE'
  | 'OTHER_RESERVES'
  | 'RETAINED_EARNINGS'
  | 'PROFIT_FOR_THE_FINANCIAL_YEAR'
  | 'DEPRECIATION_DIFFERENCE'
  | 'TAX_BASED_PROVISIONS'
  | 'PENSION_PROVISIONS'
  | 'TAX_PROVISIONS'
  | 'OTHER_PROVISIONS'
  | 'LONG_TERM_BONDS'
  | 'LONG_TERM_CONVERTIBLE_BONDS'
  | 'LONG_TERM_LOANS_FROM_FINANCIAL_INSTITUTIONS'
  | 'LONG_TERM_PENSION_LOANS'
  | 'LONG_TERM_ADVANCES_RECEIVED'
  | 'LONG_TERM_TRADE_PAYABLES'
  | 'LONG_TERM_BILLS_OF_EXCHANGE_PAYABLE'
  | 'LONG_TERM_LIABILITIES_TO_GROUP_UNDERTAKINGS'
  | 'LONG_TERM_LIABILITIES_TO_PARTICIPATING_INTERESTS'
  | 'LONG_TERM_OTHER_LIABILITIES'
  | 'LONG_TERM_ACCRUALS_AND_DEFERRED_INCOME'
  | 'SHORT_TERM_BONDS'
  | 'SHORT_TERM_CONVERTIBLE_BONDS'
  | 'SHORT_TERM_LOANS_FROM_FINANCIAL_INSTITUTIONS'
  | 'SHORT_TERM_PENSION_LOANS'
  | 'SHORT_TERM_ADVANCES_RECEIVED'
  | 'SHORT_TERM_TRADE_PAYABLES'
  | 'SHORT_TERM_BILLS_OF_EXCHANGE_PAYABLE'
  | 'SHORT_TERM_LIABILITIES_TO_GROUP_UNDERTAKINGS'
  | 'SHORT_TERM_LIABILITIES_TO_PARTICIPATING_INTERESTS'
  | 'SHORT_TERM_OTHER_LIABILITIES'
  | 'SHORT_TERM_ACCRUALS_AND_DEFERRED_INCOME';

export interface AccountGroupRef {
  id: string;
  name: string;
  mainClass: AccountMainClass;
  incomeStatementSubItem: IncomeStatementSubItem | null;
  balanceSheetItem: BalanceSheetItem | null;
}

export interface AccountGroup {
  id: string;
  name: string;
  mainClass: AccountMainClass;
  incomeStatementSubItem: IncomeStatementSubItem | null;
  balanceSheetItem: BalanceSheetItem | null;
  // Included by the list endpoint, omitted when the relation wasn't loaded.
  accounts?: Account[];
  createdAt: string;
  updatedAt: string;
}

// The accounts the backend posts a journal entry line's VAT to: the VAT of a
// debit line to the receivable account, of a credit line to the payable one.
// Null until the company has picked one.
export interface VatAccounts {
  vatReceivableAccountId: string | null;
  vatPayableAccountId: string | null;
}

// The account an approved purchase invoice credits its gross total to
// (Ostovelat). Null until the company has picked one; approving an invoice is
// refused without it.
export interface TradePayablesAccount {
  tradePayablesAccountId: string | null;
}

// The account a sent sales invoice debits its gross total to
// (Myyntisaamiset). Null until the company has picked one; sending an invoice
// is refused without it.
export interface TradeReceivablesAccount {
  tradeReceivablesAccountId: string | null;
}

export interface Account {
  id: string;
  // Account number is a per-company string (e.g. '1900'), not a numeric id.
  number: string;
  name: string;
  accountGroupId: string | null;
  // The VAT rate a journal entry line starts with when this account is picked
  // for it: one of VAT_RATES (src/lib/vat.ts), or null for no default. 0 is a
  // default of its own. Not applied when the company is not VAT-registered.
  defaultVatRate: number | null;
  // Omitted by the serializer when the group relation wasn't loaded.
  accountGroup?: AccountGroupRef | null;
  createdAt: string;
  updatedAt: string;
}
