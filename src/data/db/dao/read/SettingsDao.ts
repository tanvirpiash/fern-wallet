import * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import { SettingsEntity } from '../../entity/SettingsEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface SettingsDao {
  /** @Query("SELECT * FROM settings LIMIT 1") */
  findFirst(): Effect.Effect<SettingsEntity>;

  /** @Query("SELECT * FROM settings LIMIT 1") */
  findFirstOrNull(): Effect.Effect<SettingsEntity | null>;

  /** @Query("SELECT * FROM settings") */
  findAll(): Effect.Effect<SettingsEntity[]>;

  /** @Query("SELECT * FROM settings WHERE id = :id") */
  findById(id: UUID): Effect.Effect<SettingsEntity | null>;
}

export const SettingsDao: Injectable<SettingsDao> = binding<SettingsDao>(
  'com.ivy.data.db.dao.read.SettingsDao',
  () => RoomDbModule.provideSettingsDao,
);

/** Room-generated implementation. */
export class SettingsDao_Impl implements SettingsDao {
  constructor(private readonly db: RoomDatabase) {}

  findFirst(): Effect.Effect<SettingsEntity> {
    return this.db.queryOne('SELECT * FROM settings LIMIT 1', {}, SettingsEntity).pipe(
      Effect.flatMap((it) =>
        it != null
          ? Effect.succeed(it)
          : // Room throws for a non-null return type when the query result is empty
            Effect.die(
              new IllegalStateException(
                'The query result was empty, but expected a single row to return a NON-NULL object of type <com.ivy.data.db.entity.SettingsEntity>.',
              ),
            ),
      ),
    );
  }

  findFirstOrNull(): Effect.Effect<SettingsEntity | null> {
    return this.db.queryOne('SELECT * FROM settings LIMIT 1', {}, SettingsEntity);
  }

  findAll(): Effect.Effect<SettingsEntity[]> {
    return this.db.query('SELECT * FROM settings', {}, SettingsEntity);
  }

  findById(id: UUID): Effect.Effect<SettingsEntity | null> {
    return this.db.queryOne('SELECT * FROM settings WHERE id = :id', { id }, SettingsEntity);
  }
}
