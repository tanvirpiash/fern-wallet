import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import { injectable } from '@ivy/di/Hilt';
import type { AccountId } from '@ivy/data/model/Account';
import type { Value } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import type { NonZeroDouble } from '@ivy/data/model/primitive/NonZeroDouble';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { BalanceBuilder } from '../BalanceBuilder';
import { ExchangeUseCase } from '../exchange/ExchangeUseCase';
import { AccountStatsUseCase } from './AccountStatsUseCase';

// @Suppress("UnusedPrivateProperty", "UnusedParameter")
export class AccountBalanceUseCase {
  static readonly Tag = Context.Service<AccountBalanceUseCase>('com.ivy.domain.usecase.account.AccountBalanceUseCase');
  static readonly layer: Layer.Layer<AccountBalanceUseCase> = injectable(
    AccountBalanceUseCase.Tag,
    () => [TransactionRepository, AccountStatsUseCase, ExchangeUseCase] as const,
    (transactionRepository, accountStatsUseCase, exchangeUseCase) =>
      new AccountBalanceUseCase(transactionRepository, accountStatsUseCase, exchangeUseCase),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly accountStatsUseCase: AccountStatsUseCase,
    private readonly exchangeUseCase: ExchangeUseCase,
  ) {}

  /**
   * @return none balance if the balance is zero or exchange to [outCurrency]
   * failed for all assets
   */
  calculate(account: AccountId, outCurrency: AssetCode): Effect.Effect<ExchangedAccountBalance>;

  /**
   * Calculates the all-time balance for an account
   * in all assets that it have. **Note:** the balance can be negative.
   */
  calculate(account: AccountId): Effect.Effect<ReadonlyMap<AssetCode, NonZeroDouble>>;

  calculate(
    account: AccountId,
    outCurrency?: AssetCode,
  ): Effect.Effect<ExchangedAccountBalance> | Effect.Effect<ReadonlyMap<AssetCode, NonZeroDouble>> {
    if (outCurrency !== undefined) {
      return Effect.gen({ self: this }, function* () {
        const balance = yield* this.calculate(account);
        if (balance.size === 0) {
          return ExchangedAccountBalance.NoneBalance;
        } else {
          const exchangeResult = yield* this.exchangeUseCase.convert(balance, outCurrency);
          return ExchangedAccountBalance({
            balance: exchangeResult.exchanged,
            exchangeErrors: exchangeResult.exchangeErrors,
          });
        }
      });
    }

    return Effect.gen({ self: this }, function* () {
      const accountStats = yield* this.accountStatsUseCase.calculate(
        account,
        yield* this.transactionRepository.findAll(),
      );

      const builder = new BalanceBuilder();
      builder.processDeposits(accountStats.income.values, accountStats.transfersIn.values);
      builder.processWithdrawals(accountStats.expense.values, accountStats.transfersOut.values);
      return builder.build();
    });
  }
}

export interface ExchangedAccountBalance {
  readonly balance: Option.Option<Value>;
  readonly exchangeErrors: ReadonlySet<AssetCode>;
}

export function ExchangedAccountBalance(p: ExchangedAccountBalance): ExchangedAccountBalance {
  return p;
}

// companion object
export namespace ExchangedAccountBalance {
  export const NoneBalance: ExchangedAccountBalance = ExchangedAccountBalance({
    balance: Option.none(),
    exchangeErrors: new Set(),
  });
}
