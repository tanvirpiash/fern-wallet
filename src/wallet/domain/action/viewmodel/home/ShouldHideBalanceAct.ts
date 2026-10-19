import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';

export class ShouldHideBalanceAct extends FPAction<void, boolean> {
  static readonly Tag = Context.Service<ShouldHideBalanceAct>('com.ivy.wallet.domain.action.viewmodel.home.ShouldHideBalanceAct');
  static readonly layer: Layer.Layer<ShouldHideBalanceAct> = injectable(
    ShouldHideBalanceAct.Tag,
    () => [SharedPrefs] as const,
    (sharedPrefs) => new ShouldHideBalanceAct(sharedPrefs),
  );

  constructor(
    private readonly sharedPrefs: SharedPrefs,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<boolean> {
    return () =>
      Effect.sync(() =>
        this.sharedPrefs.getBoolean(
          SharedPrefs.HIDE_CURRENT_BALANCE,
          false,
        ),
      );
  }
}
