import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';

export class AllTrnsAct extends FPAction<void, Transaction[]> {
  static readonly Tag = Context.Service<AllTrnsAct>('com.ivy.wallet.domain.action.transaction.AllTrnsAct');
  static readonly layer: Layer.Layer<AllTrnsAct> = injectable(
    AllTrnsAct.Tag,
    () => [TransactionRepository] as const,
    (transactionRepository) => new AllTrnsAct(transactionRepository),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<Transaction[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* this.transactionRepository.findAll();
      });
  }
}
