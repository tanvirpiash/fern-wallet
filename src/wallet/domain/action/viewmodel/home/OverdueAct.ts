import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { Instant } from '@ivy/java/time';
import { ivyMinTime } from '@ivy/legacy/utils/DateExt';
import { ClosedTimeRange } from '../../../pure/data/ClosedTimeRange';
import type { IncomeExpensePair } from '../../../pure/data/IncomeExpensePair';
import { isOverdue } from '../../../pure/transaction/TrnFunctions';
import { DueTrnsInfoAct } from './DueTrnsInfoAct';

export class OverdueAct extends FPAction<OverdueAct.Input, OverdueAct.Output> {
  static readonly Tag = Context.Service<OverdueAct>('com.ivy.wallet.domain.action.viewmodel.home.OverdueAct');
  static readonly layer: Layer.Layer<OverdueAct> = injectable(
    OverdueAct.Tag,
    () => [DueTrnsInfoAct] as const,
    (dueTrnsInfoAct) => new OverdueAct(dueTrnsInfoAct),
  );

  constructor(
    private readonly dueTrnsInfoAct: DueTrnsInfoAct,
  ) {
    super();
  }

  protected override compose(input: OverdueAct.Input): () => Effect.Effect<OverdueAct.Output> {
    return then(
      () =>
        Effect.gen(function* () {
          return DueTrnsInfoAct.Input({
            range: ClosedTimeRange({
              from: ivyMinTime(),
              to: input.toRange,
            }),
            baseCurrency: input.baseCurrency,
            dueFilter: isOverdue,
          });
        }),
      this.dueTrnsInfoAct,
      (it: DueTrnsInfoAct.Output) =>
        OverdueAct.Output({
          overdue: it.dueIncomeExpense,
          overdueTrns: it.dueTrns,
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace OverdueAct {
  export interface Input {
    readonly toRange: Instant;
    readonly baseCurrency: string;
  }

  export function Input(p: Input): Input {
    return p;
  }

  export interface Output {
    readonly overdue: IncomeExpensePair;
    readonly overdueTrns: readonly Transaction[];
  }

  export function Output(p: Output): Output {
    return p;
  }
}
