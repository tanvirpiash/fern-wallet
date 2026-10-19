import * as Effect from 'effect/Effect';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import type { DataObserver } from '@ivy/data/DataObserver';
import { FakeSettingsDao } from '@ivy/data/db/dao/fake/FakeSettingsDao';
import type { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import type { WriteAccountDao } from '@ivy/data/db/dao/write/WriteAccountDao';
import { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { Account, AccountId } from '@ivy/data/model/Account';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { fakeRepositoryMemoFactory } from '@ivy/data/repository/fake/FakeRepositoryMemo';
import { AccountMapper } from '@ivy/data/repository/mapper/AccountMapper';
import { UUID } from '@ivy/kotlin/UUID';

describe('AccountRepositoryTest', () => {
  // mockk<AccountDao>() / mockk<WriteAccountDao>() / mockk<DataObserver>(relaxed = true)
  let accountDao: { findById: Mock; findAll: Mock; findMaxOrderNum: Mock };
  let writeAccountDao: {
    save: Mock;
    saveMany: Mock;
    deleteById: Mock;
    deleteAll: Mock;
  };
  let writeEventBus: DataObserver;

  let repository: AccountRepository;

  beforeEach(() => {
    accountDao = { findById: vi.fn(), findAll: vi.fn(), findMaxOrderNum: vi.fn() };
    writeAccountDao = { save: vi.fn(), saveMany: vi.fn(), deleteById: vi.fn(), deleteAll: vi.fn() };
    writeEventBus = { post: vi.fn(() => Effect.void) } as unknown as DataObserver;
    void writeEventBus; // NOTE(port): declared but unused, as in the Kotlin test

    const settingsDao = new FakeSettingsDao();
    repository = new AccountRepository(
      /* mapper = */ new AccountMapper(
        new CurrencyRepository(
          /* settingsDao = */ settingsDao,
          /* writeSettingsDao = */ settingsDao,
          /* dispatchersProvider = */ TestDispatchersProvider,
        ),
      ),
      /* accountDao = */ accountDao as unknown as AccountDao,
      /* writeAccountDao = */ writeAccountDao as unknown as WriteAccountDao,
      /* dispatchersProvider = */ TestDispatchersProvider,
      /* memoFactory = */ fakeRepositoryMemoFactory(),
    );
  });

  it('find by id - null AccountEntity', async () => {
    // given
    const accountId = AccountId(UUID.randomUUID());
    accountDao.findById.mockImplementation((id: UUID) => {
      expect(id).toBe(accountId.value);
      return Effect.succeed(null);
    });

    // when
    const res = await Effect.runPromise(repository.findById(accountId));

    // then
    expect(res).toBe(null);
  });

  it('find by id - valid AccountEntity', async () => {
    // given
    const accountId = AccountId(UUID.randomUUID());
    accountDao.findById.mockImplementation((id: UUID) => {
      expect(id).toBe(accountId.value);
      return Effect.succeed(
        AccountEntity.create({
          name: 'Bank',
          currency: 'BGN',
          color: 1,
          icon: null,
          orderNum: 1.0,
          includeInBalance: true,
          isSynced: true,
          isDeleted: false,
          id: accountId.value,
        }),
      );
    });

    // when
    const res = await Effect.runPromise(repository.findById(accountId));

    // then
    expect(res).toEqual(
      Account({
        id: accountId,
        name: NotBlankTrimmedString.unsafe('Bank'),
        asset: AssetCode.unsafe('BGN'),
        color: ColorInt(1),
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
      }),
    );
  });

  it('find by id - invalid AccountEntity', async () => {
    // given
    const accountId = AccountId(UUID.randomUUID());
    accountDao.findById.mockImplementation((id: UUID) => {
      expect(id).toBe(accountId.value);
      return Effect.succeed(
        AccountEntity.create({
          name: ' ',
          currency: 'BGN',
          color: 1,
          icon: null,
          orderNum: 2.0,
          includeInBalance: true,
          isSynced: true,
          isDeleted: false,
          id: accountId.value,
        }),
      );
    });

    // when
    const res = await Effect.runPromise(repository.findById(accountId));

    // then
    expect(res).toBe(null);
  });

  it('find all not deleted - empty list', async () => {
    // given
    accountDao.findAll.mockImplementation((deleted = false) => {
      expect(deleted).toBe(false);
      return Effect.succeed([]);
    });

    // when
    const res = await Effect.runPromise(repository.findAll());

    // then
    expect(res).toEqual([]);
  });

  it('find all not deleted - list of valid accounts', async () => {
    // given
    const account1Id = AccountId(UUID.randomUUID());
    const account2Id = AccountId(UUID.randomUUID());
    accountDao.findAll.mockImplementation((deleted = false) => {
      expect(deleted).toBe(false);
      return Effect.succeed([
        AccountEntity.create({
          name: 'Bank',
          currency: 'BGN',
          color: 1,
          icon: null,
          orderNum: 1.0,
          includeInBalance: true,
          isSynced: true,
          isDeleted: false,
          id: account1Id.value,
        }),
        AccountEntity.create({
          name: 'Cash',
          currency: 'BGN',
          color: 2,
          icon: null,
          orderNum: 2.0,
          includeInBalance: true,
          isSynced: true,
          isDeleted: false,
          id: account2Id.value,
        }),
      ]);
    });

    // when
    const res = await Effect.runPromise(repository.findAll());

    // then
    expect(res).toEqual([
      Account({
        id: account1Id,
        name: NotBlankTrimmedString.unsafe('Bank'),
        asset: AssetCode.unsafe('BGN'),
        color: ColorInt(1),
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
      }),
      Account({
        id: account2Id,
        name: NotBlankTrimmedString.unsafe('Cash'),
        asset: AssetCode.unsafe('BGN'),
        color: ColorInt(2),
        icon: null,
        includeInBalance: true,
        orderNum: 2.0,
      }),
    ]);
  });

  it('find all not deleted - list with valid and invalid accounts', async () => {
    // given
    const account1Id = AccountId(UUID.randomUUID());
    const account2Id = AccountId(UUID.randomUUID());
    accountDao.findAll.mockImplementation((deleted = false) => {
      expect(deleted).toBe(false);
      return Effect.succeed([
        AccountEntity.create({
          name: 'Bank',
          currency: 'BGN',
          color: 1,
          icon: null,
          orderNum: 1.0,
          includeInBalance: true,
          isSynced: true,
          isDeleted: false,
          id: account1Id.value,
        }),
        AccountEntity.create({
          name: '  ',
          currency: 'BGN',
          color: 2,
          icon: null,
          orderNum: 2.0,
          includeInBalance: true,
          isSynced: true,
          isDeleted: false,
          id: account2Id.value,
        }),
      ]);
    });

    // when
    const res = await Effect.runPromise(repository.findAll());

    // then
    expect(res).toEqual([
      Account({
        id: account1Id,
        name: NotBlankTrimmedString.unsafe('Bank'),
        asset: AssetCode.unsafe('BGN'),
        color: ColorInt(1),
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
      }),
    ]);
  });

  it('finds max order num - no accounts', async () => {
    // given
    accountDao.findMaxOrderNum.mockReturnValue(Effect.succeed(null));

    // when
    const orderNum = await Effect.runPromise(repository.findMaxOrderNum());

    // then
    expect(orderNum).toBe(0.0);
  });

  it('finds max order num - existing account', async () => {
    // given
    accountDao.findMaxOrderNum.mockReturnValue(Effect.succeed(42.0));

    // when
    const orderNum = await Effect.runPromise(repository.findMaxOrderNum());

    // then
    expect(orderNum).toBe(42.0);
  });

  it('save', async () => {
    // given
    const accountId = AccountId(UUID.randomUUID());
    writeAccountDao.save.mockReturnValue(Effect.void);
    const account = Account({
      id: accountId,
      name: NotBlankTrimmedString.unsafe('Bank'),
      asset: AssetCode.unsafe('BGN'),
      color: ColorInt(1),
      icon: null,
      includeInBalance: true,
      orderNum: 1.0,
    });

    // when
    await Effect.runPromise(repository.save(account));

    // then
    expect(writeAccountDao.save).toHaveBeenCalledTimes(1);
    expect(writeAccountDao.save).toHaveBeenCalledWith(
      AccountEntity.create({
        name: 'Bank',
        currency: 'BGN',
        color: 1,
        icon: null,
        orderNum: 1.0,
        includeInBalance: true,
        isSynced: true,
        isDeleted: false,
        id: accountId.value,
      }),
    );
  });

  it('save many', async () => {
    // given
    const account1Id = AccountId(UUID.randomUUID());
    const account2Id = AccountId(UUID.randomUUID());
    writeAccountDao.saveMany.mockReturnValue(Effect.void);
    const accounts = [
      Account({
        id: account1Id,
        name: NotBlankTrimmedString.unsafe('Bank'),
        asset: AssetCode.unsafe('BGN'),
        color: ColorInt(1),
        icon: null,
        includeInBalance: true,
        orderNum: 1.0,
      }),
      Account({
        id: account2Id,
        name: NotBlankTrimmedString.unsafe('Cash'),
        asset: AssetCode.unsafe('BGN'),
        color: ColorInt(2),
        icon: null,
        includeInBalance: true,
        orderNum: 2.0,
      }),
    ];

    // when
    await Effect.runPromise(repository.saveMany(accounts));

    // then
    expect(writeAccountDao.saveMany).toHaveBeenCalledTimes(1);
    expect(writeAccountDao.saveMany).toHaveBeenCalledWith([
      AccountEntity.create({
        name: 'Bank',
        currency: 'BGN',
        color: 1,
        icon: null,
        orderNum: 1.0,
        includeInBalance: true,
        isSynced: true,
        isDeleted: false,
        id: account1Id.value,
      }),
      AccountEntity.create({
        name: 'Cash',
        currency: 'BGN',
        color: 2,
        icon: null,
        orderNum: 2.0,
        includeInBalance: true,
        isSynced: true,
        isDeleted: false,
        id: account2Id.value,
      }),
    ]);
  });

  it('delete by id', async () => {
    // given
    const accountId = AccountId(UUID.randomUUID());
    writeAccountDao.deleteById.mockReturnValue(Effect.void);

    // when
    await Effect.runPromise(repository.deleteById(accountId));

    // then
    expect(writeAccountDao.deleteById).toHaveBeenCalledTimes(1);
    expect(writeAccountDao.deleteById).toHaveBeenCalledWith(accountId.value);
  });

  it('delete all', async () => {
    // given
    writeAccountDao.deleteAll.mockReturnValue(Effect.void);

    // when
    await Effect.runPromise(repository.deleteAll());

    // then
    expect(writeAccountDao.deleteAll).toHaveBeenCalledTimes(1);
    expect(writeAccountDao.deleteAll).toHaveBeenCalledWith();
  });
});
