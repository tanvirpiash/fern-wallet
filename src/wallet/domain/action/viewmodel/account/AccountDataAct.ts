import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import type { Account } from '@ivy/data/model/Account';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { then } from '@ivy/frp/Composition';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import { AccountData } from '@ivy/legacy/data/model/AccountData';
import { CalcAccBalanceAct } from '../../account/CalcAccBalanceAct';
import { CalcAccIncomeExpenseAct } from '../../account/CalcAccIncomeExpenseAct';
import { ExchangeAct } from '../../exchange/ExchangeAct';
import type { ClosedTimeRange } from '../../../pure/data/ClosedTimeRange';
import { ExchangeData } from '../../../pure/exchange/Exchange';

export class AccountDataAct extends FPAction<AccountDataAct.Input, ImmutableList<AccountData>> {
  static readonly Tag = Context.Service<AccountDataAct>(
    'com.ivy.wallet.domain.action.viewmodel.account.AccountDataAct',
  );
  static readonly layer: Layer.Layer<AccountDataAct> = injectable(
    AccountDataAct.Tag,
    () => [ExchangeAct, CalcAccBalanceAct, CalcAccIncomeExpenseAct] as const,
    (exchangeAct, calcAccBalanceAct, calcAccIncomeExpenseAct) =>
      new AccountDataAct(exchangeAct, calcAccBalanceAct, calcAccIncomeExpenseAct),
  );

  constructor(
    private readonly exchangeAct: ExchangeAct,
    private readonly calcAccBalanceAct: CalcAccBalanceAct,
    private readonly calcAccIncomeExpenseAct: CalcAccIncomeExpenseAct,
  ) {
    super();
  }

  protected override compose(input: AccountDataAct.Input): () => Effect.Effect<ImmutableList<AccountData>> {
    return then(
      thenMap(
        () =>
          Effect.gen(function* () {
            return input.accounts;
          }),
        (acc: Account) =>
          Effect.gen({ self: this }, function* () {
            const balance = (yield* this.calcAccBalanceAct.invoke(
              CalcAccBalanceAct.Input({
                account: acc,
              }),
            )).balance;

            const balanceBaseCurrency =
              acc.asset.code !== input.baseCurrency
                ? Option.getOrNull(
                    yield* this.exchangeAct.invoke(
                      ExchangeAct.Input({
                        data: ExchangeData({
                          baseCurrency: input.baseCurrency,
                          fromCurrency: Option.fromNullishOr(acc.asset.code),
                        }),
                        amount: balance,
                      }),
                    ),
                  )
                : null;

            const incomeExpensePair = (yield* this.calcAccIncomeExpenseAct.invoke(
              CalcAccIncomeExpenseAct.Input({
                account: acc,
                range: input.range,
                includeTransfersInCalc: input.includeTransfersInCalc,
              }),
            )).incomeExpensePair;

            return AccountData({
              account: acc,
              balance: balance.toDouble(),
              balanceBaseCurrency: balanceBaseCurrency != null ? balanceBaseCurrency.toDouble() : null,
              monthlyIncome: incomeExpensePair.income.toDouble(),
              monthlyExpenses: incomeExpensePair.expense.toDouble(),
            });
          }),
      ),
      (it: readonly AccountData[]) => toImmutableList(it),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace AccountDataAct {
  export interface Input {
    readonly accounts: ImmutableList<Account>;
    readonly baseCurrency: string;
    readonly range: ClosedTimeRange;
    readonly includeTransfersInCalc: boolean;
  }

  export function Input(p: Omit<Input, 'includeTransfersInCalc'> & { includeTransfersInCalc?: boolean }): Input {
    return { includeTransfersInCalc: false, ...p };
  }
}
