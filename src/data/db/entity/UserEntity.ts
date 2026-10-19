import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import type { UUID } from '@ivy/kotlin/UUID';

// TODO: Drop this database table
/**
 * @deprecated Legacy table. Must be dropped
 * @Keep @Serializable @Entity(tableName = "users")
 */
export interface UserEntity {
  /** @ColumnInfo(name = "email") */
  readonly email: string;
  /** @ColumnInfo(name = "authProviderType") */
  readonly authProviderType: string;
  /** @ColumnInfo(name = "firstName") — Kotlin `var` */
  firstName: string;
  /** @ColumnInfo(name = "lastName") */
  readonly lastName: string | null;
  /** @ColumnInfo(name = "profilePicture") */
  readonly profilePicture: string | null;
  /** @ColumnInfo(name = "color") */
  readonly color: number;

  /** @ColumnInfo(name = "testUser") */
  readonly testUser: boolean;

  /** @PrimaryKey @ColumnInfo(name = "id") @Serializable(with = KSerializerUUID::class) — Kotlin `var` */
  id: UUID;
}

export const UserEntity = entity<UserEntity>('users', ['id'], {
  email: Field.string(),
  authProviderType: Field.string(),
  firstName: Field.string(),
  lastName: Field.string().nullable(),
  profilePicture: Field.string().nullable(),
  color: Field.int(),
  testUser: Field.boolean().default(false),
  id: Field.uuid(),
});
