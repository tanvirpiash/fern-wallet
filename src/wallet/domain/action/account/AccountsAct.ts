import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';

export class AccountsAct extends FPAction<void, ImmutableList<Account>> {
  static readonly Tag = Context.Service<AccountsAct>('com.ivy.wallet.domain.action.account.AccountsAct');
  static readonly layer: Layer.Layer<AccountsAct> = injectable(
    AccountsAct.Tag,
    () => [AccountDao] as const,
    (accountDao) => new AccountsAct(accountDao),
  );

  constructor(
    private readonly accountDao: AccountDao,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<ImmutableList<Account>> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* this.io(() =>
          Effect.map(this.accountDao.findAll(), (it) => toImmutableList(it.map((it) => toLegacyDomain(it)))),
        );
      });
  }
}
