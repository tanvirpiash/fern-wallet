import * as Effect from 'effect/Effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAccountDao } from '@ivy/data/db/dao/fake/FakeAccountDao';
import { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { UUID } from '@ivy/kotlin/UUID';

describe('FakeAccountDaoTest', () => {
  let dao: FakeAccountDao;

  beforeEach(() => {
    dao = new FakeAccountDao();
  });

  it('find by id - existing id', async () => {
    // given
    const id = UUID.randomUUID();
    const account = AccountEntity.create({
      id: id,
      name: 'Bank',
      currency: 'BGN',
      color: 1,
      icon: null,
      includeInBalance: true,
      orderNum: 1.0,
      isSynced: true,
    });

    // when
    await Effect.runPromise(dao.save(account));
    const res = await Effect.runPromise(dao.findById(id));

    // then
    expect(res).toEqual(account);
  });

  it('find by id - not existing id', async () => {
    // given
    const id = UUID.randomUUID();

    // when
    const res = await Effect.runPromise(dao.findById(id));

    // then
    expect(res).toBe(null);
  });

  it('find all - not deleted accounts', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const id3 = UUID.randomUUID();
    const account1 = AccountEntity.create({
      id: id1,
      name: 'Bank',
      currency: 'BGN',
      color: 1,
      icon: null,
      includeInBalance: true,
      orderNum: 1.0,
      isDeleted: false,
    });
    const accounts = [
      account1,
      AccountEntity.create({
        id: id2,
        name: 'Cash',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 2.0,
        isDeleted: true,
      }),
      AccountEntity.create({
        id: id3,
        name: 'Bank 2',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 3.0,
        isDeleted: false,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([
      account1,
      AccountEntity.create({
        id: id3,
        name: 'Bank 2',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 3.0,
        isDeleted: false,
      }),
    ]);
  });

  it('find all - deleted accounts', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const account2 = AccountEntity.create({
      id: id2,
      name: 'Cash',
      currency: 'BGN',
      color: 1,
      icon: null,
      includeInBalance: true,
      orderNum: 2.0,
      isDeleted: true,
    });
    const accounts = [
      AccountEntity.create({
        id: id1,
        name: 'Bank',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
        isDeleted: false,
      }),
      account2,
    ];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    const res = await Effect.runPromise(dao.findAll(true));

    // then
    expect(res).toEqual([account2]);
  });

  it('find all - empty list', async () => {
    // given
    const accounts: AccountEntity[] = [];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([]);
  });

  it('find max order num of accounts', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const accounts = [
      AccountEntity.create({
        id: id1,
        name: 'Bank',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 0.0,
        isDeleted: false,
      }),
      AccountEntity.create({
        id: id2,
        name: 'Cash',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
        isDeleted: false,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    const res = await Effect.runPromise(dao.findMaxOrderNum());

    // then
    expect(res).toBe(1.0);
  });

  it('find max order num of empty list of accounts', async () => {
    // given
    const accounts: AccountEntity[] = [];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    const res = await Effect.runPromise(dao.findMaxOrderNum());

    // then
    expect(res).toBe(null);
  });

  it('save - create new', async () => {
    // given
    const id = UUID.randomUUID();
    const account = AccountEntity.create({
      id: id,
      name: 'Bank',
      currency: 'BGN',
      color: 1,
      icon: null,
      includeInBalance: true,
      orderNum: 0.0,
      isDeleted: false,
    });

    // when
    await Effect.runPromise(dao.save(account));
    const res = await Effect.runPromise(dao.findById(account.id));

    // then
    expect(res).toEqual(account);
  });

  it('save - update existing', async () => {
    // given
    const id = UUID.randomUUID();
    const account = AccountEntity.create({
      id: id,
      name: 'Bank',
      currency: 'BGN',
      color: 1,
      icon: null,
      includeInBalance: true,
      orderNum: 0.0,
      isDeleted: false,
    });

    // when
    await Effect.runPromise(dao.save(account));
    await Effect.runPromise(dao.save({ ...account, name: 'Cash' }));
    const res = await Effect.runPromise(dao.findById(id));

    // then
    expect(res).toEqual(
      AccountEntity.create({
        id: id,
        name: 'Cash',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 0.0,
        isDeleted: false,
      }),
    );
  });

  it('save many', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();
    const accounts = [
      AccountEntity.create({
        id: id1,
        name: 'Bank',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
        isDeleted: false,
      }),
      AccountEntity.create({
        id: id2,
        name: 'Cash',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 2.0,
        isDeleted: false,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual(accounts);
  });

  it('delete by id', async () => {
    // given
    const id = UUID.randomUUID();
    const accounts = [
      AccountEntity.create({
        id: id,
        name: 'Bank',
        currency: 'BGN',
        color: 1,
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
        isDeleted: false,
      }),
    ];

    // when
    await Effect.runPromise(dao.saveMany(accounts));
    await Effect.runPromise(dao.deleteById(id));
    const res = await Effect.runPromise(dao.findAll(false));

    // then
    expect(res).toEqual([]);
  });

  it('delete all', async () => {
    // given
    const id1 = UUID.randomUUID();
    const id2 = UUID.randomUUID();

    // when
    await Effect.runPromise(
      dao.saveMany([
        AccountEntity.create({
          id: id1,
          name: 'Bank',
          currency: 'BGN',
          color: 1,
          icon: null,
          includeInBalance: true,
          orderNum: 1.0,
          isDeleted: false,
        }),
        AccountEntity.create({
          id: id2,
          name: 'Cash',
          currency: 'BGN',
          color: 1,
          icon: null,
          includeInBalance: true,
          orderNum: 2.0,
          isDeleted: true,
        }),
      ]),
    );
    await Effect.runPromise(dao.deleteAll());
    const notDeleted = await Effect.runPromise(dao.findAll(false));
    const deleted = await Effect.runPromise(dao.findAll(true));

    // then
    expect(notDeleted).toEqual([]);
    expect(deleted).toEqual([]);
  });
});
