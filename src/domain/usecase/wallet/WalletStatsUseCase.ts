import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Option from 'effect/Option';
import { injectable } from '@ivy/di/Hilt';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { PositiveValue } from '@ivy/data/model/Value';
import type { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import type { StatSummary } from '../../model/StatSummary';
import type { TimeRange } from '../../model/TimeRange';
import { ExchangeUseCase } from '../exchange/ExchangeUseCase';

// @Suppress("UnusedPrivateProperty", "UnusedParameter")
export class WalletStatsUseCase {
  static readonly Tag = Context.Service<WalletStatsUseCase>('com.ivy.domain.usecase.wallet.WalletStatsUseCase');
  static readonly layer: Layer.Layer<WalletStatsUseCase> = injectable(
    WalletStatsUseCase.Tag,
    () => [TransactionRepository, ExchangeUseCase] as const,
    (transactionRepository, exchangeUseCase) => new WalletStatsUseCase(transactionRepository, exchangeUseCase),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
    private readonly exchangeUseCase: ExchangeUseCase,
  ) {}

  /**
   * Calculates the stats for Ivy Wallet including excluded accounts.
   * It ignores transfers and focuses only on income and expenses.
   * Stats that can't be exchanged in [outCurrency] are skipped
   * and accumulated as [ExchangedWalletStats.exchangeErrors].
   */
  calculate(range: TimeRange, outCurrency: AssetCode): Effect.Effect<ExchangedWalletStats>;

  /**
   * Calculates the stats for Ivy Wallet including excluded accounts.
   * It ignores transfers and focuses only on income and expenses.
   */
  calculate(timeRange: TimeRange): Effect.Effect<WalletStats>;

  calculate(
    range: TimeRange,
    outCurrency?: AssetCode,
  ): Effect.Effect<ExchangedWalletStats> | Effect.Effect<WalletStats> {
    void range;
    void outCurrency;
    // Use the StatSummaryBuilder
    // NOTE(port): both overloads are `TODO("Not implemented")`
    return Effect.sync(() => TODO('Not implemented'));
  }
}

export interface WalletStats {
  readonly income: StatSummary;
  readonly expense: StatSummary;
}

export function WalletStats(p: WalletStats): WalletStats {
  return p;
}

export interface ExchangedWalletStats {
  readonly income: Option.Option<PositiveValue>;
  readonly expense: Option.Option<PositiveValue>;
  readonly exchangeErrors: ReadonlySet<AssetCode>;
}

export function ExchangedWalletStats(p: ExchangedWalletStats): ExchangedWalletStats {
  return p;
}
