import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { BudgetDao } from '@ivy/data/db/dao/read/BudgetDao';
import type { BudgetEntity } from '@ivy/data/db/entity/BudgetEntity';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { thenMap } from '@ivy/frp/action/CompositionMap';
import { then } from '@ivy/frp/Composition';
import { type ImmutableList, toImmutableList } from '@ivy/kotlin/collections';
import type { Budget } from '@ivy/legacy/datamodel/Budget';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/BudgetExt';

export class BudgetsAct extends FPAction<void, ImmutableList<Budget>> {
  static readonly Tag = Context.Service<BudgetsAct>('com.ivy.wallet.domain.action.budget.BudgetsAct');
  static readonly layer: Layer.Layer<BudgetsAct> = injectable(
    BudgetsAct.Tag,
    () => [BudgetDao] as const,
    (budgetDao) => new BudgetsAct(budgetDao),
  );

  constructor(
    private readonly budgetDao: BudgetDao,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<ImmutableList<Budget>> {
    return then(
      thenMap(
        () =>
          Effect.gen({ self: this }, function* () {
            return yield* this.budgetDao.findAll();
          }),
        (it: BudgetEntity) => toLegacyDomain(it),
      ),
      (it: readonly Budget[]) => toImmutableList(it),
    );
  }
}
