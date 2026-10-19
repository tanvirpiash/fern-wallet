import * as Effect from 'effect/Effect';
import { TODO } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import type { LoanRecordDao } from '../read/LoanRecordDao';
import type { WriteLoanRecordDao } from '../write/WriteLoanRecordDao';
import type { LoanRecordEntity } from '../../entity/LoanRecordEntity';

/** @VisibleForTesting */
export class FakeLoanRecordDao implements LoanRecordDao, WriteLoanRecordDao {
  private readonly items: LoanRecordEntity[] = [];

  findAll(): Effect.Effect<LoanRecordEntity[]> {
    return Effect.sync(() => this.items);
  }

  findByIsSyncedAndIsDeleted(_synced: boolean, _deleted?: boolean): Effect.Effect<LoanRecordEntity[]> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  findById(id: UUID): Effect.Effect<LoanRecordEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.id === id) ?? null);
  }

  findAllByLoanId(_loanId: UUID): Effect.Effect<LoanRecordEntity[]> {
    return Effect.sync(() => TODO('Not yet implemented'));
  }

  save(value: LoanRecordEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.push(value);
    });
  }

  saveMany(values: readonly LoanRecordEntity[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      for (const it of values) yield* this.save(it);
    });
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.id === id));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.length = 0;
    });
  }
}

/** Kotlin `MutableList.removeIf` (in place) */
function removeIf<T>(items: T[], predicate: (it: T) => boolean): void {
  for (let i = items.length - 1; i >= 0; i--) if (predicate(items[i])) items.splice(i, 1);
}
