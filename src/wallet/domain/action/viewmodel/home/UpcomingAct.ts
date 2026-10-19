import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { ClosedTimeRange } from '../../../pure/data/ClosedTimeRange';
import type { IncomeExpensePair } from '../../../pure/data/IncomeExpensePair';
import { isUpcoming } from '../../../pure/transaction/TrnFunctions';
import { DueTrnsInfoAct } from './DueTrnsInfoAct';

export class UpcomingAct extends FPAction<UpcomingAct.Input, UpcomingAct.Output> {
  static readonly Tag = Context.Service<UpcomingAct>('com.ivy.wallet.domain.action.viewmodel.home.UpcomingAct');
  static readonly layer: Layer.Layer<UpcomingAct> = injectable(
    UpcomingAct.Tag,
    () => [DueTrnsInfoAct] as const,
    (dueTrnsInfoAct) => new UpcomingAct(dueTrnsInfoAct),
  );

  constructor(
    private readonly dueTrnsInfoAct: DueTrnsInfoAct,
  ) {
    super();
  }

  protected override compose(input: UpcomingAct.Input): () => Effect.Effect<UpcomingAct.Output> {
    return then(
      () =>
        Effect.gen(function* () {
          return DueTrnsInfoAct.Input({
            range: input.range,
            baseCurrency: input.baseCurrency,
            dueFilter: isUpcoming,
          });
        }),
      this.dueTrnsInfoAct,
      (it: DueTrnsInfoAct.Output) =>
        UpcomingAct.Output({
          upcoming: it.dueIncomeExpense,
          upcomingTrns: it.dueTrns,
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace UpcomingAct {
  export interface Input {
    readonly range: ClosedTimeRange;
    readonly baseCurrency: string;
  }

  export function Input(p: Input): Input {
    return p;
  }

  export interface Output {
    readonly upcoming: IncomeExpensePair;
    readonly upcomingTrns: readonly Transaction[];
  }

  export function Output(p: Output): Output {
    return p;
  }
}
