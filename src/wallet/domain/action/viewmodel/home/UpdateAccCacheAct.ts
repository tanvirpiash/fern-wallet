import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import type { Account } from '@ivy/legacy/datamodel/Account';

export class UpdateAccCacheAct extends FPAction<readonly Account[], readonly Account[]> {
  static readonly Tag = Context.Service<UpdateAccCacheAct>(
    'com.ivy.wallet.domain.action.viewmodel.home.UpdateAccCacheAct',
  );
  static readonly layer: Layer.Layer<UpdateAccCacheAct> = injectable(
    UpdateAccCacheAct.Tag,
    () => [IvyWalletCtx] as const,
    (ivyWalletCtx) => new UpdateAccCacheAct(ivyWalletCtx),
  );

  constructor(private readonly ivyWalletCtx: IvyWalletCtx) {
    super();
  }

  protected override compose(input: readonly Account[]): () => Effect.Effect<readonly Account[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        const accounts = input;

        this.ivyWalletCtx.accountMap.clear();
        for (const [k, v] of accounts.map((it) => [it.id, it] as const)) this.ivyWalletCtx.accountMap.set(k, v);

        return accounts;
      });
  }
}
