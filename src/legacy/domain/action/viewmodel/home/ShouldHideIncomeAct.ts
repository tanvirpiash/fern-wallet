import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';

export class ShouldHideIncomeAct extends FPAction<void, boolean> {
  static readonly Tag = Context.Service<ShouldHideIncomeAct>('com.ivy.legacy.domain.action.viewmodel.home.ShouldHideIncomeAct');
  static readonly layer: Layer.Layer<ShouldHideIncomeAct> = injectable(
    ShouldHideIncomeAct.Tag,
    () => [SharedPrefs] as const,
    (sharedPrefs) => new ShouldHideIncomeAct(sharedPrefs),
  );

  constructor(private readonly sharedPrefs: SharedPrefs) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<boolean> {
    return () =>
      Effect.sync(() =>
        this.sharedPrefs.getBoolean(
          SharedPrefs.HIDE_INCOME,
          false,
        ),
      );
  }
}
