import * as Result from 'effect/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';
import { doubleToString } from '@ivy/kotlin/Kotlin';
import type { PositiveDouble } from './PositiveDouble';
export interface NonNegativeDouble {
  readonly value: number;
}

const make = valueClass<NonNegativeDouble, number>('NonNegativeDouble', 'value');

class NonNegativeDoubleCompanion extends Exact<number, NonNegativeDouble> {
  readonly exactName = 'NonNegativeDouble';

  spec(raw: number): Result.Result<NonNegativeDouble, string> {
    if (!(raw >= 0.0)) return Result.fail(`${doubleToString(raw)} is not >= 0`);
    if (!Number.isFinite(raw)) return Result.fail('Is not a finite number');
    return Result.succeed(make(raw));
  }

}

export const NonNegativeDouble = new NonNegativeDoubleCompanion();

export function toNonNegative(self: PositiveDouble): NonNegativeDouble {
  return NonNegativeDouble.unsafe(self.value);
}
