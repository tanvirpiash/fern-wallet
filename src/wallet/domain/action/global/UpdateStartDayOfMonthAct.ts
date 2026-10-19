import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { Res } from '@ivy/frp/monad/Res';
import { thenIfSuccess } from '@ivy/frp/monad/ResComposition';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';

export class UpdateStartDayOfMonthAct extends FPAction<number, Res<string, number>> {
  static readonly Tag = Context.Service<UpdateStartDayOfMonthAct>('com.ivy.wallet.domain.action.global.UpdateStartDayOfMonthAct');
  static readonly layer: Layer.Layer<UpdateStartDayOfMonthAct> = injectable(
    UpdateStartDayOfMonthAct.Tag,
    () => [SharedPrefs, IvyWalletCtx] as const,
    (sharedPrefs, ivyWalletCtx) => new UpdateStartDayOfMonthAct(sharedPrefs, ivyWalletCtx),
  );

  constructor(
    private readonly sharedPrefs: SharedPrefs,
    private readonly ivyWalletCtx: IvyWalletCtx,
  ) {
    super();
  }

  protected override compose(input: number): () => Effect.Effect<Res<string, number>> {
    // NOTE(port): `a thenIfSuccess f thenIfSuccess g` -> `thenIfSuccess(thenIfSuccess(a, f), g)`; the inner
    // composition is hoisted into a const only because TS can't infer nested generic FRP calls.
    const validated = thenIfSuccess(
      () =>
        Effect.gen(function* () {
          const startDay = input;

          if (startDay >= 1 && startDay <= 31) {
            return Res.Ok({ data: startDay });
          } else {
            return Res.Err({ error: `Invalid start day ${startDay}. Start date must be between 1 and 31.` });
          }
        }),
      (startDay: number) =>
        Effect.gen({ self: this }, function* () {
          this.sharedPrefs.putInt(SharedPrefs.START_DATE_OF_MONTH, startDay);
          this.ivyWalletCtx.setStartDayOfMonth(startDay);
          return Res.Ok({ data: startDay });
        }),
    );
    return thenIfSuccess(
      validated,
      (startDay: number) =>
        Effect.gen({ self: this }, function* () {
          this.ivyWalletCtx.initSelectedPeriodInMemory(
            startDay,
            true,
          );
          return Res.Ok({ data: startDay });
        }),
    );
  }
}
