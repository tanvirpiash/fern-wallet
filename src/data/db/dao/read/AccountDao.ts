import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { AccountEntity } from '../../entity/AccountEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface AccountDao {
  /** @Query("SELECT * FROM accounts WHERE isDeleted = :deleted ORDER BY orderNum ASC") */
  findAll(deleted?: boolean): Effect.Effect<AccountEntity[]>;

  /** @Query("SELECT * FROM accounts WHERE id = :id") */
  findById(id: UUID): Effect.Effect<AccountEntity | null>;

  /** @Query("SELECT MAX(orderNum) FROM accounts") */
  findMaxOrderNum(): Effect.Effect<number | null>;
}

export const AccountDao: Injectable<AccountDao> = binding<AccountDao>(
  'com.ivy.data.db.dao.read.AccountDao',
  () => RoomDbModule.provideAccountDao,
);

/** Room-generated implementation. */
export class AccountDao_Impl implements AccountDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(deleted = false): Effect.Effect<AccountEntity[]> {
    return this.db.query(
      'SELECT * FROM accounts WHERE isDeleted = :deleted ORDER BY orderNum ASC',
      { deleted },
      AccountEntity,
    );
  }

  findById(id: UUID): Effect.Effect<AccountEntity | null> {
    return this.db.queryOne('SELECT * FROM accounts WHERE id = :id', { id }, AccountEntity);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return this.db.queryScalar<number | null>('SELECT MAX(orderNum) FROM accounts');
  }
}
