import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { UUID } from '@ivy/kotlin/UUID';
import { CategoryEntity } from '../../entity/CategoryEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface CategoryDao {
  /** @Query("SELECT * FROM categories WHERE isDeleted = :deleted ORDER BY orderNum ASC") */
  findAll(deleted?: boolean): Effect.Effect<CategoryEntity[]>;

  /** @Query("SELECT * FROM categories WHERE id = :id") */
  findById(id: UUID): Effect.Effect<CategoryEntity | null>;

  /** @Query("SELECT MAX(orderNum) FROM categories") */
  findMaxOrderNum(): Effect.Effect<number | null>;
}

export const CategoryDao: Injectable<CategoryDao> = binding<CategoryDao>(
  'com.ivy.data.db.dao.read.CategoryDao',
  () => RoomDbModule.provideCategoryDao,
);

/** Room-generated implementation. */
export class CategoryDao_Impl implements CategoryDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(deleted = false): Effect.Effect<CategoryEntity[]> {
    return this.db.query(
      'SELECT * FROM categories WHERE isDeleted = :deleted ORDER BY orderNum ASC',
      { deleted },
      CategoryEntity,
    );
  }

  findById(id: UUID): Effect.Effect<CategoryEntity | null> {
    return this.db.queryOne('SELECT * FROM categories WHERE id = :id', { id }, CategoryEntity);
  }

  findMaxOrderNum(): Effect.Effect<number | null> {
    return this.db.queryScalar<number | null>('SELECT MAX(orderNum) FROM categories');
  }
}
