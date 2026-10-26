/**
 * The Loan details screen's data (Kotlin `LoanDetailsViewModel.load`): the loan, its account, its records (with
 * account, currencies and whether each has a transaction), the paid / interest / total amounts and whether the loan
 * has its main transaction.
 */
import { exactSum } from '@fern/core/money/decimal';
import { missingCurrencies, type MissingRates } from '@fern/core/money/exchange';
import * as accountsData from '@fern/features/accounts/data/accounts';
import type { Account } from '@fern/features/accounts/data/accounts';
import * as settings from '@fern/features/settings/data/settings';
import * as transactions from '@fern/features/transactions/data/transactions';
import * as loansData from '../data/loans';
import type { Loan } from '../data/loans';
import * as loanRecordsData from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import { recordsInLoanCurrency } from './loanList';

/** A record as listed (Kotlin `DisplayLoanRecord`). */
export interface DisplayLoanRecord {
  readonly loanRecord: LoanRecord;
  readonly account: Account | null;
  /** the record account's currency (else the base currency) */
  readonly loanRecordCurrencyCode: string;
  /** the loan account's currency (else the base currency) */
  readonly loanCurrencyCode: string;
  /** whether the record has a transaction */
  readonly loanRecordTransaction: boolean;
}

export interface LoanDetailsData {
  /** the loan account's currency, else the base currency */
  readonly baseCurrency: string;
  /** null when there's no such loan (e.g. just deleted) */
  readonly loan: Loan | null;
  readonly displayLoanRecords: readonly DisplayLoanRecord[];
  readonly loanTotalAmount: number;
  readonly amountPaid: number;
  /** interest paid */
  readonly loanAmountPaid: number;
  readonly accounts: readonly Account[];
  readonly selectedLoanAccount: Account | null;
  /** whether the loan has its main transaction */
  readonly createLoanTransaction: boolean;
  /** currencies of records left out of the amounts (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

export interface LoanAmounts {
  readonly amountPaid: number;
  readonly loanInterestAmountPaid: number;
  readonly loanTotalAmount: number;
}

/**
 * Paid = decreases that aren't interest, interest = decreases marked as interest, total = the loan's amount + every
 * increase. Records count with their amount in the loan's currency (`convertedAmount`) when they have one.
 */
export function loanAmounts(loanAmount: number, records: readonly LoanRecord[]): LoanAmounts {
  // decimal sums (no 0.9999999999999999 paid of 1.00)
  const paid: number[] = [];
  const interest: number[] = [];
  const total: number[] = [loanAmount];
  for (const record of records) {
    const convertedAmount = record.convertedAmount ?? record.amount;
    if (record.loanRecordType === LoanRecordType.INCREASE) total.push(convertedAmount);
    else if (!record.interest) paid.push(convertedAmount);
    else interest.push(convertedAmount);
  }
  return { amountPaid: exactSum(paid), loanInterestAmountPaid: exactSum(interest), loanTotalAmount: exactSum(total) };
}

export async function loadLoanDetails(loanId: string): Promise<LoanDetailsData> {
  const defaultCurrency = (await settings.findFirst()).currency;
  const accounts = await accountsData.findAll();
  const loan = await loansData.findById(loanId);

  const selectedLoanAccount = loan != null ? (accounts.find((it) => loan.accountId === it.id) ?? null) : null;
  const baseCurrency =
    selectedLoanAccount != null ? (selectedLoanAccount.currency ?? defaultCurrency) : defaultCurrency;

  const records = await loanRecordsData.findAllByLoanId(loanId);
  const withTransaction = await transactions.findLoanRecordTransactions(records.map((it) => it.id));
  const displayLoanRecords: DisplayLoanRecord[] = [];
  for (const record of records) {
    const account = record.accountId != null ? (accounts.find((it) => it.id === record.accountId) ?? null) : null;
    displayLoanRecords.push({
      loanRecord: record,
      account,
      loanRecordTransaction: withTransaction.has(record.id),
      loanRecordCurrencyCode: account?.currency ?? defaultCurrency,
      loanCurrencyCode: selectedLoanAccount?.currency ?? defaultCurrency,
    });
  }

  const missing: MissingRates = new Set();
  const amounts = loanAmounts(
    loan?.amount ?? 0.0,
    await recordsInLoanCurrency(records, baseCurrency, accounts, defaultCurrency, missing),
  );
  const associatedTransaction = loan != null ? await transactions.findLoanTransaction(loan.id) : null;

  return {
    baseCurrency,
    loan,
    displayLoanRecords,
    loanTotalAmount: amounts.loanTotalAmount,
    amountPaid: amounts.amountPaid,
    loanAmountPaid: amounts.loanInterestAmountPaid,
    accounts,
    selectedLoanAccount,
    createLoanTransaction: associatedTransaction != null,
    missingCurrencies: missingCurrencies(missing),
  };
}
