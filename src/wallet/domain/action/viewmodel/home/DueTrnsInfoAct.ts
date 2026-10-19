import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { lambda, then } from '@ivy/frp/Composition';
import type { LocalDate } from '@ivy/java/time';
import { AccountByIdAct } from '../../account/AccountByIdAct';
import { ExchangeAct, actInput } from '../../exchange/ExchangeAct';
import { DueTrnsAct } from '../../transaction/DueTrnsAct';
import type { ClosedTimeRange } from '../../../pure/data/ClosedTimeRange';
import { IncomeExpensePair } from '../../../pure/data/IncomeExpensePair';
import { ExchangeTrnArgument, exchangeInBaseCurrency } from '../../../pure/exchange/ExchangeTrns';
import { sumTrns } from '../../../pure/transaction/FoldTransactions';
import { expenses, incomes } from '../../../pure/transaction/TrnFunctions';

export class DueTrnsInfoAct extends FPAction<DueTrnsInfoAct.Input, DueTrnsInfoAct.Output> {
  static readonly Tag = Context.Service<DueTrnsInfoAct>('com.ivy.wallet.domain.action.viewmodel.home.DueTrnsInfoAct');
  static readonly layer: Layer.Layer<DueTrnsInfoAct> = injectable(
    DueTrnsInfoAct.Tag,
    () => [DueTrnsAct, AccountByIdAct, ExchangeAct, TimeProvider] as const,
    (dueTrnsAct, accountByIdAct, exchangeAct, timeProvider) =>
      new DueTrnsInfoAct(dueTrnsAct, accountByIdAct, exchangeAct, timeProvider),
  );

  constructor(
    private readonly dueTrnsAct: DueTrnsAct,
    private readonly accountByIdAct: AccountByIdAct,
    private readonly exchangeAct: ExchangeAct,
    private readonly timeProvider: TimeProvider,
  ) {
    super();
  }

  protected override compose(input: DueTrnsInfoAct.Input): () => Effect.Effect<DueTrnsInfoAct.Output> {
    return then(
      () =>
        Effect.gen(function* () {
          return input.range;
        }),
      this.dueTrnsAct,
      (trns: readonly Transaction[]) => {
        const dateNow = this.timeProvider.localDateNow();
        return trns.filter((it) => input.dueFilter(it, dateNow));
      },
      (dueTrns: readonly Transaction[]) =>
        Effect.gen({ self: this }, function* () {
          // We have due transactions in different currencies
          const exchangeArg = ExchangeTrnArgument({
            baseCurrency: input.baseCurrency,
            exchange: then(actInput, this.exchangeAct),
            getAccount: lambda(this.accountByIdAct),
          });

          return DueTrnsInfoAct.Output({
            dueIncomeExpense: IncomeExpensePair({
              income: yield* sumTrns(
                incomes(dueTrns),
                (transaction: Transaction, arg: ExchangeTrnArgument) => exchangeInBaseCurrency(transaction, arg),
                exchangeArg,
              ),
              expense: yield* sumTrns(
                expenses(dueTrns),
                (transaction: Transaction, arg: ExchangeTrnArgument) => exchangeInBaseCurrency(transaction, arg),
                exchangeArg,
              ),
            }),
            dueTrns: dueTrns,
          });
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace DueTrnsInfoAct {
  export interface Input {
    readonly range: ClosedTimeRange;
    readonly baseCurrency: string;
    readonly dueFilter: (transaction: Transaction, date: LocalDate) => boolean;
  }

  export function Input(p: Input): Input {
    return p;
  }

  export interface Output {
    readonly dueIncomeExpense: IncomeExpensePair;
    readonly dueTrns: readonly Transaction[];
  }

  export function Output(p: Output): Output {
    return p;
  }
}
