import * as Result from 'effect/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';
import { doubleToString } from '@ivy/kotlin/Kotlin';
export interface PositiveDouble {
  readonly value: number;
}

const make = valueClass<PositiveDouble, number>('PositiveDouble', 'value');

class PositiveDoubleCompanion extends Exact<number, PositiveDouble> {
  readonly exactName = 'PositiveDouble';

  spec(raw: number): Result.Result<PositiveDouble, string> {
    if (!(raw > 0.0)) return Result.fail(`${doubleToString(raw)} is not > 0`);
    if (!Number.isFinite(raw)) return Result.fail('Is not a finite number');
    return Result.succeed(make(raw));
  }

}

export const PositiveDouble = new PositiveDoubleCompanion();

