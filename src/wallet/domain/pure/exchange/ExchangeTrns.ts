import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { Transaction } from '@ivy/data/model/Transaction';
import { getAccountId, getValue } from '@ivy/data/temp/migration/TempMigrationUtils';
import { BigDecimal } from '@ivy/java/math';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { accountCurrency } from '../account/AccountFunctions';
import { LegacyTrnFunctions, trnCurrency as trnCurrencyOf } from '../transaction/TrnFunctions';
import { ExchangeData } from './Exchange';

export type ExchangeEffect = (data: ExchangeData, amount: BigDecimal) => Effect.Effect<Option.Option<BigDecimal>>;

export interface ExchangeTrnArgument {
  readonly baseCurrency: string;
  // @SideEffect
  readonly getAccount: (accountId: UUID) => Effect.Effect<Account | null>;
  // @SideEffect
  readonly exchange: ExchangeEffect;
}

export function ExchangeTrnArgument(p: ExchangeTrnArgument): ExchangeTrnArgument {
  return p;
}

/**
 * NOTE(port): Kotlin overloads on `com.ivy.data.model.Transaction` vs the legacy `com.ivy.base.legacy.Transaction`
 * are dispatched at runtime: the new model is a tagged union (`Income` / `Expense` / `Transfer`).
 */
function isLegacyTransaction(transaction: Transaction | LegacyTransaction): transaction is LegacyTransaction {
  const tag = (transaction as { readonly _tag?: unknown })._tag;
  return !(tag === 'Income' || tag === 'Expense' || tag === 'Transfer');
}

// @Pure
export function exchangeInBaseCurrency(transaction: Transaction, arg: ExchangeTrnArgument): Effect.Effect<BigDecimal>;
/** @deprecated Uses legacy Transaction */
export function exchangeInBaseCurrency(transaction: LegacyTransaction, arg: ExchangeTrnArgument): Effect.Effect<BigDecimal>;
export function exchangeInBaseCurrency(
  transaction: Transaction,
  baseCurrency: string,
  accounts: readonly Account[],

  // @SideEffect
  exchange: ExchangeEffect,
): Effect.Effect<BigDecimal>;
export function exchangeInBaseCurrency(
  transaction: Transaction | LegacyTransaction,
  argOrBaseCurrency: ExchangeTrnArgument | string,
  accounts?: readonly Account[],
  exchange?: ExchangeEffect,
): Effect.Effect<BigDecimal> {
  if (typeof argOrBaseCurrency === 'string') {
    // fun exchangeInBaseCurrency(transaction, baseCurrency, accounts, exchange)
    const baseCurrency = argOrBaseCurrency;
    return exchangeInCurrency(
      transaction as Transaction,
      baseCurrency,
      accounts as readonly Account[],
      baseCurrency,
      exchange as ExchangeEffect,
    );
  }
  const arg = argOrBaseCurrency;
  if (isLegacyTransaction(transaction)) {
    // @Deprecated("Uses legacy Transaction")
    return Effect.gen(function* () {
      const account = yield* arg.getAccount(transaction.accountId);
      const fromCurrency = Option.fromNullishOr(account != null ? accountCurrency(account, arg.baseCurrency) : null);

      return yield* exchangeInCurrency(
        transaction,
        arg.baseCurrency,
        fromCurrency,
        arg.baseCurrency,
        arg.exchange,
      );
    });
  }
  return Effect.gen(function* () {
    const account = yield* arg.getAccount(getAccountId(transaction));
    const fromCurrency = Option.fromNullishOr(account != null ? accountCurrency(account, arg.baseCurrency) : null);

    return yield* exchangeInCurrency(
      transaction,
      arg.baseCurrency,
      fromCurrency,
      arg.baseCurrency,
      arg.exchange,
    );
  });
}

// @Pure
export function exchangeInCurrency(
  transaction: Transaction,
  baseCurrency: string,
  accounts: readonly Account[],
  toCurrency: string,

  // @SideEffect
  exchange: ExchangeEffect,
): Effect.Effect<BigDecimal>;
export function exchangeInCurrency(
  transaction: Transaction,
  baseCurrency: string,
  trnCurrency: Option.Option<string>,
  toCurrency: string,

  // @SideEffect
  exchange: ExchangeEffect,
): Effect.Effect<BigDecimal>;
/** @deprecated Uses legacy Transaction */
export function exchangeInCurrency(
  transaction: LegacyTransaction,
  baseCurrency: string,
  trnCurrency: Option.Option<string>,
  toCurrency: string,

  // @SideEffect
  exchange: ExchangeEffect,
): Effect.Effect<BigDecimal>;
export function exchangeInCurrency(
  transaction: Transaction | LegacyTransaction,
  baseCurrency: string,
  accountsOrTrnCurrency: readonly Account[] | Option.Option<string>,
  toCurrency: string,
  exchange: ExchangeEffect,
): Effect.Effect<BigDecimal> {
  return Effect.gen(function* () {
    if (!Option.isOption(accountsOrTrnCurrency)) {
      // exchangeInCurrency(transaction: Transaction, baseCurrency, accounts: List<Account>, toCurrency, exchange)
      const accounts = accountsOrTrnCurrency;
      const trn = transaction as Transaction;
      return (
        Option.getOrNull(
          yield* exchange(
            ExchangeData({
              baseCurrency: baseCurrency,
              fromCurrency: trnCurrencyOf(trn, accounts, baseCurrency),
              toCurrency: toCurrency,
            }),
            getValue(trn),
          ),
        ) ?? BigDecimal.ZERO
      );
    }
    const trnCurrency = accountsOrTrnCurrency;
    if (isLegacyTransaction(transaction)) {
      // @Deprecated("Uses legacy Transaction")
      return (
        Option.getOrNull(
          yield* exchange(
            ExchangeData({
              baseCurrency: baseCurrency,
              fromCurrency: trnCurrency,
              toCurrency: toCurrency,
            }),
            transaction.amount,
          ),
        ) ?? BigDecimal.ZERO
      );
    }
    return (
      Option.getOrNull(
        yield* exchange(
          ExchangeData({
            baseCurrency: baseCurrency,
            fromCurrency: trnCurrency,
            toCurrency: toCurrency,
          }),
          getValue(transaction),
        ),
      ) ?? BigDecimal.ZERO
    );
  });
}

/** @deprecated Uses legacy Transaction */
export const LegacyExchangeTrns = {
  // @Pure
  exchangeInBaseCurrency(
    transaction: LegacyTransaction,
    baseCurrency: string,
    accounts: readonly Account[],

    // @SideEffect
    exchange: ExchangeEffect,
  ): Effect.Effect<BigDecimal> {
    return LegacyExchangeTrns.exchangeInCurrency(
      transaction,
      baseCurrency,
      accounts,
      baseCurrency,
      exchange,
    );
  },

  // @Pure
  exchangeInCurrency(
    transaction: LegacyTransaction,
    baseCurrency: string,
    accounts: readonly Account[],
    toCurrency: string,

    // @SideEffect
    exchange: ExchangeEffect,
  ): Effect.Effect<BigDecimal> {
    return Effect.gen(function* () {
      return (
        Option.getOrNull(
          yield* exchange(
            ExchangeData({
              baseCurrency: baseCurrency,
              fromCurrency: LegacyTrnFunctions.trnCurrency(transaction, accounts, baseCurrency),
              toCurrency: toCurrency,
            }),
            transaction.amount,
          ),
        ) ?? BigDecimal.ZERO
      );
    });
  },
};
