import * as Result from '../exact/Result';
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
    const notBlankTrimmed = NotBlankTrimmedString.from(raw);
    if (Result.isFailure(notBlankTrimmed)) return notBlankTrimmed;
    return Result.succeed(make(notBlankTrimmed.success.value.toUpperCase()));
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
