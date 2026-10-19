import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { tryCatch } from '@ivy/kotlin/coroutines';
import { BudgetDao } from '@ivy/data/db/dao/read/BudgetDao';
import { WriteBudgetDao } from '@ivy/data/db/dao/write/WriteBudgetDao';
import { Budget, toEntity } from '@ivy/legacy/datamodel/Budget';
import type { CreateBudgetData } from '@ivy/wallet/domain/deprecated/logic/model/CreateBudgetData';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';

export class BudgetCreator {
  static readonly Tag = Context.Service<BudgetCreator>('com.ivy.legacy.domain.deprecated.logic.BudgetCreator');
  static readonly layer: Layer.Layer<BudgetCreator> = injectable(
    BudgetCreator.Tag,
    () => [BudgetDao, WriteBudgetDao] as const,
    (budgetDao, budgetWriter) => new BudgetCreator(budgetDao, budgetWriter),
  );

  constructor(
    private readonly budgetDao: BudgetDao,
    private readonly budgetWriter: WriteBudgetDao,
  ) {}

  createBudget(
    data: CreateBudgetData,
    onRefreshUI: (budget: Budget) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const name = data.name;
      if (isBlank(name)) return;
      if (data.amount <= 0) return;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          const budget = Budget({
            name: name.trim(),
            amount: data.amount,
            categoryIdsSerialized: data.categoryIdsSerialized,
            accountIdsSerialized: data.accountIdsSerialized,
            orderId: nextOrderNum(yield* this.budgetDao.findMaxOrderNum()),
            isSynced: false,
          });

          yield* this.budgetWriter.save(toEntity(budget));
          const newBudget = budget;
          // }

          yield* onRefreshUI(newBudget);
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );
    });
  }

  editBudget(
    updatedBudget: Budget,
    onRefreshUI: (budget: Budget) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (isBlank(updatedBudget.name)) return;
      if (updatedBudget.amount <= 0.0) return;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.budgetWriter.save({
            ...toEntity(updatedBudget),
            isSynced: false,
          });
          // }

          yield* onRefreshUI(updatedBudget);
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );
    });
  }

  deleteBudget(
    budget: Budget,
    onRefreshUI: () => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.budgetWriter.deleteById(budget.id);
          // }

          yield* onRefreshUI();
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );
    });
  }
}
