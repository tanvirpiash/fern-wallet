import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';

/** @Keep @Serializable @Entity(tableName = "accounts") */
export interface AccountEntity {
  readonly name: string;
  readonly currency: string | null;
  readonly color: number;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly includeInBalance: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;
  /** @PrimaryKey */
  readonly id: UUID;
}

export const AccountEntity = entity<AccountEntity>('accounts', ['id'], {
  name: Field.string(),
  currency: Field.string().nullable().default(null),
  color: Field.int(),
  icon: Field.string().nullable().default(null),
  orderNum: Field.double().default(0.0),
  includeInBalance: Field.boolean().default(true),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
