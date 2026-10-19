import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { SettingsEntity } from '../../entity/SettingsEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteSettingsDao {
  /** @Upsert */
  save(value: SettingsEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly SettingsEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM settings WHERE id = :id") */
  deleteById(id: UUID): Effect.Effect<void>;

  /** @Query("DELETE FROM settings") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteSettingsDao: Injectable<WriteSettingsDao> = binding<WriteSettingsDao>(
  'com.ivy.data.db.dao.write.WriteSettingsDao',
  () => RoomDbModule.provideWriteSettingsDao,
);

/** Room-generated implementation. */
export class WriteSettingsDao_Impl implements WriteSettingsDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: SettingsEntity): Effect.Effect<void> {
    return this.db.upsert(SettingsEntity, value);
  }

  saveMany(value: readonly SettingsEntity[]): Effect.Effect<void> {
    return this.db.upsert(SettingsEntity, value);
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return this.db.execute('DELETE FROM settings WHERE id = :id', { id });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM settings');
  }
}
