import * as Effect from 'effect/Effect';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { Transaction } from '@ivy/data/model/Transaction';
import { getAccountId } from '@ivy/data/temp/migration/TempMigrationUtils';
import { BigDecimal } from '@ivy/java/math';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { type ExchangeEffect, LegacyExchangeTrns, exchangeInBaseCurrency } from '../exchange/ExchangeTrns';

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace WalletValueFunctions {
  export interface Argument {
    readonly accounts: readonly Account[];
    readonly baseCurrency: string;

    // @SideEffect
    readonly exchange: ExchangeEffect;
  }

  export function Argument(p: Argument): Argument {
    return p;
  }

  export function income(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    switch (transaction._tag) {
      case 'Income':
        return exchangeInBaseCurrency(
          transaction,
          arg.baseCurrency,
          arg.accounts,
          arg.exchange,
        );

      default:
        return Effect.succeed(BigDecimal.ZERO);
    }
  }

  export function transferIncome(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    const toAccount = transaction._tag === 'Transfer' ? transaction.toAccount.value : null;
    const condition = arg.accounts.some((it) => it.id === toAccount);
    if (!condition) {
      return Effect.succeed(BigDecimal.ZERO);
    }

    switch (transaction._tag) {
      case 'Transfer':
        return exchangeInBaseCurrency(
          transaction,
          arg.baseCurrency,
          arg.accounts,
          arg.exchange,
        );

      default:
        return Effect.succeed(BigDecimal.ZERO);
    }
  }

  export function expense(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    switch (transaction._tag) {
      case 'Expense':
        return exchangeInBaseCurrency(
          transaction,
          arg.baseCurrency,
          arg.accounts,
          arg.exchange,
        );

      default:
        return Effect.succeed(BigDecimal.ZERO);
    }
  }

  export function transferExpenses(
    transaction: Transaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    const condition = arg.accounts.some((it) => it.id === getAccountId(transaction));
    if (!condition) {
      return Effect.succeed(BigDecimal.ZERO);
    }
    switch (transaction._tag) {
      case 'Transfer':
        return exchangeInBaseCurrency(
          transaction,
          arg.baseCurrency,
          arg.accounts,
          arg.exchange,
        );

      default:
        return Effect.succeed(BigDecimal.ZERO);
    }
  }
}

/** @deprecated Uses legacy Transaction */
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace WalletValueFunctionsLegacy {
  export interface Argument {
    readonly accounts: readonly Account[];
    readonly baseCurrency: string;

    // @SideEffect
    readonly exchange: ExchangeEffect;
  }

  export function Argument(p: Argument): Argument {
    return p;
  }

  export function income(
    transaction: LegacyTransaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    switch (transaction.type) {
      case TransactionType.INCOME:
        return LegacyExchangeTrns.exchangeInBaseCurrency(
          transaction,
          arg.baseCurrency,
          arg.accounts,
          arg.exchange,
        );

      default:
        return Effect.succeed(BigDecimal.ZERO);
    }
  }

  export function transferIncome(
    transaction: LegacyTransaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    const condition = arg.accounts.some((it) => it.id === transaction.toAccountId);
    if (transaction.type === TransactionType.TRANSFER && condition) {
      return LegacyExchangeTrns.exchangeInBaseCurrency(
        {
          ...transaction,
          amount: transaction.toAmount,
          accountId: transaction.toAccountId ?? transaction.accountId,
        }, // Do not remove copy()
        arg.baseCurrency,
        arg.accounts,
        arg.exchange,
      );
    } else {
      return Effect.succeed(BigDecimal.ZERO);
    }
  }

  export function expense(
    transaction: LegacyTransaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    switch (transaction.type) {
      case TransactionType.EXPENSE:
        return LegacyExchangeTrns.exchangeInBaseCurrency(
          transaction,
          arg.baseCurrency,
          arg.accounts,
          arg.exchange,
        );

      default:
        return Effect.succeed(BigDecimal.ZERO);
    }
  }

  export function transferExpenses(
    transaction: LegacyTransaction,
    arg: Argument,
  ): Effect.Effect<BigDecimal> {
    const condition = arg.accounts.some((it) => it.id === transaction.accountId);
    if (transaction.type === TransactionType.TRANSFER && condition) {
      return LegacyExchangeTrns.exchangeInBaseCurrency(
        transaction,
        arg.baseCurrency,
        arg.accounts,
        arg.exchange,
      );
    } else {
      return Effect.succeed(BigDecimal.ZERO);
    }
  }
}
