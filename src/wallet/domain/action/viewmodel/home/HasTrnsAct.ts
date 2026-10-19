import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';

export class HasTrnsAct extends FPAction<void, boolean> {
  static readonly Tag = Context.Service<HasTrnsAct>('com.ivy.wallet.domain.action.viewmodel.home.HasTrnsAct');
  static readonly layer: Layer.Layer<HasTrnsAct> = injectable(
    HasTrnsAct.Tag,
    () => [TransactionDao] as const,
    (transactionDao) => new HasTrnsAct(transactionDao),
  );

  constructor(
    private readonly transactionDao: TransactionDao,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<boolean> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* this.io(() => Effect.map(this.transactionDao.findAll_LIMIT_1(), (it) => it.length !== 0));
      });
  }
}
