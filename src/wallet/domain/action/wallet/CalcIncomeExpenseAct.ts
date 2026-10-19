import * as Arr from 'effect/Array';
import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import { Timber } from '@ivy/android/util/Log';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { then } from '@ivy/frp/Composition';
import { type BigDecimal, sumOfBigDecimal } from '@ivy/java/math';
import type { Pair } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { AccountValueFunctions } from '@ivy/legacy/domain/pure/transaction/AccountValueFunctions';
import { AccTrnsAct } from '../account/AccTrnsAct';
import { ExchangeAct } from '../exchange/ExchangeAct';
import { filterExcluded } from '../../pure/account/AccountFunctions';
import type { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';
import { IncomeExpensePair } from '../../pure/data/IncomeExpensePair';
import { ExchangeData } from '../../pure/exchange/Exchange';
import { foldTransactions } from '../../pure/transaction/FoldTransactions';
import { orZero } from '../../pure/util/Utils';

export class CalcIncomeExpenseAct extends FPAction<CalcIncomeExpenseAct.Input, IncomeExpensePair> {
  static readonly Tag = Context.Service<CalcIncomeExpenseAct>('com.ivy.wallet.domain.action.wallet.CalcIncomeExpenseAct');
  static readonly layer: Layer.Layer<CalcIncomeExpenseAct> = injectable(
    CalcIncomeExpenseAct.Tag,
    () => [AccTrnsAct, ExchangeAct] as const,
    (accTrnsAct, exchangeAct) => new CalcIncomeExpenseAct(accTrnsAct, exchangeAct),
  );

  constructor(
    private readonly accTrnsAct: AccTrnsAct,
    private readonly exchangeAct: ExchangeAct,
  ) {
    super();
  }

  protected override compose(input: CalcIncomeExpenseAct.Input): () => Effect.Effect<IncomeExpensePair> {
    // NOTE(port): `a thenMap f thenMap g thenMap h then i` -> `then(thenMap(thenMap(thenMap(a, f), g), h), i)`;
    // the inner compositions are hoisted into consts only because TS can't infer nested generic FRP calls.
    const accTrns = thenMap(
      () =>
        Effect.gen(function* () {
          return filterExcluded(input.accounts);
        }),
      (acc: Account) =>
        Effect.gen({ self: this }, function* () {
          return [
            acc,
            yield* this.accTrnsAct.invoke(
              AccTrnsAct.Input({
                accountId: acc.id,
                range: input.range,
              }),
            ),
          ] as const;
        }),
    );
    const accStats = thenMap(
      accTrns,
      ([acc, trns]: Pair<Account, readonly Transaction[]>): Pair<Account, NonEmptyReadonlyArray<BigDecimal>> => {
        // NOTE(port): Kotlin prints `Account(...)` via the data class `toString()`; JSON here.
        Timber.i(`acc: ${JSON.stringify(acc)}, trns = ${trns.length}`);
        return [
          acc,
          foldTransactions(
            trns,
            Arr.make(
              (transaction: Transaction, accountId: UUID) => AccountValueFunctions.income(transaction, accountId),
              (transaction: Transaction, accountId: UUID) => AccountValueFunctions.expense(transaction, accountId),
            ),
            acc.id,
          ),
        ] as const;
      },
    );
    const exchangedStats = thenMap(
      accStats,
      ([acc, stats]: Pair<Account, NonEmptyReadonlyArray<BigDecimal>>) =>
        Effect.gen({ self: this }, function* () {
          Timber.i(`acc_stats: ${JSON.stringify(acc)} - [${stats.join(', ')}]`);
          // `stats.map { exchangeAct(…).orZero() }` (sequential)
          const result: BigDecimal[] = [];
          for (const it of stats) {
            result.push(
              orZero(
                yield* this.exchangeAct.invoke(
                  ExchangeAct.Input({
                    data: ExchangeData({
                      baseCurrency: input.baseCurrency,
                      fromCurrency: Option.fromNullishOr(acc.currency ?? input.baseCurrency),
                    }),
                    amount: it,
                  }),
                ),
              ),
            );
          }
          return result;
        }),
    );
    return then(
      exchangedStats,
      (statsList: readonly (readonly BigDecimal[])[]) =>
        IncomeExpensePair({
          income: sumOfBigDecimal(statsList, (it) => it[0]),
          expense: sumOfBigDecimal(statsList, (it) => it[1]),
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CalcIncomeExpenseAct {
  export interface Input {
    readonly baseCurrency: string;
    readonly accounts: readonly Account[];
    readonly range: ClosedTimeRange;
  }

  export function Input(p: Input): Input {
    return p;
  }
}
