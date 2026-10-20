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
import { formatAmount, formatDigits } from '@ivy/core/money/format';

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
  return records.reduce<[number, number]>(
    (value, record) => {
      const [paid, total] = value;
      if (record.interest) return value;
      const convertedAmount = record.convertedAmount ?? record.amount;
      return record.loanRecordType === LoanRecordType.INCREASE
        ? [paid, total + convertedAmount]
        : [paid + convertedAmount, total];
    },
    [0.0, loan.amount],
  );
}

function defaultAccount(accounts: readonly Account[]): Account | null {
  const lastSelectedId = prefs.getString(PrefKey.lastSelectedAccountId, null);
  if (lastSelectedId != null) return accounts.find((it) => it.id === lastSelectedId) ?? null;
  return accounts[0] ?? null;
}

const totalText = (total: number, currency: string): string =>
  total !== 0.0 ? `${formatAmount(total, currency)} ${currency}` : '';

export async function loadLoans(): Promise<LoansData> {
  const defaultCurrency = (await settings.findFirst()).currency;
  const accounts = await accountsData.findAll();
  const selectedAccount = defaultAccount(accounts);
  const baseCurrency = selectedAccount != null ? (selectedAccount.currency ?? defaultCurrency) : defaultCurrency;

  let totalOweAmount = 0.0;
  let totalOwedAmount = 0.0;
  const all: DisplayLoan[] = [];
  for (const loan of await loansData.findAll()) {
    const [amountPaid, loanTotalAmount] = amountPaidAndTotal(loan, await loanRecordsData.findAllByLoanId(loan.id));
    const percentPaid = loanTotalAmount !== 0.0 ? amountPaid / loanTotalAmount : 0.0;
    const accountCurrency =
      loan.accountId != null ? (accounts.find((it) => it.id === loan.accountId)?.currency ?? null) : null;
    const currCode = accountCurrency ?? defaultCurrency;

    if (loan.type === LoanType.BORROW) totalOweAmount += loanTotalAmount - amountPaid;
    else if (loan.type === LoanType.LEND) totalOwedAmount += loanTotalAmount - amountPaid;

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
    pendingLoans: all.filter((it) => it.percentPaid < 1.0),
    completedLoans: all.filter((it) => it.percentPaid >= 1.0),
    totalOweAmount: totalText(totalOweAmount, defaultCurrency),
    totalOwedAmount: totalText(totalOwedAmount, defaultCurrency),
  };
}
