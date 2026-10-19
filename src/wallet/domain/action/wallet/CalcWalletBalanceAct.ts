import * as Context from 'effect/Context';
import type * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import { Account, AccountId } from '@ivy/data/model/Account';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenFilter } from '@ivy/frp/action/CompositionFilter';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { thenSum } from '@ivy/frp/action/CompositionSum';
import { fixUnit } from '@ivy/frp/Composition';
import { BigDecimal } from '@ivy/java/math';
import { error } from '@ivy/kotlin/Kotlin';
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import { AccountsAct } from '../account/AccountsAct';
import { CalcAccBalanceAct } from '../account/CalcAccBalanceAct';
import { ExchangeAct } from '../exchange/ExchangeAct';
import type { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';
import { ExchangeData } from '../../pure/exchange/Exchange';

export class CalcWalletBalanceAct extends FPAction<CalcWalletBalanceAct.Input, BigDecimal> {
  static readonly Tag = Context.Service<CalcWalletBalanceAct>('com.ivy.wallet.domain.action.wallet.CalcWalletBalanceAct');
  static readonly layer: Layer.Layer<CalcWalletBalanceAct> = injectable(
    CalcWalletBalanceAct.Tag,
    () => [AccountsAct, CalcAccBalanceAct, ExchangeAct] as const,
    (accountsAct, calcAccBalanceAct, exchangeAct) => new CalcWalletBalanceAct(accountsAct, calcAccBalanceAct, exchangeAct),
  );

  constructor(
    private readonly accountsAct: AccountsAct,
    private readonly calcAccBalanceAct: CalcAccBalanceAct,
    private readonly exchangeAct: ExchangeAct,
  ) {
    super();
  }

  protected override compose(input: CalcWalletBalanceAct.Input): () => Effect.Effect<BigDecimal> {
    return fixUnit(this.recipe(input));
  }

  /**
   * Kotlin `private suspend fun Input.recipe(): suspend (Unit) -> BigDecimal`.
   * NOTE(port): it only builds the composition (nothing suspends), so it returns the function directly.
   */
  private recipe(input: CalcWalletBalanceAct.Input): (unit: void) => Effect.Effect<BigDecimal> {
    // NOTE(port): `a thenFilter f thenMap g thenMap h thenSum i` -> `thenSum(thenMap(thenMap(thenFilter(a, f), g), h), i)`;
    // the inner compositions are hoisted into consts only because TS can't infer nested generic FRP calls.
    const accounts = thenFilter(this.accountsAct, (it: LegacyAccount) => input.withExcluded || it.includeInBalance);
    const balances = thenMap(
      accounts,
      (account: LegacyAccount) =>
        this.calcAccBalanceAct.invoke(
          CalcAccBalanceAct.Input({
            account: Account({
              id: AccountId(account.id),
              name: Result.getOrNull(NotBlankTrimmedString.from(account.name)) ?? error('account name cannot be blank'),
              asset:
                Result.getOrNull(AssetCode.from(account.currency ?? input.baseCurrency)) ??
                error('account currency cannot be blank'),
              color: ColorInt(account.color),
              icon: account.icon != null ? Result.getOrNull(IconAsset.from(account.icon)) : null,
              includeInBalance: account.includeInBalance,
              orderNum: account.orderNum,
            }),
            range: input.range,
          }),
        ),
    );
    const exchanged = thenMap(
      balances,
      (it: CalcAccBalanceAct.Output) =>
        this.exchangeAct.invoke(
          ExchangeAct.Input({
            data: ExchangeData({
              baseCurrency: input.baseCurrency,
              fromCurrency: Option.fromNullishOr(it.account.asset.code),
              toCurrency: input.balanceCurrency,
            }),
            amount: it.balance,
          }),
        ),
    );
    return thenSum(
      exchanged,
      (it: Option.Option<BigDecimal>) => Option.getOrNull(it) ?? BigDecimal.ZERO,
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CalcWalletBalanceAct {
  // @Suppress("DataClassDefaultValues")
  export interface Input {
    readonly baseCurrency: string;
    readonly balanceCurrency: string;
    readonly range: ClosedTimeRange | null;
    readonly withExcluded: boolean;
  }

  export function Input(
    p: Omit<Input, 'balanceCurrency' | 'range' | 'withExcluded'> & {
      balanceCurrency?: string;
      range?: ClosedTimeRange | null;
      withExcluded?: boolean;
    },
  ): Input {
    return {
      range: null,
      withExcluded: false,
      ...p,
      balanceCurrency: p.balanceCurrency ?? p.baseCurrency,
    };
  }
}
