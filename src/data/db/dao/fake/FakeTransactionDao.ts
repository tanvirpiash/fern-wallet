import * as Effect from 'effect/Effect';
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { Instant } from '@ivy/java/time';
import { compareValues, count, indexOfFirst, sortedByDescending, take } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { TransactionDao } from '../read/TransactionDao';
import type { WriteTransactionDao } from '../write/WriteTransactionDao';
import type { TransactionEntity } from '../../entity/TransactionEntity';

/** @VisibleForTesting */
export class FakeTransactionDao implements TransactionDao, WriteTransactionDao {
  private readonly items: TransactionEntity[] = [];

  findAll(): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      this.items
        .filter((it) => !it.isDeleted)
        // compareByDescending<TransactionEntity> { it.dateTime }.then(compareBy { it.dueDate })
        .sort((a, b) => compareValues(b.dateTime, a.dateTime) || compareValues(a.dueDate, b.dueDate)),
    );
  }

  findAll_LIMIT_1(): Effect.Effect<TransactionEntity[]> {
    return Effect.map(this.findAll(), (it) => take(it, 1));
  }

  findAllByType(type: TransactionType): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => !it.isDeleted && it.type === type),
        (it) => it.dateTime,
      ),
    );
  }

  findAllByTypeAndAccount(type: TransactionType, accountId: UUID): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => !it.isDeleted && type === it.type && it.accountId === accountId),
        (it) => it.dateTime,
      ),
    );
  }

  findAllByTypeAndAccountBetween(
    type: TransactionType,
    _accountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    // NOTE(port): the Kotlin fake ignores accountId here; ported as-is.
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && !it.isDeleted && it.type === type;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllTransfersToAccount(
    toAccountId: UUID,
    _type: TransactionType = TransactionType.TRANSFER,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter(
          (it) => it.type === TransactionType.TRANSFER && it.toAccountId === toAccountId && !it.isDeleted,
        ),
        (it) => it.dateTime,
      ),
    );
  }

  findAllTransfersToAccountBetween(
    toAccountId: UUID,
    startDate: Instant,
    endDate: Instant,
    _type: TransactionType = TransactionType.TRANSFER,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return (
            it.type === TransactionType.TRANSFER &&
            it.toAccountId === toAccountId &&
            this.isBetween(dateTime, startDate, endDate) &&
            !it.isDeleted
          );
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllByAccountAndBetween(
    accountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && it.accountId === accountId && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllByCategoryAndBetween(
    categoryId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && it.categoryId === categoryId && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && it.categoryId == null && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllByCategoryAndTypeAndBetween(
    categoryId: UUID,
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return (
            this.isBetween(dateTime, startDate, endDate) &&
            it.type === type &&
            it.categoryId === categoryId &&
            !it.isDeleted
          );
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllUnspecifiedAndTypeAndBetween(
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    // NOTE(port): the Kotlin fake doesn't check `categoryId == null` here; ported as-is.
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && it.type === type && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllToAccountAndBetween(
    toAccountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && it.toAccountId === toAccountId && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllDueToBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dueDate = it.dueDate;
          if (dueDate == null) return false;
          return this.isBetween(dueDate, startDate, endDate) && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllDueToBetweenByCategory(
    startDate: Instant,
    endDate: Instant,
    categoryId: UUID,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dueDate = it.dueDate;
          if (dueDate == null) return false;
          return this.isBetween(dueDate, startDate, endDate) && it.categoryId === categoryId && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllDueToBetweenByCategoryUnspecified(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dueDate = it.dueDate;
          if (dueDate == null) return false;
          return this.isBetween(dueDate, startDate, endDate) && it.categoryId == null && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllDueToBetweenByAccount(
    startDate: Instant,
    endDate: Instant,
    accountId: UUID,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dueDate = it.dueDate;
          if (dueDate == null) return false;
          return this.isBetween(dueDate, startDate, endDate) && it.accountId === accountId && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllByRecurringRuleId(recurringRuleId: UUID): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => it.recurringRuleId === recurringRuleId && !it.isDeleted),
        (it) => it.dateTime,
      ),
    );
  }

  findAllBetweenAndType(
    startDate: Instant,
    endDate: Instant,
    type: TransactionType,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return this.isBetween(dateTime, startDate, endDate) && it.type === type && !it.isDeleted;
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findAllBetweenAndRecurringRuleId(
    startDate: Instant,
    endDate: Instant,
    recurringRuleId: UUID,
  ): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => {
          const dateTime = it.dateTime;
          if (dateTime == null) return false;
          return (
            this.isBetween(dateTime, startDate, endDate) && it.recurringRuleId === recurringRuleId && !it.isDeleted
          );
        }),
        (it) => it.dateTime,
      ),
    );
  }

  findById(id: UUID): Effect.Effect<TransactionEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.id === id) ?? null);
  }

  findByIds(ids: readonly UUID[]): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() => this.items.filter((it) => ids.includes(it.id)));
  }

  findByIsSyncedAndIsDeleted(synced: boolean, deleted = false): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => it.isSynced === synced && it.isDeleted === deleted),
        (it) => it.dateTime,
      ),
    );
  }

  countHappenedTransactions(): Effect.Effect<number> {
    return Effect.sync(() => count(this.items, (it) => it.dateTime != null && !it.isDeleted));
  }

  findAllByTitleMatchingPattern(pattern: string): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => it.title?.includes(pattern) === true && !it.isDeleted),
        (it) => it.dateTime,
      ),
    );
  }

  countByTitleMatchingPattern(pattern: string): Effect.Effect<number> {
    return Effect.sync(() => count(this.items, (it) => it.title?.includes(pattern) === true && !it.isDeleted));
  }

  findAllByCategory(categoryId: UUID): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => it.categoryId === categoryId && !it.isDeleted),
        (it) => it.dateTime,
      ),
    );
  }

  countByTitleMatchingPatternAndCategoryId(pattern: string, categoryId: UUID): Effect.Effect<number> {
    return Effect.sync(() =>
      count(this.items, (it) => it.title?.includes(pattern) === true && it.categoryId === categoryId && !it.isDeleted),
    );
  }

  findAllByAccount(accountId: UUID): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => it.accountId === accountId && !it.isDeleted),
        (it) => it.dateTime,
      ),
    );
  }

  countByTitleMatchingPatternAndAccountId(pattern: string, accountId: UUID): Effect.Effect<number> {
    return Effect.sync(() =>
      count(this.items, (it) => it.title?.includes(pattern) === true && it.accountId === accountId && !it.isDeleted),
    );
  }

  findLoanTransaction(loanId: UUID): Effect.Effect<TransactionEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.loanId === loanId) ?? null);
  }

  findLoanRecordTransaction(loanRecordId: UUID): Effect.Effect<TransactionEntity | null> {
    return Effect.sync(() => this.items.find((it) => it.loanRecordId === loanRecordId) ?? null);
  }

  findAllByLoanId(loanId: UUID): Effect.Effect<TransactionEntity[]> {
    return Effect.sync(() =>
      sortedByDescending(
        this.items.filter((it) => it.loanId === loanId && !it.isDeleted),
        (it) => it.dateTime,
      ),
    );
  }

  save(value: TransactionEntity): Effect.Effect<void> {
    return Effect.sync(() => {
      const existingItemIndex = indexOfFirst(this.items, (it) => it.id === value.id);
      if (existingItemIndex > -1) {
        this.items[existingItemIndex] = value;
      } else {
        this.items.push(value);
      }
    });
  }

  saveMany(values: readonly TransactionEntity[]): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      for (const it of values) yield* this.save(it);
    });
  }

  deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.recurringRuleId === recurringRuleId));
  }

  deleteById(id: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.id === id));
  }

  deleteAllByAccountId(accountId: UUID): Effect.Effect<void> {
    return Effect.sync(() => removeIf(this.items, (it) => it.accountId === accountId));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.items.length = 0;
    });
  }

  private isBetween(dateTime: Instant, startDate: Instant, endDate: Instant): boolean {
    return !dateTime.isAfter(endDate) && !dateTime.isBefore(startDate);
  }
}

/** Kotlin `MutableList.removeIf` (in place) */
function removeIf<T>(items: T[], predicate: (it: T) => boolean): void {
  for (let i = items.length - 1; i >= 0; i--) if (predicate(items[i])) items.splice(i, 1);
}
