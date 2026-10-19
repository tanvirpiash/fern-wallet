import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Instant } from '@ivy/java/time';

/** @Keep @Serializable @Entity(tableName = "tags_association", primaryKeys = ["tagId", "associatedId"]) */
export interface TagAssociationEntity {
  /** @Serializable(with = KSerializerUUID::class) */
  readonly tagId: UUID;

  /** @Serializable(with = KSerializerUUID::class) */
  readonly associatedId: UUID;

  /**
   * @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility
   * @SerialName("lastSyncTime") @Serializable(with = KSerializerInstant::class)
   */
  readonly lastSyncedTime: Instant;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;
}

export const TagAssociationEntity = entity<TagAssociationEntity>('tags_association', ['tagId', 'associatedId'], {
  tagId: Field.uuid(),
  associatedId: Field.uuid(),
  lastSyncedTime: Field.instant().named('lastSyncTime'),
  isDeleted: Field.boolean(),
});
