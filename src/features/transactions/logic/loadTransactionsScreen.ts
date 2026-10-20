/**
 * What the account / category detail screen shows for a period (Kotlin `TransactionsViewModel.start` and its
 * `initFor*` branches): header numbers, the period's history with date dividers, upcoming and overdue planned
 * payments. The stats, history grouping and planned-payment queries are the shared legacy domain logic
 * (`WalletAccountLogic`, `WalletCategoryLogic`, `*Act`), called through `runLegacy` until the domain pass ports them.
 */
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import { t } from '@ivy/core/i18n';
import { prefs, PrefKey } from '@ivy/core/storage/prefs';
import { AccountId } from '@ivy/data/model/Account';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { RedLight } from '@ivy/design/l0_system/Colors';
import { toBigDecimal } from '@ivy/java/math';
import { UUID } from '@ivy/kotlin/UUID';
import { toCloseTimeRange, type FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { toRange, type TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import { toImmutableLegacyTags, toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { AccTrnsAct } from '@ivy/wallet/domain/action/account/AccTrnsAct';
import { CalcAccBalanceAct } from '@ivy/wallet/domain/action/account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '@ivy/wallet/domain/action/account/CalcAccIncomeExpenseAct';
import { ExchangeAct } from '@ivy/wallet/domain/action/exchange/ExchangeAct';
import { LegacyCalcTrnsIncomeExpenseAct } from '@ivy/wallet/domain/action/transaction/CalcTrnsIncomeExpenseAct';
import { LegacyTrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';
import { WalletCategoryLogic } from '@ivy/wallet/domain/deprecated/logic/WalletCategoryLogic';
import { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { findAll as findAllAccounts, findById as findAccountById } from '@ivy/features/accounts/data/accounts';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';

/** The screen's arguments (`TransactionsScreen` route params). */
export interface TransactionsTarget {
  readonly accountId: UUID | null;
  readonly categoryId: UUID | null;
  readonly unspecifiedCategory: boolean | null;
  readonly accountIdFilterList: readonly UUID[];
  /** a fixed transaction list (opened from Reports) */
  readonly transactions: readonly Transaction[];
}

/** A section of planned payments: the list and its totals. */
export interface DueTotals {
  readonly trns: readonly Transaction[];
  readonly income: number;
  readonly expenses: number;
}

export interface TransactionsData {
  readonly baseCurrency: string;
  /** the account's currency (base currency for everything else) */
  readonly currency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly LegacyAccount[];
  readonly account: LegacyAccount | null;
  readonly category: Category | null;
  readonly balance: number;
  /** the account balance in the base currency (accounts in another currency only) */
  readonly balanceBaseCurrency: number | null;
  readonly income: number;
  readonly expenses: number;
  /** opened with a fixed transaction list: the period can't change */
  readonly initWithTransactions: boolean;
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly history: readonly TransactionHistoryItem[];
  readonly upcoming: DueTotals;
  readonly overdue: DueTotals;
}

interface Common {
  readonly baseCurrency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly LegacyAccount[];
  readonly treatTransfersAsIncomeExpense: boolean;
  readonly range: FromToTimeRange;
}

type Detail = Omit<TransactionsData, keyof Omit<Common, 'range'> | 'currency'> & { readonly currency?: string };

const NO_DUE: DueTotals = { trns: [], income: 0, expenses: 0 };

/** Which `initFor*` branch the Kotlin `start(screen)` takes. */
export type TransactionsMode =
  | { readonly kind: 'account'; readonly accountId: UUID }
  | { readonly kind: 'category'; readonly categoryId: UUID }
  | { readonly kind: 'categoryWithTransactions'; readonly categoryId: UUID }
  | { readonly kind: 'accountTransfers' }
  | { readonly kind: 'unspecified' };

export function transactionsMode(target: TransactionsTarget): TransactionsMode {
  const { accountId, categoryId, transactions, unspecifiedCategory } = target;
  if (accountId != null) return { kind: 'account', accountId };
  if (categoryId != null && transactions.length === 0) return { kind: 'category', categoryId };
  // unspecifiedCategory == false is explicitly checked to accommodate for a temp AccountTransfers Category during
  // Reports Screen
  if (categoryId != null && transactions.length > 0 && unspecifiedCategory === false) {
    return { kind: 'categoryWithTransactions', categoryId };
  }
  if (unspecifiedCategory === true && transactions.length > 0) return { kind: 'accountTransfers' };
  if (unspecifiedCategory === true) return { kind: 'unspecified' };
  throw new Error('no id provided');
}

export async function loadTransactionsScreen(
  target: TransactionsTarget,
  period: TimePeriod,
  startDayOfMonth: number,
): Promise<TransactionsData> {
  const mode = transactionsMode(target);
  const baseCurrency = (await findSettings()).currency;
  const common: Common = {
    baseCurrency,
    categories: await runLegacy(CategoryRepository.Tag.use((it) => it.findAll())),
    accounts: await findAllAccounts(),
    treatTransfersAsIncomeExpense: prefs.getBoolean(PrefKey.transfersAsIncomeExpense, false),
    range: await periodRange(period, startDayOfMonth),
  };

  let detail: Detail;
  switch (mode.kind) {
    case 'account':
      detail = await forAccount(common, mode.accountId);
      break;
    case 'category':
      detail = await forCategory(common, mode.categoryId, target.accountIdFilterList, null);
      break;
    case 'categoryWithTransactions':
      detail = await forCategory(common, mode.categoryId, target.accountIdFilterList, target.transactions);
      break;
    case 'accountTransfers':
      detail = await forAccountTransfers(common, target.accountIdFilterList, target.transactions);
      break;
    case 'unspecified':
      detail = await forUnspecified(common);
      break;
  }
  return {
    baseCurrency,
    categories: common.categories,
    accounts: common.accounts,
    treatTransfersAsIncomeExpense: common.treatTransfersAsIncomeExpense,
    ...detail,
    currency: detail.currency ?? baseCurrency,
  };
}

function periodRange(period: TimePeriod, startDayOfMonth: number): Promise<FromToTimeRange> {
  return runLegacy(
    Effect.gen(function* () {
      const converter = yield* TimeConverter.Tag;
      const provider = yield* TimeProvider.Tag;
      return toRange(period, startDayOfMonth, converter, provider);
    }),
  );
}

const accountLogic = <A>(f: (logic: WalletAccountLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(WalletAccountLogic.Tag.use(f));

const categoryLogic = <A>(f: (logic: WalletCategoryLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(WalletCategoryLogic.Tag.use(f));

/** Kotlin `initForAccount`. */
async function forAccount(common: Common, accountId: UUID): Promise<Detail> {
  const { baseCurrency, range } = common;
  const initialAccount = await findAccountById(accountId);
  if (initialAccount == null) throw new Error('account not found');
  const currency = isNotNullOrBlank(initialAccount.currency) ? initialAccount.currency : baseCurrency;

  const account = await runLegacy(AccountRepository.Tag.use((it) => it.findById(AccountId(accountId))));
  if (account == null) throw new Error('account not found');

  const balance = (
    await runLegacy(CalcAccBalanceAct.Tag.use((act) => act.invoke(CalcAccBalanceAct.Input({ account }))))
  ).balance.toDouble();
  let balanceBaseCurrency: number | null = null;
  if (baseCurrency !== currency) {
    const exchanged = await runLegacy(
      ExchangeAct.Tag.use((act) =>
        act.invoke(
          ExchangeAct.Input({
            data: ExchangeData({ baseCurrency, fromCurrency: Option.fromNullishOr(currency) }),
            amount: toBigDecimal(balance),
          }),
        ),
      ),
    );
    balanceBaseCurrency = Option.getOrNull(exchanged)?.toDouble() ?? null;
  }

  const { incomeExpensePair } = await runLegacy(
    CalcAccIncomeExpenseAct.Tag.use((act) =>
      act.invoke(
        CalcAccIncomeExpenseAct.Input({
          account,
          range: toCloseTimeRange(range),
          includeTransfersInCalc: common.treatTransfersAsIncomeExpense,
        }),
      ),
    ),
  );

  const history = await runLegacy(
    Effect.gen(function* () {
      const accTrnsAct = yield* AccTrnsAct.Tag;
      const tagRepository = yield* TagRepository.Tag;
      const mapper = yield* TransactionMapper.Tag;
      const trnsWithDateDivsAct = yield* LegacyTrnsWithDateDivsAct.Tag;
      const trns = yield* accTrnsAct.invoke(
        AccTrnsAct.Input({ accountId: initialAccount.id, range: toCloseTimeRange(range) }),
      );
      const transactions: Transaction[] = [];
      for (const trn of trns) {
        const tags = toImmutableLegacyTags(yield* tagRepository.findByIds(trn.tags));
        transactions.push(toLegacyDomain(mapper.toEntity(trn), tags));
      }
      return yield* trnsWithDateDivsAct.invoke(LegacyTrnsWithDateDivsAct.Input({ baseCurrency, transactions }));
    }),
  );

  const toLegacy = (list: readonly DomainTransaction[]) =>
    runLegacy(TransactionMapper.Tag.useSync((mapper) => list.map((it) => toLegacyDomain(mapper.toEntity(it)))));

  return {
    account: initialAccount,
    category: null,
    currency,
    balance,
    balanceBaseCurrency,
    income: incomeExpensePair.income.toDouble(),
    expenses: incomeExpensePair.expense.toDouble(),
    initWithTransactions: false,
    history,
    upcoming: {
      income: await accountLogic((it) => it.calculateUpcomingIncome(initialAccount, range)),
      expenses: await accountLogic((it) => it.calculateUpcomingExpenses(initialAccount, range)),
      trns: await toLegacy(await accountLogic((it) => it.upcoming(initialAccount, range))),
    },
    overdue: {
      income: await accountLogic((it) => it.calculateOverdueIncome(initialAccount, range)),
      expenses: await accountLogic((it) => it.calculateOverdueExpenses(initialAccount, range)),
      trns: await toLegacy(await accountLogic((it) => it.overdue(initialAccount, range))),
    },
  };
}

/**
 * Kotlin `initForCategory` (`transactions == null`) and `initForCategoryWithTransactions` (a fixed list from
 * Reports: stats and history from that list, transfers left out).
 */
async function forCategory(
  common: Common,
  categoryId: UUID,
  accountFilterList: readonly UUID[],
  transactions: readonly Transaction[] | null,
): Promise<Detail> {
  const { range } = common;
  const accountFilterSet: ReadonlySet<UUID> = new Set(accountFilterList);
  const category = await runLegacy(CategoryRepository.Tag.use((it) => it.findById(CategoryId(categoryId))));
  if (category == null) throw new Error('category not found');

  let balance: number;
  let income: number;
  let expenses: number;
  let history: TransactionHistoryItem[];
  if (transactions == null) {
    balance = await categoryLogic((it) => it.calculateCategoryBalance(category, range, accountFilterSet));
    income = await categoryLogic((it) => it.calculateCategoryIncome(category, range, accountFilterSet));
    expenses = await categoryLogic((it) => it.calculateCategoryExpenses(category, range, accountFilterSet));
    history = await categoryLogic((it) =>
      it.historyByCategoryAccountWithDateDividers(category, range, new Set(accountFilterList)),
    );
  } else {
    const trans = transactions.filter((it) => it.type !== TransactionType.TRANSFER && it.categoryId === categoryId);
    const incomeTrans = transactions.filter((it) => it.categoryId === categoryId && it.type === TransactionType.INCOME);
    const expenseTrans = transactions.filter(
      (it) => it.categoryId === categoryId && it.type === TransactionType.EXPENSE,
    );
    balance = await categoryLogic((it) => it.calculateCategoryBalance(category, range, accountFilterSet, trans));
    income = await categoryLogic((it) => it.calculateCategoryIncome(incomeTrans, accountFilterSet));
    expenses = await categoryLogic((it) => it.calculateCategoryExpenses(expenseTrans, accountFilterSet));
    history = await categoryLogic((it) =>
      it.historyByCategoryAccountWithDateDividers(category, range, new Set(accountFilterList), trans),
    );
  }

  return {
    account: null,
    category,
    balance,
    balanceBaseCurrency: null,
    income,
    expenses,
    initWithTransactions: transactions != null,
    history,
    upcoming: {
      income: await categoryLogic((it) => it.calculateUpcomingIncomeByCategory(category, range)),
      expenses: await categoryLogic((it) => it.calculateUpcomingExpensesByCategory(category, range)),
      trns: await categoryLogic((it) => it.upcomingByCategoryLegacy(category, range)),
    },
    overdue: {
      income: await categoryLogic((it) => it.calculateOverdueIncomeByCategory(category, range)),
      expenses: await categoryLogic((it) => it.calculateOverdueExpensesByCategory(category, range)),
      trns: await categoryLogic((it) => it.overdueByCategoryLegacy(category, range)),
    },
  };
}

/** Kotlin `initForUnspecifiedCategory`. */
async function forUnspecified(common: Common): Promise<Detail> {
  const { range } = common;
  return {
    account: null,
    category: null,
    balance: await categoryLogic((it) => it.calculateUnspecifiedBalance(range)),
    balanceBaseCurrency: null,
    income: await categoryLogic((it) => it.calculateUnspecifiedIncome(range)),
    expenses: await categoryLogic((it) => it.calculateUnspecifiedExpenses(range)),
    initWithTransactions: false,
    history: await categoryLogic((it) => it.historyUnspecified(range)),
    upcoming: {
      income: await categoryLogic((it) => it.calculateUpcomingIncomeUnspecified(range)),
      expenses: await categoryLogic((it) => it.calculateUpcomingExpensesUnspecified(range)),
      trns: await categoryLogic((it) => it.upcomingUnspecifiedLegacy(range)),
    },
    overdue: {
      income: await categoryLogic((it) => it.calculateOverdueIncomeUnspecified(range)),
      expenses: await categoryLogic((it) => it.calculateOverdueExpensesUnspecified(range)),
      trns: await categoryLogic((it) => it.overdueUnspecifiedLegacy(range)),
    },
  };
}

/** The temporary "Account Transfers" category Reports opens (a new random id every time, like Kotlin). */
export function accountTransfersCategory(): Category {
  return Category({
    name: NotBlankTrimmedString.unsafe(t('account_transfers')),
    color: ColorInt(RedLight.toArgb()),
    icon: IconAsset.unsafe('transfer'),
    id: CategoryId(UUID.randomUUID()),
    orderNum: 0.0,
  });
}

/** The transfers without a category from or to one of the filtered accounts. */
export function accountTransfers(
  transactions: readonly Transaction[],
  accountFilterList: readonly UUID[],
): Transaction[] {
  const accountFilterIdSet = new Set(accountFilterList);
  return transactions.filter(
    (it) =>
      it.categoryId == null &&
      (accountFilterIdSet.has(it.accountId) || (it.toAccountId != null && accountFilterIdSet.has(it.toAccountId))) &&
      it.type === TransactionType.TRANSFER,
  );
}

/**
 * Kotlin `initForAccountTransfersCategory`: income/expenses from the filtered accounts' transfers; the history shows
 * the whole list (Kotlin quirk, kept). No upcoming / overdue sections.
 */
async function forAccountTransfers(
  common: Common,
  accountFilterList: readonly UUID[],
  transactions: readonly Transaction[],
): Promise<Detail> {
  const { baseCurrency } = common;
  const trans = accountTransfers(transactions, accountFilterList);
  const accounts = accountFilterList.flatMap((accId) => common.accounts.find((it) => it.id === accId) ?? []);
  const historyIncomeExpense = await runLegacy(
    LegacyCalcTrnsIncomeExpenseAct.Tag.use((act) =>
      act.invoke(LegacyCalcTrnsIncomeExpenseAct.Input({ transactions: trans, accounts, baseCurrency })),
    ),
  );
  const income = historyIncomeExpense.transferIncome.toDouble();
  const expenses = historyIncomeExpense.transferExpense.toDouble();
  return {
    account: null,
    category: accountTransfersCategory(),
    balance: income - expenses,
    balanceBaseCurrency: null,
    income,
    expenses,
    initWithTransactions: true,
    history: await runLegacy(
      LegacyTrnsWithDateDivsAct.Tag.use((act) =>
        act.invoke(LegacyTrnsWithDateDivsAct.Input({ baseCurrency, transactions })),
      ),
    ),
    upcoming: NO_DUE,
    overdue: NO_DUE,
  };
}
