import * as Result from '../exact/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';
import { doubleToString } from '@ivy/kotlin/Kotlin';
export interface NonZeroDouble {
  readonly value: number;
}

const make = valueClass<NonZeroDouble, number>('NonZeroDouble', 'value');

class NonZeroDoubleCompanion extends Exact<number, NonZeroDouble> {
  readonly exactName = 'NonZeroDouble';

  spec(raw: number): Result.Result<NonZeroDouble, string> {
    if (!(raw !== 0.0)) return Result.fail(`${doubleToString(raw)} is zero! It should be non-zero`);
    if (!Number.isFinite(raw)) return Result.fail('Is not a finite number');
    return Result.succeed(make(raw));
  }
}

export const NonZeroDouble = new NonZeroDoubleCompanion();
