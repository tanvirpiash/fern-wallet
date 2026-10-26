/**
 * The pie chart statistic (Kotlin `PieChartAct`, only used by the pie chart screen): income or expenses of a period
 * — or of given transactions (from the report) — per category, plus "Account transfers" when an account filter is
 * set, and the total.
 *
 * The composition (usable accounts, per-category amounts, transfers category, total) over the period's transactions
 * of the accounts (`transactionsOfAccounts`), the totals (`itemsIncomeExpense`) and the category amounts
 * (`categoriesIncomeWithAccountFilters`); the categories are the valid ones (`findAllCategories`). Amounts stay `Money`
 * (Kotlin `BigDecimal`) until the result, like Kotlin.
 *
 * NOTE: the "Account transfers" slice is shown only when transfers count as income / expenses
 * (`treatTransferAsIncExp`), i.e. when they are in the total too — Kotlin also showed it without counting it, so the
 * shares added up to more than 100%. Amounts without an exchange rate are left out (`missingCurrencies`).
 */
import * as Crypto from 'expo-crypto';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { t } from '@fern/core/i18n';
import { Money } from '@fern/core/money/decimal';
import { exchangeOrZero, missingCurrencies, type MissingRates, newRateCache } from '@fern/core/money/exchange';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { Category } from '@fern/features/categories/data/categories';
import { categoriesIncomeWithAccountFilters } from '@fern/features/categories/logic/categoryIncome';
import { ARGB_RED_LIGHT } from '@fern/core/colors';
import { loadCategories, loadAccounts } from '@fern/features/reports/logic/reportData';
import { transactionsOfAccounts } from '@fern/features/transactions/logic/history';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';
import {
  itemsIncomeExpense,
  trnCurrency,
  type IncomeExpenseTransferPair,
} from '@fern/features/transactions/logic/incomeExpense';
import type { FromToTimeRange } from '@fern/core/time/period';

export interface CategoryAmount {
  /** null = Unspecified (transactions without a category) */
  readonly category: Category | null;
  readonly amount: number;
  /** the category's transactions; only filled for given transactions (report → pie chart) */
  readonly associatedTransactions: readonly TransactionItem[];
  readonly isCategoryUnspecified: boolean;
}

export interface PieChartInput {
  readonly baseCurrency: string;
  readonly range: FromToTimeRange;
  /** INCOME or EXPENSE */
  readonly type: TransactionType;
  /** empty = every account included in the balance */
  readonly accountIdFilterList: readonly string[];
  /** transfers count as income / expenses: in the total and as the "Account transfers" slice */
  readonly treatTransferAsIncExp: boolean;
  /** the "Account transfers" slice may be shown (an account filter); only with `treatTransferAsIncExp` */
  readonly showAccountTransfersCategory: boolean;
  /** non-empty: chart these instead of the period's transactions */
  readonly existingTransactions: readonly TransactionItem[];
}

export interface PieChart {
  readonly totalAmount: number;
  /** by amount, descending; zero amounts left out */
  readonly categoryAmounts: readonly CategoryAmount[];
  /** currencies left out of the amounts (no exchange rate), sorted */
  readonly missingCurrencies: readonly string[];
}

let accountTransfersCategory: Category | null = null;

/** The "Account transfers" pseudo category (one id per app run — Kotlin's Act was a singleton). */
export function getAccountTransfersCategory(): Category {
  accountTransfersCategory ??= {
    name: t('account_transfers'),
    color: ARGB_RED_LIGHT,
    icon: 'transfer',
    orderNum: 0.0,
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };
  return accountTransfersCategory;
}

const byAmountDescending = (list: readonly CategoryAmount[]): CategoryAmount[] =>
  [...list].sort((a, b) => b.amount - a.amount);

/** The accounts whose transactions count: the filtered ones, else every account included in the balance. */
function usableAccounts(all: readonly Account[], accountIdFilterList: readonly string[]): Account[] {
  return accountIdFilterList.length === 0
    ? all.filter((it) => it.includeInBalance)
    : all.filter((it) => accountIdFilterList.includes(it.id));
}

function amountOf(type: TransactionType, incomeExpense: IncomeExpenseTransferPair): number {
  switch (type) {
    case TransactionType.INCOME:
      return incomeExpense.income.toNumber();
    case TransactionType.EXPENSE:
      return incomeExpense.expense.toNumber();
    default:
      throw new Error(`not supported transactionType - ${type}`);
  }
}

