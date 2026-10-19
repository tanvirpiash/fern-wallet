import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Option from 'effect/Option';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { injectable } from '@ivy/di/Hilt';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { AccountId } from '@ivy/data/model/Account';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { PositiveValue } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { StatSummary } from '../../model/StatSummary';
import type { TimeRange } from '../../model/TimeRange';
import { StatSummaryBuilder } from '../StatSummaryBuilder';
import { ExchangeUseCase } from '../exchange/ExchangeUseCase';

// @Suppress("UnusedPrivateProperty", "UnusedParameter")
export class AccountStatsUseCase {
  static readonly Tag = Context.Service<AccountStatsUseCase>('com.ivy.domain.usecase.account.AccountStatsUseCase');
  static readonly layer: Layer.Layer<AccountStatsUseCase> = injectable(
    AccountStatsUseCase.Tag,
    () => [DispatchersProvider, AccountRepository, ExchangeUseCase] as const,
    (dispatchers, accountRepository, exchangeUseCase) =>
      new AccountStatsUseCase(dispatchers, accountRepository, exchangeUseCase),
  );

  constructor(
    private readonly dispatchers: DispatchersProvider,
    private readonly accountRepository: AccountRepository,
    private readonly exchangeUseCase: ExchangeUseCase,
  ) {}

  calculate(account: AccountId, range: TimeRange, outCurrency: AssetCode): Effect.Effect<ExchangedAccountStats>;

  calculate(
    account: AccountId,
    range: TimeRange,
    transactions: readonly Transaction[],
  ): Effect.Effect<ExchangedAccountStats>;

  calculate(account: AccountId, range: TimeRange): Effect.Effect<AccountStats>;

  calculate(account: AccountId, transactions: readonly Transaction[]): Effect.Effect<AccountStats>;

  calculate(
    account: AccountId,
    rangeOrTransactions: TimeRange | readonly Transaction[],
    third?: AssetCode | readonly Transaction[],
  ): Effect.Effect<ExchangedAccountStats> | Effect.Effect<AccountStats> {
    if (!Array.isArray(rangeOrTransactions)) {
      void third;
      // NOTE(port): the (range, outCurrency), (range, transactions) and (range) overloads are `TODO("Not implemented")`
      return Effect.sync(() => TODO('Not implemented'));
    }
    const transactions = rangeOrTransactions as readonly Transaction[];
    // withContext(dispatchers.default)
    return Effect.sync(() => {
      const income = new StatSummaryBuilder();
      const expense = new StatSummaryBuilder();
      const transfersIn = new StatSummaryBuilder();
      const transfersOut = new StatSummaryBuilder();

      for (const trn of transactions) {
        switch (trn._tag) {
          case 'Expense':
            if (trn.account === account) {
              expense.process(trn.value);
            }
            break;

          case 'Income':
            if (trn.account === account) {
              income.process(trn.value);
            }
            break;

          case 'Transfer': {
            if (account === trn.fromAccount) {
              transfersOut.process(trn.fromValue);
            } else if (account === trn.toAccount) {
              transfersIn.process(trn.toValue);
            } else {
              // ignore, not relevant transfer for the account
            }
            break;
          }
        }
      }

      return AccountStats({
        income: income.build(),
        expense: expense.build(),
        transfersIn: transfersIn.build(),
        transfersOut: transfersOut.build(),
      });
    });
  }
}

export interface AccountStats {
  readonly income: StatSummary;
  readonly expense: StatSummary;
  readonly transfersIn: StatSummary;
  readonly transfersOut: StatSummary;
}

export function AccountStats(p: AccountStats): AccountStats {
  return p;
}

// companion object
export namespace AccountStats {
  export const Zero: AccountStats = AccountStats({
    income: StatSummary.Zero,
    expense: StatSummary.Zero,
    transfersIn: StatSummary.Zero,
    transfersOut: StatSummary.Zero,
  });
}

export interface ExchangedAccountStats {
  readonly income: Option.Option<PositiveValue>;
  readonly expense: Option.Option<PositiveValue>;
  readonly transfersIn: Option.Option<PositiveValue>;
  readonly transfersOut: Option.Option<PositiveValue>;
  readonly exchangeErrors: ReadonlySet<AssetCode>;
}

export function ExchangedAccountStats(p: ExchangedAccountStats): ExchangedAccountStats {
  return p;
}
