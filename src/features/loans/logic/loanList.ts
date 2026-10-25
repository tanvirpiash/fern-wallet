/**
 * The Loans screen's data (Kotlin `LoanViewModel.start`): every loan with how much of it is paid, split into pending
 * and completed, the "you owe" / "you're owed" totals, the accounts and the preselected account for a new loan.
 */
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import * as accountsData from '@ivy/features/accounts/data/accounts';
import type { Account } from '@ivy/features/accounts/data/accounts';
import * as settings from '@ivy/features/settings/data/settings';
import * as loansData from '../data/loans';
import { LoanType, type Loan } from '../data/loans';
import * as loanRecordsData from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import { exactSum } from '@ivy/core/money/decimal';
import { displaysAsZero, formatAmount, formatDigits } from '@ivy/core/money/format';
import { amountInBaseCurrency } from '@ivy/features/exchange-rates/logic/exchangeRates';

/** A loan as listed (Kotlin `DisplayLoan`). */
export interface DisplayLoan {
  readonly loan: Loan;
  /** the loan's amount + every increase */
  readonly loanTotalAmount: number;
  /** every decrease except interest */
  readonly amountPaid: number;
  /** the loan account's currency (else the base currency) */
  readonly currencyCode: string | null;
  readonly formattedDisplayText: string;
  /** `amountPaid / loanTotalAmount` (0 when the total is 0) */
  readonly percentPaid: number;
}

export interface LoansData {
  /** the preselected account's currency, else the base currency (what a new loan starts with) */
  readonly baseCurrency: string;
  readonly accounts: readonly Account[];
  /** the last selected account (`last_selected_account_id`), else the first account */
  readonly selectedAccount: Account | null;
  readonly pendingLoans: readonly DisplayLoan[];
  readonly completedLoans: readonly DisplayLoan[];
  /** formatted "amount CUR"; '' when 0 */
  readonly totalOweAmount: string;
  readonly totalOwedAmount: string;
}

/**
 * Total paid and total amount of a loan including its records (Kotlin `calculateAmountPaidAndTotalAmount`):
 * interest records don't count; decreases pay the loan off, increases raise its total.
 */
export function amountPaidAndTotal(loan: Loan, records: readonly LoanRecord[]): [number, number] {
  // decimal sums: 0.7 + 0.2 + 0.1 must pay off 1.00 (doubles give 0.9999999999999999 → never "completed")
  const paid: number[] = [];
  const total: number[] = [loan.amount];
  for (const record of records) {
    if (record.interest) continue;
    const convertedAmount = record.convertedAmount ?? record.amount;
    if (record.loanRecordType === LoanRecordType.INCREASE) total.push(convertedAmount);
    else paid.push(convertedAmount);
  }
  return [exactSum(paid), exactSum(total)];
}

function defaultAccount(accounts: readonly Account[]): Account | null {
  const lastSelectedId = prefs.getString(PrefKey.lastSelectedAccountId, null);
  if (lastSelectedId != null) return accounts.find((it) => it.id === lastSelectedId) ?? null;
  return accounts[0] ?? null;
}

const totalText = (total: number, currency: string): string =>
  !displaysAsZero(total, currency) ? `${formatAmount(total, currency)} ${currency}` : '';

/** Paid off: 100 % paid, or what's left shows as zero (converted records 50.004 + 49.995 of 100); a 0 loan is pending. */
function isPaidOff(it: DisplayLoan): boolean {
  if (it.percentPaid >= 1.0) return true;
  return (
    it.loanTotalAmount !== 0 && displaysAsZero(exactSum([it.loanTotalAmount, -it.amountPaid]), it.currencyCode ?? '')
  );
}

export async function loadLoans(): Promise<LoansData> {
  const defaultCurrency = (await settings.findFirst()).currency;
  const accounts = await accountsData.findAll();
  const selectedAccount = defaultAccount(accounts);
  const baseCurrency = selectedAccount != null ? (selectedAccount.currency ?? defaultCurrency) : defaultCurrency;

  // what's left of each loan in the base currency (Kotlin summed the loans' own currencies as if they were the base
  // currency, and an overpaid loan lowered the others' total)
  const owe: number[] = [];
  const owed: number[] = [];
  const all: DisplayLoan[] = [];
  for (const loan of await loansData.findAll()) {
    const [amountPaid, loanTotalAmount] = amountPaidAndTotal(loan, await loanRecordsData.findAllByLoanId(loan.id));
    const percentPaid = loanTotalAmount !== 0.0 ? amountPaid / loanTotalAmount : 0.0;
    const accountCurrency =
      loan.accountId != null ? (accounts.find((it) => it.id === loan.accountId)?.currency ?? null) : null;
    const currCode = accountCurrency ?? defaultCurrency;

    const left = Math.max(0, exactSum([loanTotalAmount, -amountPaid]));
    const leftInBase = await amountInBaseCurrency(left, currCode, defaultCurrency);
    if (loan.type === LoanType.BORROW) owe.push(leftInBase);
    else if (loan.type === LoanType.LEND) owed.push(leftInBase);

    all.push({
      loan,
      loanTotalAmount,
      amountPaid,
      currencyCode: currCode,
      formattedDisplayText: `${formatAmount(amountPaid, currCode)} ${currCode} / ${formatAmount(
        loanTotalAmount,
        currCode,
      )} ${currCode} (${formatDigits(percentPaid * 100, 2)}%)`,
      percentPaid,
    });
  }

  return {
    baseCurrency,
    accounts,
    selectedAccount,
    pendingLoans: all.filter((it) => !isPaidOff(it)),
    completedLoans: all.filter(isPaidOff),
    totalOweAmount: totalText(exactSum(owe), defaultCurrency),
    totalOwedAmount: totalText(exactSum(owed), defaultCurrency),
  };
}
