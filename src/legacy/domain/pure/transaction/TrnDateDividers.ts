import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { nn, toInt32 } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import { type BigDecimal } from '@ivy/java/math';
import type { LocalDate } from '@ivy/java/time';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import type { Account } from '@ivy/legacy/datamodel/Account';
import {
  toImmutableLegacyTags,
  toLegacyDomain as transactionToLegacyDomain,
} from '@ivy/legacy/datamodel/temp/TransactionExt';
import { toEpochSeconds } from '@ivy/legacy/utils/DateExt';
import { TransactionHistoryDateDivider } from '@ivy/wallet/domain/data/TransactionHistoryDateDivider';
import type { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { ExchangeTrnArgument, exchangeInBaseCurrency } from '@ivy/wallet/domain/pure/exchange/ExchangeTrns';
import { LegacyFoldTransactions, sumTrns } from '@ivy/wallet/domain/pure/transaction/FoldTransactions';
import { LegacyTrnFunctions, expenses, incomes } from '@ivy/wallet/domain/pure/transaction/TrnFunctions';
import { toLocalDate, zone } from '@ivy/core/time/clock';

/** @Pure */
export function transactionsWithDateDividers(
  transactions: readonly Transaction[],
  baseCurrencyCode: string,
  accountRepository: AccountRepository,
  /** @SideEffect */
  getAccount: (accountId: UUID) => Effect.Effect<Account | null>,
  /** @SideEffect */
  exchange: (data: ExchangeData, amount: BigDecimal) => Effect.Effect<Option.Option<BigDecimal>>,
  /** @SideEffect */
  getTags: (tagIds: readonly TagId[]) => Effect.Effect<readonly Tag[]> = () => Effect.succeed([]),
): Effect.Effect<TransactionHistoryItem[]> {
  return Effect.gen(function* () {
    if (transactions.length === 0) return [];
    const transactionsMapper = new TransactionMapper(accountRepository);
    const out: TransactionHistoryItem[] = [];
    for (const [date, transactionsForDate] of sortedDateGroups(transactions, (it) =>
      it.time.atZone(zone()).toLocalDate(),
    )) {
      const arg = ExchangeTrnArgument({
        baseCurrency: baseCurrencyCode,
        getAccount: getAccount,
        exchange: exchange,
      });

      // Required to be interoperable with [TransactionHistoryItem]
      // with(transactionsMapper) {
      const legacyTransactionsForDate: LegacyTransaction[] = [];
      for (const it of transactionsForDate) {
        legacyTransactionsForDate.push(
          transactionToLegacyDomain(
            transactionsMapper.toEntity(it),
            toImmutableLegacyTags(yield* getTags(it.tags)), // tags
          ),
        );
      }
      // }
      out.push(
        TransactionHistoryDateDivider({
          date: nn(date),
          income: (yield* sumTrns<ExchangeTrnArgument>(
            incomes(transactionsForDate),
            exchangeInBaseCurrency,
            arg,
          )).toDouble(),
          expenses: (yield* sumTrns<ExchangeTrnArgument>(
            expenses(transactionsForDate),
            exchangeInBaseCurrency,
            arg,
          )).toDouble(),
        }),
        ...legacyTransactionsForDate,
      );
    }
    return out;
  });
}

/**
 * @deprecated Uses legacy Transaction
 *
 * NOTE(port): domain pass D3 — the `withDateDividers(exchangeRatesLogic, settingsDao, accountDao)` wrappers moved to
 * their caller (`src/features/transactions/logic/loadTransactionsScreen.ts`, over the plain exchange helper).
 */
export const LegacyTrnDateDividers = {
  /** @Pure */
  transactionsWithDateDividers(
    transactions: readonly LegacyTransaction[],
    baseCurrencyCode: string,

    /** @SideEffect */
    getAccount: (accountId: UUID) => Effect.Effect<Account | null>,
    /** @SideEffect */
    exchange: (data: ExchangeData, amount: BigDecimal) => Effect.Effect<Option.Option<BigDecimal>>,
  ): Effect.Effect<TransactionHistoryItem[]> {
    return Effect.gen(function* () {
      if (transactions.length === 0) return [];

      const out: TransactionHistoryItem[] = [];
      for (const [date, transactionsForDate] of sortedDateGroups(transactions, (it) =>
        it.dateTime != null ? toLocalDate(it.dateTime) : null,
      )) {
        const arg = ExchangeTrnArgument({
          baseCurrency: baseCurrencyCode,
          getAccount: getAccount,
          exchange: exchange,
        });

        out.push(
          TransactionHistoryDateDivider({
            date: nn(date),
            income: (yield* LegacyFoldTransactions.sumTrns<ExchangeTrnArgument>(
              LegacyTrnFunctions.incomes(transactionsForDate),
              exchangeInBaseCurrency,
              arg,
            )).toDouble(),
            expenses: (yield* LegacyFoldTransactions.sumTrns<ExchangeTrnArgument>(
              LegacyTrnFunctions.expenses(transactionsForDate),
              exchangeInBaseCurrency,
              arg,
            )).toDouble(),
          }),
          ...transactionsForDate,
        );
      }
      return out;
    });
  },
};

/**
 * `.groupBy { date }.filterKeys { it != null }.toSortedMap { date1, date2 -> … }`
 * NOTE(port): js-joda `LocalDate`s aren't value-equal Map keys, so groups are keyed by `toString()`
 * (insertion order kept like Kotlin's `LinkedHashMap`). The `TreeMap` comparator is ported verbatim,
 * including the Long -> Int truncation of the seconds difference; keys comparing as 0 collapse into the
 * last group like `TreeMap.put` does.
 */
function sortedDateGroups<T>(items: readonly T[], dateOf: (it: T) => LocalDate | null): [LocalDate | null, T[]][] {
  const groups = new Map<string, [LocalDate | null, T[]]>();
  for (const it of items) {
    const date = dateOf(it);
    const key = date == null ? 'null' : date.toString();
    let group = groups.get(key);
    if (group === undefined) {
      group = [date, []];
      groups.set(key, group);
    }
    group[1].push(it);
  }
  const comparator = (date1: LocalDate | null, date2: LocalDate | null): number => {
    if (date1 == null || date2 == null) return 0; // this case shouldn't happen
    return toInt32(toEpochSeconds(date2.atStartOfDay()) - toEpochSeconds(date1.atStartOfDay()));
  };
  // TreeMap insertion (keys that compare equal replace the value of the existing key)
  const sorted: [LocalDate | null, T[]][] = [];
  for (const [date, list] of groups.values()) {
    if (date == null) continue; // filterKeys { it != null }
    let lo = 0;
    let hi = sorted.length;
    let replaced = false;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const c = comparator(date, sorted[mid][0]);
      if (c < 0) hi = mid;
      else if (c > 0) lo = mid + 1;
      else {
        sorted[mid] = [sorted[mid][0], list];
        replaced = true;
        break;
      }
    }
    if (!replaced) sorted.splice(lo, 0, [date, list]);
  }
  return sorted;
}
