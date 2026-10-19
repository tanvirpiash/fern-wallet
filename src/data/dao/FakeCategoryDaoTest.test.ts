import * as Effect from 'effect/Effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeCategoryDao } from '@ivy/data/db/dao/fake/FakeCategoryDao';
import { CategoryEntity } from '@ivy/data/db/entity/CategoryEntity';
import { UUID } from '@ivy/kotlin/UUID';

describe('FakeCategoryDaoTest', () => {
  let dao: FakeCategoryDao;

  beforeEach(() => {
    dao = new FakeCategoryDao();
  });

  it('find all - not deleted', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: true,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
    ]);
  });

  it('deleted', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: true,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findAll(true));

    // then
    expect(res).toEqual([
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: true,
        id: id2,
      }),
    ]);
  });

  it('empty list', async () => {
    // given
    const categories: CategoryEntity[] = [];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([]);
  });

  it('find by id - existing id', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const category2 = CategoryEntity.create({
      name: 'Fun',
      color: 42,
      icon: null,
      orderNum: 2.0,
      isDeleted: true,
      id: id2,
    });
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      category2,
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findById(id2));

    // then
    expect(res).toEqual(category2);
  });

  it('find by id - not existing id', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: true,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findById(UUID.randomUUID()));

    // then
    expect(res).toBe(null);
  });

  it('find max order num of categories', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: true,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findMaxOrderNum());

    // then
    expect(res).toBe(2.0);
  });

  it('find max order num of empty list', async () => {
    // given
    const categories: CategoryEntity[] = [];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findMaxOrderNum());

    // then
    expect(res).toBe(null);
  });

  it('save - create new', async () => {
    // given
    const id = UUID.randomUUID();
    const category = CategoryEntity.create({
      name: 'Home',
      color: 42,
      icon: null,
      orderNum: 1.0,
      isDeleted: false,
      id: id,
    });

    // when
    await Effect.runPromise(dao.save(category));
    const res = await Effect.runPromise(dao.findById(id));

    // then
    expect(res).toEqual(category);
  });

  it('save - update existing', async () => {
    // given
    const id = UUID.randomUUID();
    const category = CategoryEntity.create({
      name: 'Home',
      color: 42,
      icon: null,
      orderNum: 1.0,
      isDeleted: false,
      id: id,
    });
    const updated = { ...category, name: 'My Home' };

    // when
    await Effect.runPromise(dao.save(category));
    await Effect.runPromise(dao.save(updated));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([updated]);
  });

  it('save many', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: false,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual(categories);
  });

  it('delete by id', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: false,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    await Effect.runPromise(dao.deleteById(id2));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
    ]);
  });

  it('delete all', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const categories = [
      CategoryEntity.create({
        name: 'Home',
        color: 42,
        icon: null,
        orderNum: 1.0,
        isDeleted: false,
        id: id1,
      }),
      CategoryEntity.create({
        name: 'Fun',
        color: 42,
        icon: null,
        orderNum: 2.0,
        isDeleted: true,
        id: id2,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(categories));
    await Effect.runPromise(dao.deleteAll());
    const notDeleted = await Effect.runPromise(dao.findAll(false));
    const deleted = await Effect.runPromise(dao.findAll(true));

    // then
    expect(notDeleted).toEqual([]);
    expect(deleted).toEqual([]);
  });
});
