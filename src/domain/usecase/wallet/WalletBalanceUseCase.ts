import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Option from 'effect/Option';
import { injectable } from '@ivy/di/Hilt';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { Value } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import type { NonZeroDouble } from '@ivy/data/model/primitive/NonZeroDouble';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { AccountBalanceUseCase } from '../account/AccountBalanceUseCase';
import { ExchangeUseCase } from '../exchange/ExchangeUseCase';

// @Suppress("UnusedPrivateProperty", "UnusedParameter")
export class WalletBalanceUseCase {
  static readonly Tag = Context.Service<WalletBalanceUseCase>('com.ivy.domain.usecase.wallet.WalletBalanceUseCase');
  static readonly layer: Layer.Layer<WalletBalanceUseCase> = injectable(
    WalletBalanceUseCase.Tag,
    () => [AccountRepository, AccountBalanceUseCase, ExchangeUseCase] as const,
    (accountRepository, accountBalanceUseCase, exchangeUseCase) =>
      new WalletBalanceUseCase(accountRepository, accountBalanceUseCase, exchangeUseCase),
  );

  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly accountBalanceUseCase: AccountBalanceUseCase,
    private readonly exchangeUseCase: ExchangeUseCase,
  ) {}

  /**
   * Calculates the all-time balance of Ivy Wallet by summing
   * the balances of all included (not excluded) accounts.
   * The balance can be negative. Balances that can't be exchanged in [outCurrency]
   * are skipped and accumulated in [ExchangedWalletBalance.exchangeErrors].
   *
   * @return empty map for zero balance
   */
  calculate(outCurrency: AssetCode): Effect.Effect<ExchangedWalletBalance>;

  /**
   * Calculates the all-time balance of Ivy Wallet by summing
   * the balances of all included (not excluded) accounts.
   * The balance can be negative.
   *
   * @return empty map for zero balance
   */
  calculate(): Effect.Effect<ReadonlyMap<AssetCode, NonZeroDouble>>;

  calculate(
    outCurrency?: AssetCode,
  ): Effect.Effect<ExchangedWalletBalance> | Effect.Effect<ReadonlyMap<AssetCode, NonZeroDouble>> {
    void outCurrency;
    // NOTE(port): both overloads are `TODO("Not implemented")`
    return Effect.sync(() => TODO('Not implemented'));
  }
}

export interface ExchangedWalletBalance {
  readonly value: Option.Option<Value>;
  readonly exchangeErrors: ReadonlySet<AssetCode>;
}

export function ExchangedWalletBalance(p: ExchangedWalletBalance): ExchangedWalletBalance {
  return p;
}
