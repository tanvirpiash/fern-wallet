import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { nn, toInt32 } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import { type BigDecimal, toBigDecimal } from '@ivy/java/math';
import type { LocalDate } from '@ivy/java/time';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import { convertToLocal } from '@ivy/base/time/TimeConversionExt';
import type { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import type { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { AccountRepository } from '@ivy/data/repository/AccountRepository';
import type { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { then } from '@ivy/frp/Composition';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLegacyDomain as accountToLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';
import {
  toImmutableLegacyTags,
  toLegacyDomain as transactionToLegacyDomain,
} from '@ivy/legacy/datamodel/temp/TransactionExt';
import { toEpochSeconds } from '@ivy/legacy/utils/DateExt';
import { TransactionHistoryDateDivider } from '@ivy/wallet/domain/data/TransactionHistoryDateDivider';
import type { ExchangeRatesLogic } from '@ivy/wallet/domain/deprecated/logic/currency/ExchangeRatesLogic';
import type { ExchangeData } from '@ivy/wallet/domain/pure/exchange/Exchange';
import { ExchangeTrnArgument, exchangeInBaseCurrency } from '@ivy/wallet/domain/pure/exchange/ExchangeTrns';
import { LegacyFoldTransactions, sumTrns } from '@ivy/wallet/domain/pure/transaction/FoldTransactions';
import { LegacyTrnFunctions, expenses, incomes } from '@ivy/wallet/domain/pure/transaction/TrnFunctions';

/** @deprecated Migrate to actions */
export function withDateDividers(
  self: readonly Transaction[],
  exchangeRatesLogic: ExchangeRatesLogic,
  settingsDao: SettingsDao,
  accountDao: AccountDao,
  tagRepository: TagRepository,
  accountRepository: AccountRepository,
): Effect.Effect<TransactionHistoryItem[]> {
  return Effect.gen(function* () {
    return yield* transactionsWithDateDividers(
      self, // transactions
      (yield* settingsDao.findFirst()).currency, // baseCurrencyCode
      accountRepository,
      then(
        (id: UUID) => accountDao.findById(id),
        (it) => (it != null ? accountToLegacyDomain(it) : null),
      ), // getAccount
      (data, amount) =>
        Effect.gen(function* () {
          return Option.fromNullishOr(
            toBigDecimal(
              yield* exchangeRatesLogic.convertAmount(
                data.baseCurrency, // baseCurrency
                amount.toDouble(), // amount
                Option.getOrNull(data.fromCurrency) ?? '', // fromCurrency
                data.toCurrency, // toCurrency
              ),
            ),
          );
        }), // exchange
      (tagsIds) => tagRepository.findByIds(tagsIds), // getTags
    );
  });
}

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
      convertToLocal(it.time).toLocalDate(),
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

/** @deprecated Uses legacy Transaction */
export const LegacyTrnDateDividers = {
  /** @deprecated Migrate to actions */
  withDateDividers(
    self: readonly LegacyTransaction[],
    exchangeRatesLogic: ExchangeRatesLogic,
    settingsDao: SettingsDao,
    accountDao: AccountDao,
    timeConverter: TimeConverter,
  ): Effect.Effect<TransactionHistoryItem[]> {
    return Effect.gen(function* () {
      return yield* LegacyTrnDateDividers.transactionsWithDateDividers(
        self, // transactions
        (yield* settingsDao.findFirst()).currency, // baseCurrencyCode
        timeConverter,
        then(
          (id: UUID) => accountDao.findById(id),
          (it) => (it != null ? accountToLegacyDomain(it) : null),
        ), // getAccount
        (data, amount) =>
          Effect.gen(function* () {
            return Option.fromNullishOr(
              toBigDecimal(
                yield* exchangeRatesLogic.convertAmount(
                  data.baseCurrency, // baseCurrency
                  amount.toDouble(), // amount
                  Option.getOrNull(data.fromCurrency) ?? '', // fromCurrency
                  data.toCurrency, // toCurrency
                ),
              ),
            );
          }), // exchange
      );
    });
  },

  /** @Pure */
  transactionsWithDateDividers(
    transactions: readonly LegacyTransaction[],
    baseCurrencyCode: string,
    timeConverter: TimeConverter,

    /** @SideEffect */
    getAccount: (accountId: UUID) => Effect.Effect<Account | null>,
    /** @SideEffect */
    exchange: (data: ExchangeData, amount: BigDecimal) => Effect.Effect<Option.Option<BigDecimal>>,
  ): Effect.Effect<TransactionHistoryItem[]> {
    return Effect.gen(function* () {
      if (transactions.length === 0) return [];

      const out: TransactionHistoryItem[] = [];
      for (const [date, transactionsForDate] of sortedDateGroups(transactions, (it) =>
        it.dateTime != null ? timeConverter.toLocalDate(it.dateTime) : null,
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
