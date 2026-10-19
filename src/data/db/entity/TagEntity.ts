import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Instant } from '@ivy/java/time';

/** @Keep @Serializable @Entity(tableName = "tags") */
export interface TagEntity {
  /** @PrimaryKey @Serializable(with = KSerializerUUID::class) */
  readonly id: UUID;

  readonly name: string;
  readonly description: string | null;

  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;

  /** @SerialName("creationTime") @Serializable(with = KSerializerInstant::class) */
  readonly dateTime: Instant;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /**
   * @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility
   * @SerialName("lastSyncTime") @Serializable(with = KSerializerInstant::class)
   */
  readonly lastSyncedTime: Instant;
}

export const TagEntity = entity<TagEntity>('tags', ['id'], {
  id: Field.uuid(),
  name: Field.string(),
  description: Field.string().nullable(),
  color: Field.int(),
  icon: Field.string().nullable(),
  orderNum: Field.double(),
  dateTime: Field.instant().named('creationTime'),
  isDeleted: Field.boolean(),
  lastSyncedTime: Field.instant().named('lastSyncTime'),
});
