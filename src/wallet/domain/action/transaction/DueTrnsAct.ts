import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import type { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';

export class DueTrnsAct extends FPAction<ClosedTimeRange, Transaction[]> {
  static readonly Tag = Context.Service<DueTrnsAct>('com.ivy.wallet.domain.action.transaction.DueTrnsAct');
  static readonly layer: Layer.Layer<DueTrnsAct> = injectable(
    DueTrnsAct.Tag,
    () => [TransactionRepository] as const,
    (transactionRepository) => new DueTrnsAct(transactionRepository),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
  ) {
    super();
  }

  protected override compose(input: ClosedTimeRange): () => Effect.Effect<Transaction[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* this.io(() =>
          this.transactionRepository.findAllDueToBetween(
            input.from,
            input.to,
          ),
        );
      });
  }
}
