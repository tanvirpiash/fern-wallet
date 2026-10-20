import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { maxOfOrNull, sortedBy } from '@ivy/kotlin/collections';
import { DataWriteEvent } from '../DataObserver';
import { AccountDao } from '../db/dao/read/AccountDao';
import { WriteAccountDao } from '../db/dao/write/WriteAccountDao';
import type { Account, AccountId } from '../model/Account';
import { AccountMapper } from './mapper/AccountMapper';
import { RepositoryMemoFactory, type RepositoryMemo } from './RepositoryMemo';

/** @Singleton */
export class AccountRepository {
  static readonly Tag = Context.Service<AccountRepository>('com.ivy.data.repository.AccountRepository');
  static readonly layer: Layer.Layer<AccountRepository> = injectable(
    AccountRepository.Tag,
    () => [AccountMapper, AccountDao, WriteAccountDao, DispatchersProvider, RepositoryMemoFactory] as const,
    (mapper, accountDao, writeAccountDao, dispatchersProvider, memoFactory) =>
      new AccountRepository(mapper, accountDao, writeAccountDao, dispatchersProvider, memoFactory),
  );

  private readonly memo: RepositoryMemo<Account, AccountId>;

  constructor(
    private readonly mapper: AccountMapper,
    private readonly accountDao: AccountDao,
    private readonly writeAccountDao: WriteAccountDao,
    private readonly dispatchersProvider: DispatchersProvider,
    memoFactory: RepositoryMemoFactory,
  ) {
    this.memo = memoFactory.createMemo<Account, AccountId>(
      /* table = */ 'accounts',
      /* getDataWriteSaveEvent = */ (accounts) => DataWriteEvent.SaveAccounts({ accounts }),
      /* getDateWriteDeleteEvent = */ (operation) => DataWriteEvent.DeleteAccounts({ operation }),
    );
  }

  findById(id: AccountId): Effect.Effect<Account | null> {
    return this.memo.findById(id, () =>
      Effect.gen({ self: this }, function* () {
        const it = yield* this.accountDao.findById(id.value);
        return it != null ? Result.getOrNull(yield* this.mapper.toDomain(it)) : null;
      }),
    );
  }

  findAll(): Effect.Effect<readonly Account[]> {
    return this.memo.findAll(
      /* findAllOperation = */ () =>
        Effect.gen({ self: this }, function* () {
          const out: Account[] = [];
          for (const it of yield* this.accountDao.findAll()) {
            const account = Result.getOrNull(yield* this.mapper.toDomain(it));
            if (account != null) out.push(account);
          }
          return out;
        }),
      /* sortMemo = */ (self) => sortedBy(self, (it) => it.orderNum),
    );
  }

  findMaxOrderNum(): Effect.Effect<number> {
    return Effect.suspend(() =>
      this.memo.findAllMemoized
        ? Effect.succeed(maxOfOrNull(this.memo.items.values(), (acc) => acc.orderNum) ?? 0.0)
        : Effect.map(this.accountDao.findMaxOrderNum(), (it) => it ?? 0.0),
    );
  }

  save(value: Account): Effect.Effect<void> {
    return this.memo.save(value, (it) => this.writeAccountDao.save(this.mapper.toEntity(it)));
  }

  saveMany(values: readonly Account[]): Effect.Effect<void> {
    return this.memo.saveMany(values, (it) => this.writeAccountDao.saveMany(it.map((it) => this.mapper.toEntity(it))));
  }

  deleteById(id: AccountId): Effect.Effect<void> {
    return this.memo.deleteById(id, () => this.writeAccountDao.deleteById(id.value));
  }

  deleteAll(): Effect.Effect<void> {
    return this.memo.deleteAll(/* deleteAllOperation = */ () => this.writeAccountDao.deleteAll());
  }
}
