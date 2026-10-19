import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import type { BigDecimal } from '@ivy/java/math';

export class CalcBufferDiffAct extends FPAction<CalcBufferDiffAct.Input, BigDecimal> {
  static readonly Tag = Context.Service<CalcBufferDiffAct>('com.ivy.wallet.domain.action.settings.CalcBufferDiffAct');
  static readonly layer: Layer.Layer<CalcBufferDiffAct> = injectable(
    CalcBufferDiffAct.Tag,
    () => [] as const,
    () => new CalcBufferDiffAct(),
  );

  constructor() {
    super();
  }

  protected override compose(input: CalcBufferDiffAct.Input): () => Effect.Effect<BigDecimal> {
    return () => Effect.sync(() => input.balance.minus(input.buffer));
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CalcBufferDiffAct {
  export interface Input {
    readonly balance: BigDecimal;
    readonly buffer: BigDecimal;
  }

  export function Input(p: Input): Input {
    return p;
  }
}
