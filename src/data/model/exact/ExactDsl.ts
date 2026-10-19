import * as Result from 'effect/Result';
import { IllegalArgumentException } from '@ivy/kotlin/Kotlin';

export class ExactError extends IllegalArgumentException {
  constructor(msg: string) {
    super(msg);
    this.name = 'ExactError';
  }
}

export abstract class Exact<Value, ExactValue> {
  abstract readonly exactName: string;

  /** Kotlin `fun Raise<String>.spec(raw: Value): ExactValue` */
  abstract spec(raw: Value): Result.Result<ExactValue, string>;

  from(value: Value): Result.Result<ExactValue, string> {
    return Result.mapError(this.spec(value), (it) => `${this.exactName} error: ${it}`);
  }

  /**
   * Turns a [Value] into an [ExactError] if it matches the spec.
   * Otherwise throws a runtime exception.
   * @throws ExactError if the [value] doesn't match the spec.
   */
  unsafe(value: Value): ExactValue {
    return Result.match(this.from(value), {
      onFailure: (it) => {
        throw new ExactError(it);
      },
      onSuccess: (it) => it,
    });
  }
}
