import * as Result from 'effect/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';

export interface NonNegativeLong {
  readonly value: number;
}

const make = valueClass<NonNegativeLong, number>('NonNegativeLong', 'value');

class NonNegativeLongCompanion extends Exact<number, NonNegativeLong> {
  readonly exactName = 'NonNegativeLong';

  spec(raw: number): Result.Result<NonNegativeLong, string> {
    if (!(raw >= 0)) return Result.fail(`${raw} is not >= 0`);
    return Result.succeed(make(raw));
  }

  get Zero(): NonNegativeLong {
    return this.unsafe(0);
  }
}

export const NonNegativeLong = new NonNegativeLongCompanion();

/** Kotlin `fun Long.toNonNegative()` */
export function toNonNegative(self: number): NonNegativeLong {
  return NonNegativeLong.unsafe(self);
}
