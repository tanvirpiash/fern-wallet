import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenFilter } from '@ivy/frp/action/CompositionFilter';
import type { UUID } from '@ivy/kotlin/UUID';
import {
  type FromToTimeRange,
  from as rangeFrom,
  to as rangeTo,
} from '@ivy/legacy/data/model/FromToTimeRange';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';

export class TrnsWithRangeAndAccFiltersAct extends FPAction<TrnsWithRangeAndAccFiltersAct.Input, Transaction[]> {
  static readonly Tag = Context.Service<TrnsWithRangeAndAccFiltersAct>(
    'com.ivy.wallet.domain.action.transaction.TrnsWithRangeAndAccFiltersAct',
  );
  static readonly layer: Layer.Layer<TrnsWithRangeAndAccFiltersAct> = injectable(
    TrnsWithRangeAndAccFiltersAct.Tag,
    () => [TransactionDao] as const,
    (transactionDao) => new TrnsWithRangeAndAccFiltersAct(transactionDao),
  );

  constructor(
    private readonly transactionDao: TransactionDao,
  ) {
    super();
  }

  protected override compose(input: TrnsWithRangeAndAccFiltersAct.Input): () => Effect.Effect<Transaction[]> {
    return thenFilter(
      () =>
        Effect.gen({ self: this }, function* () {
          // NOTE(port): `range.from()` / `range.to()` are data-class members -> `from(range)` / `to(range)`.
          return (yield* this.transactionDao.findAllBetween(rangeFrom(input.range), rangeTo(input.range)))
            .map((it) => toLegacyDomain(it));
        }),
      (it: Transaction) =>
        input.accountIdFilterSet.has(it.accountId) ||
        (it.toAccountId != null && input.accountIdFilterSet.has(it.toAccountId)),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace TrnsWithRangeAndAccFiltersAct {
  export interface Input {
    readonly range: FromToTimeRange;
    readonly accountIdFilterSet: ReadonlySet<UUID>;
  }

  export function Input(p: Input): Input {
    return p;
  }
}
