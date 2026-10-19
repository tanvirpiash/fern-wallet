import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import type { UUID } from '@ivy/kotlin/UUID';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import type { ClosedTimeRange } from '../../pure/data/ClosedTimeRange';

export class CategoryTrnsBetweenAct extends FPAction<CategoryTrnsBetweenAct.Input, Transaction[]> {
  static readonly Tag = Context.Service<CategoryTrnsBetweenAct>('com.ivy.wallet.domain.action.category.CategoryTrnsBetweenAct');
  static readonly layer: Layer.Layer<CategoryTrnsBetweenAct> = injectable(
    CategoryTrnsBetweenAct.Tag,
    () => [TransactionDao] as const,
    (transactionDao) => new CategoryTrnsBetweenAct(transactionDao),
  );

  constructor(
    private readonly transactionDao: TransactionDao,
  ) {
    super();
  }

  protected override compose(input: CategoryTrnsBetweenAct.Input): () => Effect.Effect<Transaction[]> {
    return thenMap(
      () =>
        Effect.gen({ self: this }, function* () {
          return yield* this.io(() =>
            this.transactionDao.findAllByCategoryAndBetween(
              input.categoryId,
              input.between.from,
              input.between.to,
            ),
          );
        }),
      (it: TransactionEntity) => toLegacyDomain(it),
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace CategoryTrnsBetweenAct {
  export interface Input {
    readonly categoryId: UUID;
    readonly between: ClosedTimeRange;
  }

  export function Input(p: Input): Input {
    return p;
  }
}

export function actInput(
  categoryId: UUID,
  between: ClosedTimeRange,
): CategoryTrnsBetweenAct.Input {
  return CategoryTrnsBetweenAct.Input({
    categoryId: categoryId,
    between: between,
  });
}
