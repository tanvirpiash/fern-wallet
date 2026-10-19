import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { AccountId } from '@ivy/data/model/Account';
import type { Transaction } from '@ivy/data/model/Transaction';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import type { UUID } from '@ivy/kotlin/UUID';
import type { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';

export class AccTrnsAct extends FPAction<AccTrnsAct.Input, Transaction[]> {
  static readonly Tag = Context.Service<AccTrnsAct>('com.ivy.wallet.domain.action.account.AccTrnsAct');
  static readonly layer: Layer.Layer<AccTrnsAct> = injectable(
    AccTrnsAct.Tag,
    () => [TransactionRepository] as const,
    (transactionRepository) => new AccTrnsAct(transactionRepository),
  );

  constructor(
    private readonly transactionRepository: TransactionRepository,
  ) {
    super();
  }

  protected override compose(input: AccTrnsAct.Input): () => Effect.Effect<Transaction[]> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* this.io(() =>
          Effect.gen({ self: this }, function* () {
            return [
              ...(yield* this.transactionRepository.findAllByAccountAndBetween(
                AccountId(input.accountId),
                input.range.from,
                input.range.to,
              )),
              ...(yield* this.transactionRepository.findAllToAccountAndBetween(
                AccountId(input.accountId),
                input.range.from,
                input.range.to,
              )),
            ];
          }),
        );
      });
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace AccTrnsAct {
  /** NOTE(port): a plain (non-data) Kotlin class; ported like a data class (no `equals`/`copy` used). */
  export interface Input {
    readonly accountId: UUID;
    readonly range: ClosedTimeRange;
  }

  export function Input(p: Input): Input {
    return p;
  }
}
