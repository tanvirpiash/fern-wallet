import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { tryCatch } from '@ivy/kotlin/coroutines';
import type { UUID } from '@ivy/kotlin/UUID';
import { LoanDao } from '@ivy/data/db/dao/read/LoanDao';
import { WriteLoanDao } from '@ivy/data/db/dao/write/WriteLoanDao';
import { Loan, toEntity } from '@ivy/legacy/datamodel/Loan';
import type { CreateLoanData } from './model/CreateLoanData';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';

export class LoanCreator {
  static readonly Tag = Context.Service<LoanCreator>('com.ivy.wallet.domain.deprecated.logic.LoanCreator');
  static readonly layer: Layer.Layer<LoanCreator> = injectable(
    LoanCreator.Tag,
    () => [LoanDao, WriteLoanDao] as const,
    (dao, loanWriter) => new LoanCreator(dao, loanWriter),
  );

  constructor(
    private readonly dao: LoanDao,
    private readonly loanWriter: WriteLoanDao,
  ) {}

  create(
    data: CreateLoanData,
    onRefreshUI: (loan: Loan) => Effect.Effect<void>,
  ): Effect.Effect<UUID | null> {
    return Effect.gen({ self: this }, function* () {
      const name = data.name;
      if (isBlank(name)) return null;
      if (data.amount <= 0) return null;

      let loanId: UUID | null = null;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          const item = Loan({
            name: name.trim(),
            amount: data.amount,
            type: data.type,
            color: data.color.toArgb(),
            icon: data.icon,
            note: data.note,
            orderNum: nextOrderNum(yield* this.dao.findMaxOrderNum()),
            isSynced: false,
            accountId: data.account?.id ?? null,
            dateTime: data.dateTime,
          });
          loanId = item.id;
          yield* this.loanWriter.save(toEntity(item));
          const newItem = item;
          // }

          yield* onRefreshUI(newItem);
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );

      return loanId;
    });
  }

  edit(
    updatedItem: Loan,
    onRefreshUI: (loan: Loan) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (isBlank(updatedItem.name)) return;
      if (updatedItem.amount <= 0.0) return;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.loanWriter.save({
            ...toEntity(updatedItem),
            isSynced: false,
          });
          // }

          yield* onRefreshUI(updatedItem);
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
        },
      );
    });
  }

  delete(
    item: Loan,
    onRefreshUI: () => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.loanWriter.deleteById(item.id);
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
