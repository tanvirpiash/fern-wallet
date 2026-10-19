import type { Instant } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import { valueClass } from '@ivy/kotlin/ValueClass';
import type { AssociationId } from './primitive/AssociationId';
import type { ColorInt } from './primitive/ColorInt';
import type { IconAsset } from './primitive/IconAsset';
import type { NotBlankTrimmedString } from './primitive/NotBlankTrimmedString';
import type { Reorderable } from './Reorderable';
import type { Identifiable } from './sync/Identifiable';
import type { UniqueId } from './sync/UniqueId';

export interface Tag extends Identifiable<TagId>, Reorderable {
  readonly id: TagId;
  readonly name: NotBlankTrimmedString;
  readonly description: string | null;
  readonly color: ColorInt;
  readonly icon: IconAsset | null;
  readonly orderNum: number;
  readonly creationTimestamp: Instant;
}

export function Tag(p: Tag): Tag {
  return p;
}

export interface TagAssociation extends Identifiable<TagId> {
  readonly id: TagId;
  readonly associatedId: AssociationId;
}

export function TagAssociation(p: TagAssociation): TagAssociation {
  return p;
}

/** @Immutable */
export interface TagId extends UniqueId {
  readonly value: UUID;
}

export const TagId = valueClass<TagId, UUID>('TagId', 'value');
