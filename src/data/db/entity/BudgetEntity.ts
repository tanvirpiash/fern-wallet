import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';

/** @Keep @Serializable @Entity(tableName = "budgets") */
export interface BudgetEntity {
  readonly name: string;
  readonly amount: number;

  readonly categoryIdsSerialized: string | null;
  readonly accountIdsSerialized: string | null;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  readonly orderId: number;
  /** @PrimaryKey */
  readonly id: UUID;
}

export const BudgetEntity = entity<BudgetEntity>('budgets', ['id'], {
  name: Field.string(),
  amount: Field.double(),
  categoryIdsSerialized: Field.string().nullable(),
  accountIdsSerialized: Field.string().nullable(),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  orderId: Field.double(),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
