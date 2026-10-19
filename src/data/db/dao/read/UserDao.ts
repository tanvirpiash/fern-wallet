import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { UserEntity } from '../../entity/UserEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/**
 * @deprecated No longer needed, must be removed.
 * @Dao
 */
export interface UserDao {
  /** @Insert(onConflict = OnConflictStrategy.REPLACE) */
  save(user: UserEntity): Effect.Effect<void>;

  /** @Query("SELECT * FROM users WHERE id = :userId") */
  findById(userId: UUID): Effect.Effect<UserEntity | null>;

  /** @Query("DELETE FROM users") */
  deleteAll(): Effect.Effect<void>;
}

export const UserDao: Injectable<UserDao> = binding<UserDao>(
  'com.ivy.data.db.dao.read.UserDao',
  () => RoomDbModule.provideUserDao,
);

/** Room-generated implementation. */
export class UserDao_Impl implements UserDao {
  constructor(private readonly db: RoomDatabase) {}

  save(user: UserEntity): Effect.Effect<void> {
    return this.db.insertReplace(UserEntity, user);
  }

  findById(userId: UUID): Effect.Effect<UserEntity | null> {
    return this.db.queryOne('SELECT * FROM users WHERE id = :userId', { userId }, UserEntity);
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM users');
  }
}
