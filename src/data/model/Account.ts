import type { UUID } from '@ivy/kotlin/UUID';
import { valueClass } from '@ivy/kotlin/ValueClass';
import type { AssetCode } from './primitive/AssetCode';
import type { ColorInt } from './primitive/ColorInt';
import type { IconAsset } from './primitive/IconAsset';
import type { NotBlankTrimmedString } from './primitive/NotBlankTrimmedString';
import type { Reorderable } from './Reorderable';
import type { Identifiable } from './sync/Identifiable';
import type { UniqueId } from './sync/UniqueId';

export interface AccountId extends UniqueId {
  readonly value: UUID;
}

export const AccountId = valueClass<AccountId, UUID>('AccountId', 'value');

export interface Account extends Identifiable<AccountId>, Reorderable {
  readonly id: AccountId;
  readonly name: NotBlankTrimmedString;
  readonly asset: AssetCode;
  readonly color: ColorInt;
  readonly icon: IconAsset | null;
  readonly includeInBalance: boolean;
  readonly orderNum: number;
}

export function Account(p: Account): Account {
  return p;
}
