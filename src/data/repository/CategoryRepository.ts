import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { mapNotNull, maxOfOrNull, sortedBy } from '@ivy/kotlin/collections';
import { DataWriteEvent } from '../DataObserver';
import { CategoryDao } from '../db/dao/read/CategoryDao';
import { WriteCategoryDao } from '../db/dao/write/WriteCategoryDao';
import type { Category, CategoryId } from '../model/Category';
import { CategoryMapper } from './mapper/CategoryMapper';
import { RepositoryMemoFactory, type RepositoryMemo } from './RepositoryMemo';

/** @Singleton */
export class CategoryRepository {
  static readonly Tag = Context.Service<CategoryRepository>('com.ivy.data.repository.CategoryRepository');
  static readonly layer: Layer.Layer<CategoryRepository> = injectable(
    CategoryRepository.Tag,
    () => [CategoryMapper, WriteCategoryDao, CategoryDao, DispatchersProvider, RepositoryMemoFactory] as const,
    (mapper, writeCategoryDao, categoryDao, dispatchersProvider, memoFactory) =>
      new CategoryRepository(mapper, writeCategoryDao, categoryDao, dispatchersProvider, memoFactory),
  );

  private readonly memo: RepositoryMemo<Category, CategoryId>;

  constructor(
    private readonly mapper: CategoryMapper,
    private readonly writeCategoryDao: WriteCategoryDao,
    private readonly categoryDao: CategoryDao,
    private readonly dispatchersProvider: DispatchersProvider,
    memoFactory: RepositoryMemoFactory,
  ) {
    this.memo = memoFactory.createMemo<Category, CategoryId>(
      /* table = */ 'categories',
      /* getDataWriteSaveEvent = */ (categories) => DataWriteEvent.SaveCategories({ categories }),
      /* getDateWriteDeleteEvent = */ (operation) => DataWriteEvent.DeleteCategories({ operation }),
    );
  }

  findAll(): Effect.Effect<readonly Category[]> {
    return this.memo.findAll(
      /* findAllOperation = */ () =>
        Effect.map(this.categoryDao.findAll(), (entities) =>
          mapNotNull(entities, (it) => Result.getOrNull(this.mapper.toDomain(it))),
        ),
      /* sortMemo = */ (self) => sortedBy(self, (it) => it.orderNum),
    );
  }

  findById(id: CategoryId): Effect.Effect<Category | null> {
    return this.memo.findById(id, () =>
      Effect.map(this.categoryDao.findById(id.value), (it) =>
        it != null ? Result.getOrNull(this.mapper.toDomain(it)) : null,
      ),
    );
  }

  findMaxOrderNum(): Effect.Effect<number> {
    return Effect.suspend(() =>
      this.memo.findAllMemoized
        ? Effect.succeed(maxOfOrNull(this.memo.items.values(), (acc) => acc.orderNum) ?? 0.0)
        : Effect.map(this.categoryDao.findMaxOrderNum(), (it) => it ?? 0.0),
    );
  }

  save(value: Category): Effect.Effect<void> {
    return this.memo.save(value, (it) => this.writeCategoryDao.save(this.mapper.toEntity(it)));
  }

  saveMany(values: readonly Category[]): Effect.Effect<void> {
    return this.memo.saveMany(values, () =>
      this.writeCategoryDao.saveMany(values.map((it) => this.mapper.toEntity(it))),
    );
  }

  deleteById(id: CategoryId): Effect.Effect<void> {
    return this.memo.deleteById(id, () => this.writeCategoryDao.deleteById(id.value));
  }

  deleteAll(): Effect.Effect<void> {
    return this.memo.deleteAll(() => this.writeCategoryDao.deleteAll());
  }
}
