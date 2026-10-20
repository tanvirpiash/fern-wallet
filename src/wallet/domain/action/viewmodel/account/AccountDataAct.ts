import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { ClosedTimeRange } from '@ivy/core/time/period';
import type { Account } from '@ivy/data/model/Account';
import { fromDomainAccount } from '@ivy/data/repository/tableModels';
import { injectable } from '@ivy/di/Hilt';
import { accountsData } from '@ivy/features/accounts/logic/balance';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import { AccountData } from '@ivy/legacy/data/model/AccountData';

/**
 * NOTE(port): domain pass D2b — thin adapter over `accountsData` (`@ivy/features/accounts/logic/balance`) for the
 * legacy `WalletAccountLogic` (D3), which still injects it; goes with WalletAccountLogic.
 */
export class AccountDataAct {
  static readonly Tag = Context.Service<AccountDataAct>(
    'com.ivy.wallet.domain.action.viewmodel.account.AccountDataAct',
  );
  static readonly layer: Layer.Layer<AccountDataAct> = injectable(
    AccountDataAct.Tag,
    () => [] as const,
    () => new AccountDataAct(),
  );

  invoke(input: AccountDataAct.Input): Effect.Effect<ImmutableList<AccountData>> {
    return Effect.promise(async () => {
      const data = await accountsData(
        input.accounts.map(fromDomainAccount),
        input.baseCurrency,
        input.range,
        input.includeTransfersInCalc,
      );
      return toImmutableList(
        data.map((it, index) =>
          AccountData({
            account: input.accounts[index]!,
            balance: it.balance,
            balanceBaseCurrency: it.balanceBaseCurrency,
            monthlyIncome: it.monthlyIncome,
            monthlyExpenses: it.monthlyExpenses,
          }),
        ),
      );
    });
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
