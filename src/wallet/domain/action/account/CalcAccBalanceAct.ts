import * as Arr from 'effect/Array';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Account } from '@ivy/data/model/Account';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { BigDecimal } from '@ivy/java/math';
import type { UUID } from '@ivy/kotlin/UUID';
import { AccountValueFunctions } from '@ivy/legacy/domain/pure/transaction/AccountValueFunctions';
import { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';
import { foldTransactions } from '../../pure/transaction/FoldTransactions';
import { AccTrnsAct } from './AccTrnsAct';

export class CalcAccBalanceAct extends FPAction<CalcAccBalanceAct.Input, CalcAccBalanceAct.Output> {
  static readonly Tag = Context.Service<CalcAccBalanceAct>('com.ivy.wallet.domain.action.account.CalcAccBalanceAct');
  static readonly layer: Layer.Layer<CalcAccBalanceAct> = injectable(
    CalcAccBalanceAct.Tag,
    () => [AccTrnsAct] as const,
    (accTrnsAct) => new CalcAccBalanceAct(accTrnsAct),
  );

  constructor(private readonly accTrnsAct: AccTrnsAct) {
    super();
  }

  protected override compose(input: CalcAccBalanceAct.Input): () => Effect.Effect<CalcAccBalanceAct.Output> {
    return then(
      () =>
        Effect.gen({ self: this }, function* () {
          return AccTrnsAct.Input({
            accountId: input.account.id.value,
            range: input.range ?? ClosedTimeRange.allTimeIvy(),
          });
        }),
      this.accTrnsAct,
      (accTrns: readonly Transaction[]) =>
        foldTransactions(
          accTrns,
          Arr.make((transaction: Transaction, accountId: UUID) =>
            AccountValueFunctions.balance(transaction, accountId),
          ),
          input.account.id.value,
        )[0],
      (balance: BigDecimal) =>
        CalcAccBalanceAct.Output({
          account: input.account,
          balance: balance,
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CalcAccBalanceAct {
  // @Suppress("DataClassDefaultValues")
  export interface Input {
    readonly account: Account;
    readonly range: ClosedTimeRange | null;
  }

  export function Input(p: Omit<Input, 'range'> & { range?: ClosedTimeRange | null }): Input {
    return { range: null, ...p };
  }

  export interface Output {
    readonly account: Account;
    readonly balance: BigDecimal;
  }

  export function Output(p: Output): Output {
    return p;
  }
}
