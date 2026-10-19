import * as Effect from 'effect/Effect';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import type { CategoryDao } from '@ivy/data/db/dao/read/CategoryDao';
import type { WriteCategoryDao } from '@ivy/data/db/dao/write/WriteCategoryDao';
import { CategoryEntity } from '@ivy/data/db/entity/CategoryEntity';
import { Category, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { fakeRepositoryMemoFactory } from '@ivy/data/repository/fake/FakeRepositoryMemo';
import { CategoryMapper } from '@ivy/data/repository/mapper/CategoryMapper';
import { UUID } from '@ivy/kotlin/UUID';

describe('CategoryRepositoryTest', () => {
  // mockk<CategoryDao>() / mockk<WriteCategoryDao>()
  let categoryDao: { findAll: Mock; findById: Mock; findMaxOrderNum: Mock };
  let writeCategoryDao: { save: Mock; saveMany: Mock; deleteById: Mock; deleteAll: Mock };

  let repository: CategoryRepository;

  beforeEach(() => {
    categoryDao = { findAll: vi.fn(), findById: vi.fn(), findMaxOrderNum: vi.fn() };
    writeCategoryDao = { save: vi.fn(), saveMany: vi.fn(), deleteById: vi.fn(), deleteAll: vi.fn() };

    repository = new CategoryRepository(
      /* mapper = */ new CategoryMapper(),
      /* writeCategoryDao = */ writeCategoryDao as unknown as WriteCategoryDao,
      /* categoryDao = */ categoryDao as unknown as CategoryDao,
      /* dispatchersProvider = */ TestDispatchersProvider,
      /* memoFactory = */ fakeRepositoryMemoFactory(),
    );
  });

  it('find all not deleted - empty list', async () => {
    // given
    categoryDao.findAll.mockImplementation((deleted = false) => {
      expect(deleted).toBe(false);
      return Effect.succeed([]);
    });

    // when
    const res = await Effect.runPromise(repository.findAll());

    // then
    expect(res).toEqual([]);
  });

  it('find all not deleted - valid and invalid categories', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id3 = UUID.randomUUID();
    categoryDao.findAll.mockImplementation((deleted = false) => {
      expect(deleted).toBe(false);
      return Effect.succeed([
        CategoryEntity.create({
          name: 'Home',
          color: 42,
          icon: null,
          orderNum: 0.0,
          isSynced: true,
          isDeleted: false,
          id: id1,
        }),
        CategoryEntity.create({
          name: '',
          color: 42,
          icon: null,
          orderNum: 1.0,
          isSynced: true,
          isDeleted: false,
          id: UUID.randomUUID(),
        }),
        CategoryEntity.create({
          name: 'Fun',
          color: 42,
          icon: null,
          orderNum: 2.0,
          isSynced: true,
          isDeleted: false,
          id: id3,
        }),
      ]);
    });

    // when
    const res = await Effect.runPromise(repository.findAll());

    // then
    expect(res).toEqual([
      Category({
        name: NotBlankTrimmedString.unsafe('Home'),
        color: ColorInt(42),
        icon: null,
        orderNum: 0.0,
        id: CategoryId(id1),
      }),
      Category({
        name: NotBlankTrimmedString.unsafe('Fun'),
        color: ColorInt(42),
        icon: null,
        orderNum: 2.0,
        id: CategoryId(id3),
      }),
    ]);
  });

  it('find by id - null CategoryEntity', async () => {
    // given
    const id = UUID.randomUUID();
    categoryDao.findById.mockImplementation((it: UUID) => {
      expect(it).toBe(id);
      return Effect.succeed(null);
    });

    // when
    const category = await Effect.runPromise(repository.findById(CategoryId(id)));

    // then
    expect(category).toBe(null);
  });

  it('find by id - valid CategoryEntity', async () => {
    // given
    const id = UUID.randomUUID();
    categoryDao.findById.mockImplementation((it: UUID) => {
      expect(it).toBe(id);
      return Effect.succeed(
        CategoryEntity.create({
          name: 'Home',
          color: 42,
          icon: null,
          orderNum: 0.0,
          isSynced: true,
          isDeleted: false,
          id: id,
        }),
      );
    });

    // when
    const category = await Effect.runPromise(repository.findById(CategoryId(id)));

    // then
    expect(category).toEqual(
      Category({
        name: NotBlankTrimmedString.unsafe('Home'),
        color: ColorInt(42),
        icon: null,
        orderNum: 0.0,
        id: CategoryId(id),
      }),
    );
  });

  it('find by id - invalid CategoryEntity', async () => {
    // given
    const id = UUID.randomUUID();
    categoryDao.findById.mockImplementation((it: UUID) => {
      expect(it).toBe(id);
      return Effect.succeed(
        CategoryEntity.create({
          name: '',
          color: 42,
          icon: null,
          orderNum: 1.0,
          isSynced: true,
          isDeleted: false,
          id: UUID.randomUUID(),
        }),
      );
    });

    // when
    const category = await Effect.runPromise(repository.findById(CategoryId(id)));

    // then
    expect(category).toBe(null);
  });

  it('find max order num - null from the source', async () => {
    // given
    categoryDao.findMaxOrderNum.mockReturnValue(Effect.succeed(null));

    // when
    const num = await Effect.runPromise(repository.findMaxOrderNum());

    // then
    expect(num).toBe(0.0);
  });

  it('find max order num - number from the source', async () => {
    // given
    categoryDao.findMaxOrderNum.mockReturnValue(Effect.succeed(15.0));

    // when
    const num = await Effect.runPromise(repository.findMaxOrderNum());

    // then
    expect(num).toBe(15.0);
  });

  it('save', async () => {
    // given
    const id = UUID.randomUUID();
    const category = Category({
      name: NotBlankTrimmedString.unsafe('Home'),
      color: ColorInt(42),
      icon: null,
      orderNum: 3.0,
      id: CategoryId(id),
    });
    writeCategoryDao.save.mockReturnValue(Effect.void);

    // when
    await Effect.runPromise(repository.save(category));

    // then
    expect(writeCategoryDao.save).toHaveBeenCalledTimes(1);
    expect(writeCategoryDao.save).toHaveBeenCalledWith(
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 3.0,
        isSynced: true,
        isDeleted: false,
        id: id,
      }),
    );
  });

  it('save many', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const id3 = UUID.randomUUID();
    const categories = [
      Category({
        name: NotBlankTrimmedString.unsafe('Home'),
        color: ColorInt(42),
        icon: null,
        orderNum: 3.0,
        id: CategoryId(id1),
      }),
      Category({
        name: NotBlankTrimmedString.unsafe('Fun'),
        color: ColorInt(42),
        icon: null,
        orderNum: 4.0,
        id: CategoryId(id2),
      }),
      Category({
        name: NotBlankTrimmedString.unsafe('Health'),
        color: ColorInt(42),
        icon: null,
        orderNum: 5.0,
        id: CategoryId(id3),
      }),
    ];
    writeCategoryDao.saveMany.mockReturnValue(Effect.void);

    // when
    await Effect.runPromise(repository.saveMany(categories));

    // then
    expect(writeCategoryDao.saveMany).toHaveBeenCalledTimes(1);
    expect(writeCategoryDao.saveMany).toHaveBeenCalledWith([
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 3.0,
        isSynced: true,
        isDeleted: false,
        id: id1,
      }),

      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 4.0,
        isSynced: true,
        isDeleted: false,
        id: id2,
      }),

      CategoryEntity.create({
        name: 'Health',
        color: 42,
        icon: null,
        orderNum: 5.0,
        isSynced: true,
        isDeleted: false,
        id: id3,
      }),
    ]);
  });

  it('delete by id', async () => {
    // given
    const categoryId = CategoryId(UUID.randomUUID());
    writeCategoryDao.deleteById.mockReturnValue(Effect.void);

    // when
    await Effect.runPromise(repository.deleteById(categoryId));

    // then
    expect(writeCategoryDao.deleteById).toHaveBeenCalledTimes(1);
    expect(writeCategoryDao.deleteById).toHaveBeenCalledWith(categoryId.value);
  });

  it('delete all', async () => {
    // given
    writeCategoryDao.deleteAll.mockReturnValue(Effect.void);

    // when
    await Effect.runPromise(repository.deleteAll());

    // then
    expect(writeCategoryDao.deleteAll).toHaveBeenCalledTimes(1);
    expect(writeCategoryDao.deleteAll).toHaveBeenCalledWith();
  });
});
