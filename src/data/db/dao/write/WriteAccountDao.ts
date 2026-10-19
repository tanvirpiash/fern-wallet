import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { AccountEntity } from '../../entity/AccountEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteAccountDao {
  /** @Upsert */
  save(value: AccountEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(values: readonly AccountEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM accounts WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM accounts") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteAccountDao: Injectable<WriteAccountDao> = binding<WriteAccountDao>(
  'com.ivy.data.db.dao.write.WriteAccountDao',
  () => RoomDbModule.provideWriteAccountDao,
);

/** Room-generated implementation. */
export class WriteAccountDao_Impl implements WriteAccountDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: AccountEntity): Effect.Effect<void> {
    return this.db.upsert(AccountEntity, value);
  }

  saveMany(values: readonly AccountEntity[]): Effect.Effect<void> {
    return this.db.upsert(AccountEntity, values);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM accounts WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM accounts');
  }
}
