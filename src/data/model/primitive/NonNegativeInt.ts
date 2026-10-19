import * as Result from 'effect/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';
import type { PositiveInt } from './PositiveInt';
export interface NonNegativeInt {
  readonly value: number;
}

const make = valueClass<NonNegativeInt, number>('NonNegativeInt', 'value');

class NonNegativeIntCompanion extends Exact<number, NonNegativeInt> {
  readonly exactName = 'NonNegativeInt';

  spec(raw: number): Result.Result<NonNegativeInt, string> {
    if (!(raw >= 0)) return Result.fail(`${raw} is not >= 0`);
    return Result.succeed(make(raw));
  }

  get Zero(): NonNegativeInt {
    return this.unsafe(0);
  }
}

export const NonNegativeInt = new NonNegativeIntCompanion();

export function toNonNegative(self: PositiveInt): NonNegativeInt {
  return NonNegativeInt.unsafe(self.value);
}
