import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import type { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';

export class AccountByIdAct extends FPAction<UUID, Account | null> {
  static readonly Tag = Context.Service<AccountByIdAct>('com.ivy.wallet.domain.action.account.AccountByIdAct');
  static readonly layer: Layer.Layer<AccountByIdAct> = injectable(
    AccountByIdAct.Tag,
    () => [AccountDao] as const,
    (accountDao) => new AccountByIdAct(accountDao),
  );

  constructor(
    private readonly accountDao: AccountDao,
  ) {
    super();
  }

  /** @deprecated Legacy code. Don't use it, please. */
  protected override compose(input: UUID): () => Effect.Effect<Account | null> {
    return then(
      () =>
        Effect.gen(function* () {
          return input; // accountId
        }),
      (id: UUID) => this.accountDao.findById(id),
      (it: AccountEntity | null) => (it != null ? toLegacyDomain(it) : null),
    );
  }
}
