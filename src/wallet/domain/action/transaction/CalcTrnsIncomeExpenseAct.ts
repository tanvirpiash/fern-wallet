import * as Arr from 'effect/Array';
import type { NonEmptyReadonlyArray } from 'effect/Array';
import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { Transaction } from '@ivy/data/model/Transaction';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { BigDecimal } from '@ivy/java/math';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { ExchangeAct, actInput } from '../exchange/ExchangeAct';
import { IncomeExpenseTransferPair } from '../../pure/data/IncomeExpenseTransferPair';
import { LegacyFoldTransactions, foldTransactionsSuspend } from '../../pure/transaction/FoldTransactions';
import { WalletValueFunctions, WalletValueFunctionsLegacy } from '../../pure/transaction/WalletValueFunctions';

export class CalcTrnsIncomeExpenseAct extends FPAction<CalcTrnsIncomeExpenseAct.Input, IncomeExpenseTransferPair> {
  static readonly Tag = Context.Service<CalcTrnsIncomeExpenseAct>(
    'com.ivy.wallet.domain.action.transaction.CalcTrnsIncomeExpenseAct',
  );
  static readonly layer: Layer.Layer<CalcTrnsIncomeExpenseAct> = injectable(
    CalcTrnsIncomeExpenseAct.Tag,
    () => [ExchangeAct] as const,
    (exchangeAct) => new CalcTrnsIncomeExpenseAct(exchangeAct),
  );

  constructor(private readonly exchangeAct: ExchangeAct) {
    super();
  }

  protected override compose(input: CalcTrnsIncomeExpenseAct.Input): () => Effect.Effect<IncomeExpenseTransferPair> {
    return then(
      () =>
        Effect.gen({ self: this }, function* () {
          return yield* foldTransactionsSuspend(
            input.transactions,
            Arr.make(
              WalletValueFunctions.income,
              WalletValueFunctions.expense,
              WalletValueFunctions.transferIncome,
              WalletValueFunctions.transferExpenses,
            ),
            WalletValueFunctions.Argument({
              accounts: input.accounts,
              baseCurrency: input.baseCurrency,
              exchange: then(actInput, this.exchangeAct),
            }),
          );
        }),
      (values: NonEmptyReadonlyArray<BigDecimal>) =>
        IncomeExpenseTransferPair({
          income: values[0],
          expense: values[1],
          transferIncome: values[2],
          transferExpense: values[3],
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CalcTrnsIncomeExpenseAct {
  export interface Input {
    readonly transactions: readonly Transaction[];
    readonly baseCurrency: string;
    readonly accounts: readonly Account[];
  }

  export function Input(p: Input): Input {
    return p;
  }
}

/** @deprecated Uses legacy Transaction */
export class LegacyCalcTrnsIncomeExpenseAct extends FPAction<
  LegacyCalcTrnsIncomeExpenseAct.Input,
  IncomeExpenseTransferPair
> {
  static readonly Tag = Context.Service<LegacyCalcTrnsIncomeExpenseAct>(
    'com.ivy.wallet.domain.action.transaction.LegacyCalcTrnsIncomeExpenseAct',
  );
  static readonly layer: Layer.Layer<LegacyCalcTrnsIncomeExpenseAct> = injectable(
    LegacyCalcTrnsIncomeExpenseAct.Tag,
    () => [ExchangeAct] as const,
    (exchangeAct) => new LegacyCalcTrnsIncomeExpenseAct(exchangeAct),
  );

  constructor(private readonly exchangeAct: ExchangeAct) {
    super();
  }

  protected override compose(
    input: LegacyCalcTrnsIncomeExpenseAct.Input,
  ): () => Effect.Effect<IncomeExpenseTransferPair> {
    return then(
      () =>
        Effect.gen({ self: this }, function* () {
          return yield* LegacyFoldTransactions.foldTransactionsSuspend(
            input.transactions,
            Arr.make(
              WalletValueFunctionsLegacy.income,
              WalletValueFunctionsLegacy.expense,
              WalletValueFunctionsLegacy.transferIncome,
              WalletValueFunctionsLegacy.transferExpenses,
            ),
            WalletValueFunctionsLegacy.Argument({
              accounts: input.accounts,
              baseCurrency: input.baseCurrency,
              exchange: then(actInput, this.exchangeAct),
            }),
          );
        }),
      (values: NonEmptyReadonlyArray<BigDecimal>) =>
        IncomeExpenseTransferPair({
          income: values[0],
          expense: values[1],
          transferIncome: values[2],
          transferExpense: values[3],
        }),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace LegacyCalcTrnsIncomeExpenseAct {
  export interface Input {
    readonly transactions: readonly LegacyTransaction[];
    readonly baseCurrency: string;
    readonly accounts: readonly Account[];
  }

  export function Input(p: Input): Input {
    return p;
  }
}
