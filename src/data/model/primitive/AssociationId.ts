import type { UUID } from '@ivy/kotlin/UUID';
import { valueClass } from '@ivy/kotlin/ValueClass';
import type { UniqueId } from '../sync/UniqueId';

export interface AssociationId extends UniqueId {
  readonly value: UUID;
}

export const AssociationId = valueClass<AssociationId, UUID>('AssociationId', 'value');
