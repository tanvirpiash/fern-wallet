import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';

export class StartDayOfMonthAct extends FPAction<void, number> {
  static readonly Tag = Context.Service<StartDayOfMonthAct>('com.ivy.wallet.domain.action.global.StartDayOfMonthAct');
  static readonly layer: Layer.Layer<StartDayOfMonthAct> = injectable(
    StartDayOfMonthAct.Tag,
    () => [SharedPrefs, IvyWalletCtx] as const,
    (sharedPrefs, ivyWalletCtx) => new StartDayOfMonthAct(sharedPrefs, ivyWalletCtx),
  );

  constructor(
    private readonly sharedPrefs: SharedPrefs,
    private readonly ivyWalletCtx: IvyWalletCtx,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<number> {
    return then(
      () =>
        Effect.gen({ self: this }, function* () {
          return this.sharedPrefs.getInt(SharedPrefs.START_DATE_OF_MONTH, 1);
        }),
      (startDay: number) => {
        this.ivyWalletCtx.setStartDayOfMonth(startDay);
        return startDay;
      },
    );
  }
}
