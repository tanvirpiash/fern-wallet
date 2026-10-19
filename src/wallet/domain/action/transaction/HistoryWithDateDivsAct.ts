import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import type { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';
import { HistoryTrnsAct } from './HistoryTrnsAct';
import { TrnsWithDateDivsAct } from './TrnsWithDateDivsAct';

export class HistoryWithDateDivsAct extends FPAction<
  HistoryWithDateDivsAct.Input,
  ImmutableList<TransactionHistoryItem>
> {
  static readonly Tag = Context.Service<HistoryWithDateDivsAct>(
    'com.ivy.wallet.domain.action.transaction.HistoryWithDateDivsAct',
  );
  static readonly layer: Layer.Layer<HistoryWithDateDivsAct> = injectable(
    HistoryWithDateDivsAct.Tag,
    () => [HistoryTrnsAct, TrnsWithDateDivsAct] as const,
    (historyTrnsAct, trnsWithDateDivsAct) => new HistoryWithDateDivsAct(historyTrnsAct, trnsWithDateDivsAct),
  );

  constructor(
    private readonly historyTrnsAct: HistoryTrnsAct,
    private readonly trnsWithDateDivsAct: TrnsWithDateDivsAct,
  ) {
    super();
  }

  protected override compose(
    input: HistoryWithDateDivsAct.Input,
  ): () => Effect.Effect<ImmutableList<TransactionHistoryItem>> {
    return then(
      () =>
        Effect.gen(function* () {
          return input.range;
        }),
      this.historyTrnsAct,
      (trns: readonly Transaction[]) =>
        TrnsWithDateDivsAct.Input({
          baseCurrency: input.baseCurrency,
          transactions: trns,
        }),
      this.trnsWithDateDivsAct,
      (it: readonly TransactionHistoryItem[]) => toImmutableList(it),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace HistoryWithDateDivsAct {
  export interface Input {
    readonly range: ClosedTimeRange;
    readonly baseCurrency: string;
  }

  export function Input(p: Input): Input {
    return p;
  }
}
