/**
 * The pie chart statistic (Kotlin `PieChartAct`, only used by the pie chart screen): income or expenses of a period
 * — or of given transactions (from the report) — per category, plus "Account transfers" when an account filter is
 * set, and the total.
 *
 * The composition (usable accounts, per-category amounts, transfers category, total) over the period's transactions
 * of the accounts (`transactionsOfAccounts`), the totals (`itemsIncomeExpense`) and the category amounts
 * (`categoryIncomeWithAccountFilters`); the categories are the valid ones (`findAllCategories`). Amounts stay `Money`
 * (Kotlin `BigDecimal`) until the result, like Kotlin.
 */
import { TransactionType } from '@ivy/features/transactions/data/transactions';
import { t } from '@ivy/core/i18n';
import { Money } from '@ivy/core/money/decimal';
import type { Account } from '@ivy/features/accounts/data/accounts';
import type { Category } from '@ivy/features/categories/data/categories';
import { categoryIncomeWithAccountFilters } from '@ivy/features/categories/logic/categoryIncome';
import { RedLight } from '@ivy/design/l0_system/Colors';
import { loadCategories, loadAccounts } from '@ivy/features/reports/logic/legacy';
import { transactionsOfAccounts } from '@ivy/features/transactions/logic/history';
import type { TransactionItem } from '@ivy/features/transactions/logic/transactionItem';
import { itemsIncomeExpense, type IncomeExpenseTransferPair } from '@ivy/features/transactions/logic/incomeExpense';
import { UUID } from '@ivy/kotlin/UUID';
import type { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';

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
  readonly treatTransferAsIncExp: boolean;
  readonly showAccountTransfersCategory: boolean;
  /** non-empty: chart these instead of the period's transactions */
  readonly existingTransactions: readonly TransactionItem[];
}

export interface PieChart {
  readonly totalAmount: number;
  /** by amount, descending; zero amounts left out */
  readonly categoryAmounts: readonly CategoryAmount[];
}

let accountTransfersCategory: Category | null = null;

/** The "Account transfers" pseudo category (one id per app run — Kotlin's Act was a singleton). */
export function getAccountTransfersCategory(): Category {
  accountTransfersCategory ??= {
    name: t('account_transfers'),
    color: RedLight.toArgb(),
    icon: 'transfer',
    orderNum: 0.0,
    isSynced: false,
    isDeleted: false,
    id: UUID.randomUUID(),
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
  const amounts: CategoryAmount[] = [];
  for (const category of categories) {
    const incomeExpense = await categoryIncomeWithAccountFilters(
      transactions,
      accountsUsed,
      category?.id ?? null,
      input.baseCurrency,
    );
    const amount = amountOf(input.type, incomeExpense);
    if (amount === 0.0) continue;
    amounts.push({
      category,
      amount,
      associatedTransactions: withAssociated
        ? transactions.filter((it) => it.type === input.type && it.categoryId === (category?.id ?? null))
        : [],
      isCategoryUnspecified: category == null,
    });
  }
  return byAmountDescending(amounts);
}

/** Adds "Account transfers" (transfers out for expenses, in for income) when shown and there are any. */
function withAccountTransfers(
  input: PieChartInput,
  amounts: readonly CategoryAmount[],
  incomeExpense: IncomeExpenseTransferPair,
  transactions: readonly TransactionItem[],
): CategoryAmount[] {
  // Kotlin `BigDecimal ==` is `equals` (scale-sensitive)
  const noTransfers =
    incomeExpense.transferIncome.equals(Money.ZERO) && incomeExpense.transferExpense.equals(Money.ZERO);
  if (!input.showAccountTransfersCategory || noTransfers) return byAmountDescending(amounts);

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
  return { totalAmount: totalAmount(input, incomeExpense).toNumber(), categoryAmounts: amounts };
}
