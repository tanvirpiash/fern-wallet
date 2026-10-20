/**
 * The pie chart statistic (Kotlin `PieChartAct`, only used by the pie chart screen): income or expenses of a period
 * — or of given transactions (from the report) — per category, plus "Account transfers" when an account filter is
 * set, and the total.
 *
 * Ported: the composition (usable accounts, per-category amounts, transfers category, total). Shared legacy logic
 * via `runLegacy`: `AccountsAct`, `TrnsWithRangeAndAccFiltersAct`, `LegacyCalcTrnsIncomeExpenseAct`,
 * `LegacyCategoryIncomeWithAccountFiltersAct`, `CategoryRepository` (through `loadCategories`).
 * Amounts stay `BigDecimal` until the result, like Kotlin.
 */
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { t } from '@ivy/core/i18n';
import { runLegacy } from '@ivy/core/legacy';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { RedLight } from '@ivy/design/l0_system/Colors';
import { legacyService, loadCategories, loadLegacyAccounts } from '@ivy/features/reports/logic/legacy';
import { BigDecimal } from '@ivy/java/math';
import { UUID } from '@ivy/kotlin/UUID';
import type { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { LegacyCategoryIncomeWithAccountFiltersAct } from '@ivy/wallet/domain/action/category/CategoryIncomeWithAccountFiltersAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { TrnsWithRangeAndAccFiltersAct } from '@ivy/wallet/domain/action/transaction/TrnsWithRangeAndAccFiltersAct';
import { filterExcluded } from '@ivy/wallet/domain/pure/account/AccountFunctions';
import type { IncomeExpenseTransferPair } from '@ivy/wallet/domain/pure/data/IncomeExpenseTransferPair';

export interface CategoryAmount {
  /** null = Unspecified (transactions without a category) */
  readonly category: Category | null;
  readonly amount: number;
  /** the category's transactions; only filled for given transactions (report → pie chart) */
  readonly associatedTransactions: readonly Transaction[];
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
  readonly existingTransactions: readonly Transaction[];
}

export interface PieChart {
  readonly totalAmount: number;
  /** by amount, descending; zero amounts left out */
  readonly categoryAmounts: readonly CategoryAmount[];
}

let accountTransfersCategory: Category | null = null;

/** The "Account transfers" pseudo category (one id per app run — Kotlin's Act was a singleton). */
export function getAccountTransfersCategory(): Category {
  accountTransfersCategory ??= Category({
    name: NotBlankTrimmedString.unsafe(t('account_transfers')),
    color: ColorInt(RedLight.toArgb()),
    icon: IconAsset.unsafe('transfer'),
    id: CategoryId(UUID.randomUUID()),
    orderNum: 0.0,
  });
  return accountTransfersCategory;
}

const byAmountDescending = (list: readonly CategoryAmount[]): CategoryAmount[] =>
  [...list].sort((a, b) => b.amount - a.amount);

/** The accounts whose transactions count: the filtered ones, else every account included in the balance. */
function usableAccounts(all: readonly Account[], accountIdFilterList: readonly string[]): Account[] {
  return accountIdFilterList.length === 0
    ? filterExcluded(all)
    : all.filter((it) => accountIdFilterList.includes(it.id));
}

function amountOf(type: TransactionType, incomeExpense: IncomeExpenseTransferPair): number {
  switch (type) {
    case TransactionType.INCOME:
      return incomeExpense.income.toDouble();
    case TransactionType.EXPENSE:
      return incomeExpense.expense.toDouble();
    default:
      throw new Error(`not supported transactionType - ${type}`);
  }
}

async function categoryAmounts(
  input: PieChartInput,
  transactions: readonly Transaction[],
  accountsUsed: readonly Account[],
): Promise<CategoryAmount[]> {
  const act = await legacyService(LegacyCategoryIncomeWithAccountFiltersAct.Tag);
  const withAssociated = input.existingTransactions.length !== 0;
  // null = the unspecified category
  const categories: readonly (Category | null)[] = [...(await loadCategories()), null];
  const amounts: CategoryAmount[] = [];
  for (const category of categories) {
    const incomeExpense = await runLegacy(
      act.invoke(
        LegacyCategoryIncomeWithAccountFiltersAct.Input({
          transactions,
          accountFilterList: accountsUsed,
          category,
          baseCurrency: input.baseCurrency,
        }),
      ),
    );
    const amount = amountOf(input.type, incomeExpense);
    if (amount === 0.0) continue;
    amounts.push({
      category,
      amount,
      associatedTransactions: withAssociated
        ? transactions.filter((it) => it.type === input.type && it.categoryId === (category?.id.value ?? null))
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
  transactions: readonly Transaction[],
): CategoryAmount[] {
  // Kotlin `BigDecimal ==` is `equals` (scale-sensitive)
  const noTransfers =
    incomeExpense.transferIncome.equals(BigDecimal.ZERO) && incomeExpense.transferExpense.equals(BigDecimal.ZERO);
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
          ? incomeExpense.transferIncome.toDouble()
          : incomeExpense.transferExpense.toDouble(),
      associatedTransactions: transfers,
      isCategoryUnspecified: true,
    },
  ]);
}

function totalAmount(input: PieChartInput, incomeExpense: IncomeExpenseTransferPair): BigDecimal {
  switch (input.type) {
    case TransactionType.INCOME:
      return incomeExpense.income.plus(input.treatTransferAsIncExp ? incomeExpense.transferIncome : BigDecimal.ZERO);
    case TransactionType.EXPENSE:
      return incomeExpense.expense.plus(input.treatTransferAsIncExp ? incomeExpense.transferExpense : BigDecimal.ZERO);
    default:
      return BigDecimal.ZERO;
  }
}

export async function loadPieChart(input: PieChartInput): Promise<PieChart> {
  const accountsUsed = usableAccounts(await loadLegacyAccounts(), input.accountIdFilterList);

  let transactions = input.existingTransactions;
  if (transactions.length === 0) {
    const act = await legacyService(TrnsWithRangeAndAccFiltersAct.Tag);
    transactions = await runLegacy(
      act.invoke(
        TrnsWithRangeAndAccFiltersAct.Input({
          range: input.range,
          accountIdFilterSet: new Set(accountsUsed.map((it) => it.id)),
        }),
      ),
    );
  }

  const calcAct = await legacyService(LegacyCalcTrnsIncomeExpenseAct.Tag);
  const incomeExpense = await runLegacy(
    calcAct.invoke(
      LegacyCalcTrnsIncomeExpenseAct.Input({ transactions, accounts: accountsUsed, baseCurrency: input.baseCurrency }),
    ),
  );
  const amounts = withAccountTransfers(
    input,
    await categoryAmounts(input, transactions, accountsUsed),
    incomeExpense,
    transactions,
  );
  return { totalAmount: totalAmount(input, incomeExpense).toDouble(), categoryAmounts: amounts };
}