async function categoryAmounts(
  input: PieChartInput,
  transactions: readonly TransactionItem[],
  accountsUsed: readonly Account[],
): Promise<CategoryAmount[]> {
  const withAssociated = input.existingTransactions.length !== 0;
  // null = the unspecified category
  const categories: readonly (Category | null)[] = [...(await loadCategories()), null];
  const incomeOf = categoriesIncomeWithAccountFilters(transactions, accountsUsed, input.baseCurrency);
  // the chart's type of every category (any account), grouped once
  const ofType = new Map<string | null, TransactionItem[]>();
  if (withAssociated) {
    for (const it of transactions) {
      if (it.type !== input.type) continue;
      const group = ofType.get(it.categoryId);
      if (group == null) ofType.set(it.categoryId, [it]);
      else group.push(it);
    }
  }
  const amounts: CategoryAmount[] = [];
  for (const category of categories) {
    const amount = amountOf(input.type, await incomeOf(category?.id ?? null));
    if (amount === 0.0) continue;
    amounts.push({
      category,
      amount,
      associatedTransactions: withAssociated ? (ofType.get(category?.id ?? null) ?? []) : [],
      isCategoryUnspecified: category == null,
    });
  }
  return byAmountDescending(amounts);
}

/**
 * Adds "Account transfers" (transfers out for expenses, in for income) when shown, counted in the total and there are
 * any.
 */
function withAccountTransfers(
  input: PieChartInput,
  amounts: readonly CategoryAmount[],
  incomeExpense: IncomeExpenseTransferPair,
  transactions: readonly TransactionItem[],
): CategoryAmount[] {
  // Kotlin `BigDecimal ==` is `equals` (scale-sensitive)
  const noTransfers =
    incomeExpense.transferIncome.equals(Money.ZERO) && incomeExpense.transferExpense.equals(Money.ZERO);
  if (!input.showAccountTransfersCategory || !input.treatTransferAsIncExp || noTransfers) {
    return byAmountDescending(amounts);
  }

  const accountIds = new Set(input.accountIdFilterList);
  const transfers = transactions
    .filter((it) => it.type === TransactionType.TRANSFER)
    .filter((it) =>
      input.type === TransactionType.EXPENSE
        ? accountIds.has(it.accountId)
        : it.toAccountId != null && accountIds.has(it.toAccountId),
    );
  return byAmountDescending([
    ...amounts,
    {
      category: getAccountTransfersCategory(),
      amount:
        input.type === TransactionType.INCOME
          ? incomeExpense.transferIncome.toNumber()
          : incomeExpense.transferExpense.toNumber(),
      associatedTransactions: transfers,
      isCategoryUnspecified: true,
    },
  ]);
}

/**
 * The currencies the chart left out (no exchange rate): of its type's transactions, and of the transfers when they
 * count (out for expenses, in for income), as `itemsIncomeExpense` converts them.
 */
async function chartMissingCurrencies(
  input: PieChartInput,
  transactions: readonly TransactionItem[],
  accountsUsed: readonly Account[],
): Promise<string[]> {
  const missing: MissingRates = new Set();
  const rates = newRateCache();
  const hasAccount = (id: string | null) => accountsUsed.some((it) => it.id === id);
  const note = (accountId: string, amount: number) =>
    exchangeOrZero(
      { baseCurrency: input.baseCurrency, fromCurrency: trnCurrency(accountId, accountsUsed, input.baseCurrency) },
      Money.of(amount),
      missing,
      rates,
    );
  for (const t of transactions) {
    if (t.type === input.type) {
      await note(t.accountId, t.amount);
    } else if (t.type === TransactionType.TRANSFER && input.treatTransferAsIncExp) {
      if (input.type === TransactionType.EXPENSE && hasAccount(t.accountId)) await note(t.accountId, t.amount);
      if (input.type === TransactionType.INCOME && hasAccount(t.toAccountId)) {
        await note(t.toAccountId ?? t.accountId, t.toAmount);
      }
    }
  }
  return missingCurrencies(missing);
}

function totalAmount(input: PieChartInput, incomeExpense: IncomeExpenseTransferPair): Money {
  switch (input.type) {
    case TransactionType.INCOME:
      return incomeExpense.income.plus(input.treatTransferAsIncExp ? incomeExpense.transferIncome : Money.ZERO);
    case TransactionType.EXPENSE:
      return incomeExpense.expense.plus(input.treatTransferAsIncExp ? incomeExpense.transferExpense : Money.ZERO);
    default:
      return Money.ZERO;
  }
}

export async function loadPieChart(input: PieChartInput): Promise<PieChart> {
  const accountsUsed = usableAccounts(await loadAccounts(), input.accountIdFilterList);

  let transactions = input.existingTransactions;
  if (transactions.length === 0) {
    transactions = await transactionsOfAccounts(input.range, new Set(accountsUsed.map((it) => it.id)));
  }

  const incomeExpense = await itemsIncomeExpense(transactions, accountsUsed, input.baseCurrency);
  const amounts = withAccountTransfers(
    input,
    await categoryAmounts(input, transactions, accountsUsed),
    incomeExpense,
    transactions,
  );
  return {
    totalAmount: totalAmount(input, incomeExpense).toNumber(),
    categoryAmounts: amounts,
    missingCurrencies: await chartMissingCurrencies(input, transactions, accountsUsed),
  };
}
