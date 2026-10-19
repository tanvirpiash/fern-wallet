import * as Context from 'effect/Context';
import type * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import type { Transaction as DomainTransaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import { toEntity } from '@ivy/legacy/datamodel/TransactionExt';

export class SaveTrnLocallyAct extends FPAction<Transaction, void> {
  static readonly Tag = Context.Service<SaveTrnLocallyAct>(
    'com.ivy.wallet.domain.action.viewmodel.transaction.SaveTrnLocallyAct',
  );
  static readonly layer: Layer.Layer<SaveTrnLocallyAct> = injectable(
    SaveTrnLocallyAct.Tag,
    () => [TransactionRepository] as const,
    (transactionRepo) => new SaveTrnLocallyAct(transactionRepo),
  );

  constructor(private readonly transactionRepo: TransactionRepository) {
    super();
  }

  protected override compose(input: Transaction): () => Effect.Effect<void> {
    return then(
      () =>
        toEntity({
          ...input,
          isSynced: false,
        }),
      (_it: TransactionEntity): void => {
        // NOTE(port): Kotlin bug ported as-is: this lambda only *builds* the composition
        // `transactionRepo::save then {}` and discards it (the expected return type is Unit), so nothing is
        // ever saved. (`transactionRepo.save` also takes a domain `Transaction`, not the entity.)
        then(
          (value: DomainTransaction) => this.transactionRepo.save(value),
          () => {},
        );
      },
    );
  }
}
