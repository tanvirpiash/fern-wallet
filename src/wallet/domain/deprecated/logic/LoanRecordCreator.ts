import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { nn } from '@ivy/kotlin/Kotlin';
import { tryCatch } from '@ivy/kotlin/coroutines';
import type { UUID } from '@ivy/kotlin/UUID';
import { WriteLoanRecordDao } from '@ivy/data/db/dao/write/WriteLoanRecordDao';
import { LoanRecord, toEntity } from '@ivy/legacy/datamodel/LoanRecord';
import type { CreateLoanRecordData } from './model/CreateLoanRecordData';

export class LoanRecordCreator {
  static readonly Tag = Context.Service<LoanRecordCreator>('com.ivy.wallet.domain.deprecated.logic.LoanRecordCreator');
  static readonly layer: Layer.Layer<LoanRecordCreator> = injectable(
    LoanRecordCreator.Tag,
    () => [WriteLoanRecordDao] as const,
    (loanRecordWriter) => new LoanRecordCreator(loanRecordWriter),
  );

  constructor(private readonly loanRecordWriter: WriteLoanRecordDao) {}

  create(
    loanId: UUID,
    data: CreateLoanRecordData,
    onRefreshUI: (loanRecord: LoanRecord) => Effect.Effect<void>,
  ): Effect.Effect<UUID | null> {
    return Effect.gen({ self: this }, function* () {
      const note = data.note;
      if (data.amount <= 0) return null;

      const created = yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          let newItem: LoanRecord | null = null;
          // ioThread {
          const item = LoanRecord({
            loanId: loanId,
            note: note?.trim() ?? null,
            amount: data.amount,
            dateTime: data.dateTime,
            isSynced: false,
            interest: data.interest,
            accountId: data.account?.id ?? null,
            convertedAmount: data.convertedAmount,
            loanRecordType: data.loanRecordType,
          });

          yield* this.loanRecordWriter.save(toEntity(item));
          newItem = item;
          // }

          yield* onRefreshUI(nn(newItem));
          return { id: newItem?.id ?? null };
        }),
        (e) => {
          console.error(e); // e.printStackTrace()
          return null;
        },
      );
      if (created != null) return created.id;
      return null;
    });
  }

  edit(
    updatedItem: LoanRecord,
    onRefreshUI: (loanRecord: LoanRecord) => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      if (updatedItem.amount <= 0.0) return;

      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.loanRecordWriter.save({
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
    item: LoanRecord,
    onRefreshUI: () => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* tryCatch(
        Effect.gen({ self: this }, function* () {
          // ioThread {
          yield* this.loanRecordWriter.deleteById(item.id);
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
