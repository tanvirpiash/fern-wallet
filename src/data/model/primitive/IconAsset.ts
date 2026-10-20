import * as Result from '../exact/Result';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { Exact } from '../exact/ExactDsl';
import { NotBlankTrimmedString } from './NotBlankTrimmedString';

export interface IconAsset {
  readonly id: string;
}

const make = valueClass<IconAsset, string>('IconAsset', 'id');

class IconAssetCompanion extends Exact<string, IconAsset> {
  readonly exactName = 'IconId';

  spec(raw: string): Result.Result<IconAsset, string> {
    const result = NotBlankTrimmedString.from(raw);
    if (Result.isFailure(result)) return result;
    const notBlankTrimmed = result.success.value;
    if (notBlankTrimmed.includes(' ')) return Result.fail('Cannot contain spaces');
    return Result.succeed(make(notBlankTrimmed.toLowerCase()));
  }
}

export const IconAsset = new IconAssetCompanion();
