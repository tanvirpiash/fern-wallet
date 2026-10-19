import * as Arr from 'effect/Array';
import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Account } from '@ivy/data/model/Account';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import { BigDecimal } from '@ivy/java/math';
import type { UUID } from '@ivy/kotlin/UUID';
import { AccountValueFunctions } from '@ivy/legacy/domain/pure/transaction/AccountValueFunctions';
import { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';
import { IncomeExpensePair } from '../../pure/data/IncomeExpensePair';
import { foldTransactions } from '../../pure/transaction/FoldTransactions';
import { AccTrnsAct } from './AccTrnsAct';

export class CalcAccIncomeExpenseAct extends FPAction<CalcAccIncomeExpenseAct.Input, CalcAccIncomeExpenseAct.Output> {
  static readonly Tag = Context.Service<CalcAccIncomeExpenseAct>(
    'com.ivy.wallet.domain.action.account.CalcAccIncomeExpenseAct',
  );
  static readonly layer: Layer.Layer<CalcAccIncomeExpenseAct> = injectable(
    CalcAccIncomeExpenseAct.Tag,
    () => [AccTrnsAct, TimeProvider] as const,
    (accTrnsAct, timeProvider) => new CalcAccIncomeExpenseAct(accTrnsAct, timeProvider),
  );

  constructor(
    private readonly accTrnsAct: AccTrnsAct,
    private readonly timeProvider: TimeProvider,
  ) {
    super();
  }

  protected override compose(
    input: CalcAccIncomeExpenseAct.Input,
  ): () => Effect.Effect<CalcAccIncomeExpenseAct.Output> {
    return then(
      () =>
        Effect.gen({ self: this }, function* () {
          return AccTrnsAct.Input({
            accountId: input.account.id.value,
            range: input.range ?? ClosedTimeRange.allTimeIvy(this.timeProvider),
          });
        }),
      this.accTrnsAct,
      (accTrns: readonly Transaction[]) =>
        foldTransactions(
          accTrns,
          Arr.make(
            (transaction: Transaction, accountId: UUID) => AccountValueFunctions.income(transaction, accountId),
            (transaction: Transaction, accountId: UUID) => AccountValueFunctions.expense(transaction, accountId),
            (transaction: Transaction, accountId: UUID) => AccountValueFunctions.transferIncome(transaction, accountId),
            (transaction: Transaction, accountId: UUID) =>
              AccountValueFunctions.transferExpense(transaction, accountId),
          ),
          input.account.id.value,
        ),
      (values: NonEmptyReadonlyArray<BigDecimal>) =>
        CalcAccIncomeExpenseAct.Output({
          account: input.account,
          incomeExpensePair: IncomeExpensePair({
            income: values[0].plus(input.includeTransfersInCalc ? values[2] : BigDecimal.ZERO),
            expense: values[1].plus(input.includeTransfersInCalc ? values[3] : BigDecimal.ZERO),
          }),
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CalcAccIncomeExpenseAct {
  // @Suppress("DataClassDefaultValues")
  export interface Input {
    readonly account: Account;
    readonly range: ClosedTimeRange | null;
    readonly includeTransfersInCalc: boolean;
  }

  export function Input(
    p: Omit<Input, 'range' | 'includeTransfersInCalc'> & {
      range?: ClosedTimeRange | null;
      includeTransfersInCalc?: boolean;
    },
  ): Input {
    return { range: null, includeTransfersInCalc: false, ...p };
  }

  export interface Output {
    readonly account: Account;
    readonly incomeExpensePair: IncomeExpensePair;
  }

  export function Output(p: Output): Output {
    return p;
  }
}
