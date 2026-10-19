import * as Result from 'effect/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';
import { NotBlankTrimmedString } from './NotBlankTrimmedString';

export interface AssetCode {
  readonly code: string;
}

const make = valueClass<AssetCode, string>('AssetCode', 'code');

class AssetCodeCompanion extends Exact<string, AssetCode> {
  readonly exactName = 'AssetCode';

  spec(raw: string): Result.Result<AssetCode, string> {
    return Result.gen(function* () {
      const notBlankTrimmed = yield* NotBlankTrimmedString.from(raw);
      return make(notBlankTrimmed.value.toUpperCase());
    });
  }

  get USD(): AssetCode {
    return this.unsafe('USD');
  }

  get EUR(): AssetCode {
    return this.unsafe('EUR');
  }

  get GBP(): AssetCode {
    return this.unsafe('GBP');
  }
}

export const AssetCode = new AssetCodeCompanion();
