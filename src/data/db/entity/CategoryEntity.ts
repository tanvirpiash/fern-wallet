import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';

/** @Keep @Serializable @Entity(tableName = "categories") */
export interface CategoryEntity {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /** @PrimaryKey */
  readonly id: UUID;
}

export const CategoryEntity = entity<CategoryEntity>('categories', ['id'], {
  name: Field.string(),
  color: Field.int(),
  icon: Field.string().nullable().default(null),
  orderNum: Field.double().default(0.0),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
