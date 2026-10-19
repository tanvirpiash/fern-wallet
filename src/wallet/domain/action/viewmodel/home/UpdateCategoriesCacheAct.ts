import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Category } from '@ivy/data/model/Category';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';

export class UpdateCategoriesCacheAct extends FPAction<readonly Category[], readonly Category[]> {
  static readonly Tag = Context.Service<UpdateCategoriesCacheAct>(
    'com.ivy.wallet.domain.action.viewmodel.home.UpdateCategoriesCacheAct',
  );
  static readonly layer: Layer.Layer<UpdateCategoriesCacheAct> = injectable(
    UpdateCategoriesCacheAct.Tag,
    () => [IvyWalletCtx] as const,
    (ivyWalletCtx) => new UpdateCategoriesCacheAct(ivyWalletCtx),
  );

  constructor(private readonly ivyWalletCtx: IvyWalletCtx) {
    super();
  }

  protected override compose(input: readonly Category[]): () => Effect.Effect<readonly Category[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        const categories = input;

        this.ivyWalletCtx.categoryMap.clear();
        for (const [k, v] of categories.map((it) => [it.id.value, it] as const))
          this.ivyWalletCtx.categoryMap.set(k, v);

        return categories;
      });
  }
}
