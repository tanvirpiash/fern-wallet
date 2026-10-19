import * as Result from 'effect/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';

export interface PositiveInt {
  readonly value: number;
}

const make = valueClass<PositiveInt, number>('PositiveInt', 'value');

class PositiveIntCompanion extends Exact<number, PositiveInt> {
  readonly exactName = 'PositiveInt';

  spec(raw: number): Result.Result<PositiveInt, string> {
    if (!(raw > 0)) return Result.fail(`${raw} is not > 0`);
    return Result.succeed(make(raw));
  }

}

export const PositiveInt = new PositiveIntCompanion();

