import * as Result from 'effect/Result';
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
    return Result.gen(function* () {
      const notBlankTrimmed = (yield* NotBlankTrimmedString.from(raw)).value;
      if (notBlankTrimmed.includes(' ')) return yield* Result.fail('Cannot contain spaces');
      return make(notBlankTrimmed.toLowerCase());
    });
  }
}

export const IconAsset = new IconAssetCompanion();
