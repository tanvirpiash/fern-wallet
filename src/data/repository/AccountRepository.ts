import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import * as accounts from '@ivy/features/accounts/logic/accounts';
import type { Account, AccountId } from '../model/Account';
import { fromDomainAccount, toDomainAccount } from './tableModels';

/**
 * @Singleton
 *
 * NOTE(port): domain pass D2a — thin adapter over `@ivy/features/accounts/logic/accounts` (where the `AccountMapper`
 * rules live) with the methods the legacy Acts/Logic still call; goes with D2b/D3. No in-memory cache any more.
 */
export class AccountRepository {
  static readonly Tag = Context.Service<AccountRepository>('com.ivy.data.repository.AccountRepository');
  static readonly layer: Layer.Layer<AccountRepository> = injectable(
    AccountRepository.Tag,
    () => [] as const,
    () => new AccountRepository(),
  );

  findById(id: AccountId): Effect.Effect<Account | null> {
    return Effect.promise(async () => {
      const account = await accounts.findAccount(id.value);
      return account != null ? toDomainAccount(account) : null;
    });
  }

  save(value: Account): Effect.Effect<void> {
    return Effect.promise(() => accounts.saveAccount(fromDomainAccount(value)));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.promise(() => accounts.deleteAllAccounts());
  }
}
