import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionId, type Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { UUID } from '@ivy/kotlin/UUID';
import { toLegacy } from '@ivy/legacy/datamodel/temp/TransactionExt';

export class TrnByIdAct extends FPAction<UUID, Transaction | null> {
  static readonly Tag = Context.Service<TrnByIdAct>('com.ivy.wallet.domain.action.transaction.TrnByIdAct');
  static readonly layer: Layer.Layer<TrnByIdAct> = injectable(
    TrnByIdAct.Tag,
    () => [TransactionRepository, TransactionMapper] as const,
    (transactionRepo, mapper) => new TrnByIdAct(transactionRepo, mapper),
  );

  constructor(
    private readonly transactionRepo: TransactionRepository,
    private readonly mapper: TransactionMapper,
  ) {
    super();
  }

  protected override compose(input: UUID): () => Effect.Effect<Transaction | null> {
    return then(
      () =>
        Effect.gen(function* () {
          return input; // transactionId
        }),
      (it: UUID) =>
        Effect.gen({ self: this }, function* () {
          return yield* this.transactionRepo.findById(TransactionId(it));
        }),
      (it: DomainTransaction | null) => (it != null ? toLegacy(it, this.mapper) : null),
    );
  }
}
