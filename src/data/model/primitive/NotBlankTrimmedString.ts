import * as Result from '../exact/Result';
import { isNotBlank } from '@ivy/kotlin/Kotlin';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';

export interface NotBlankTrimmedString {
  readonly value: string;
}

const make = valueClass<NotBlankTrimmedString, string>('NotBlankTrimmedString', 'value');

class NotBlankTrimmedStringCompanion extends Exact<string, NotBlankTrimmedString> {
  readonly exactName = 'NotBlankTrimmedString';

  spec(raw: string): Result.Result<NotBlankTrimmedString, string> {
    const trimmed = raw.trim();
    if (!isNotBlank(trimmed)) return Result.fail('Cannot be blank');
    return Result.succeed(make(trimmed));
  }

  is = make.is;
}

export const NotBlankTrimmedString = new NotBlankTrimmedStringCompanion();
