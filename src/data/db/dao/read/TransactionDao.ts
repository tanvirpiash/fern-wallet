import * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type { Instant } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TransactionEntity } from '../../entity/TransactionEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface TransactionDao {
  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 ORDER BY dateTime DESC, dueDate ASC") */
  findAll(): Effect.Effect<TransactionEntity[]>;

  /** @deprecated legacy remove @Query("SELECT * FROM transactions WHERE isDeleted = 0 LIMIT 1") */
  findAll_LIMIT_1(): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type ORDER BY dateTime DESC") */
  findAllByType(type: TransactionType): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId ORDER BY dateTime DESC") */
  findAllByTypeAndAccount(type: TransactionType, accountId: UUID): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllByTypeAndAccountBetween(
    type: TransactionType,
    accountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId ORDER BY dateTime DESC") */
  findAllTransfersToAccount(toAccountId: UUID, type?: TransactionType): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllTransfersToAccountBetween(
    toAccountId: UUID,
    startDate: Instant,
    endDate: Instant,
    type?: TransactionType,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllByAccountAndBetween(accountId: UUID, startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllByCategoryAndBetween(
    categoryId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllByCategoryAndTypeAndBetween(
    categoryId: UUID,
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllUnspecifiedAndTypeAndBetween(
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND toAccountId = :toAccountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC") */
  findAllToAccountAndBetween(
    toAccountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate ORDER BY dueDate ASC") */
  findAllDueToBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId = :categoryId) ORDER BY dateTime DESC, dueDate ASC") */
  findAllDueToBetweenByCategory(
    startDate: Instant,
    endDate: Instant,
    categoryId: UUID,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId IS NULL) ORDER BY dateTime DESC, dueDate ASC") */
  findAllDueToBetweenByCategoryUnspecified(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND accountId = :accountId ORDER BY dateTime DESC, dueDate ASC") */
  findAllDueToBetweenByAccount(
    startDate: Instant,
    endDate: Instant,
    accountId: UUID,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC") */
  findAllByRecurringRuleId(recurringRuleId: UUID): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND type = :type ORDER BY dateTime DESC") */
  findAllBetweenAndType(
    startDate: Instant,
    endDate: Instant,
    type: TransactionType,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC") */
  findAllBetweenAndRecurringRuleId(
    startDate: Instant,
    endDate: Instant,
    recurringRuleId: UUID,
  ): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE id = :id") */
  findById(id: UUID): Effect.Effect<TransactionEntity | null>;

  /** @Query("SELECT * FROM transactions WHERE id in (:ids)") */
  findByIds(ids: readonly UUID[]): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT * FROM transactions WHERE isSynced = :synced AND isDeleted = :deleted") */
  findByIsSyncedAndIsDeleted(synced: boolean, deleted?: boolean): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT COUNT(*) FROM transactions WHERE isDeleted = 0 AND dateTime IS NOT null") */
  countHappenedTransactions(): Effect.Effect<number>;

  // Smart Title Suggestions
  /** @Query("SELECT * FROM transactions WHERE title LIKE :pattern AND isDeleted = 0") */
  findAllByTitleMatchingPattern(pattern: string): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND isDeleted = 0") */
  countByTitleMatchingPattern(pattern: string): Effect.Effect<number>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) ORDER BY dateTime DESC") */
  findAllByCategory(categoryId: UUID): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND categoryId = :categoryId AND isDeleted = 0") */
  countByTitleMatchingPatternAndCategoryId(pattern: string, categoryId: UUID): Effect.Effect<number>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId ORDER BY dateTime DESC") */
  findAllByAccount(accountId: UUID): Effect.Effect<TransactionEntity[]>;

  /** @Query("SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND accountId = :accountId AND isDeleted = 0") */
  countByTitleMatchingPatternAndAccountId(pattern: string, accountId: UUID): Effect.Effect<number>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId AND loanRecordId IS NULL") */
  findLoanTransaction(loanId: UUID): Effect.Effect<TransactionEntity | null>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND loanRecordId = :loanRecordId") */
  findLoanRecordTransaction(loanRecordId: UUID): Effect.Effect<TransactionEntity | null>;

  /** @Query("SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId") */
  findAllByLoanId(loanId: UUID): Effect.Effect<TransactionEntity[]>;
}

export const TransactionDao: Injectable<TransactionDao> = binding<TransactionDao>(
  'com.ivy.data.db.dao.read.TransactionDao',
  () => RoomDbModule.provideTransactionDao,
);

/** Room-generated implementation. */
export class TransactionDao_Impl implements TransactionDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 ORDER BY dateTime DESC, dueDate ASC',
      {},
      TransactionEntity,
    );
  }

  findAll_LIMIT_1(): Effect.Effect<TransactionEntity[]> {
    return this.db.query('SELECT * FROM transactions WHERE isDeleted = 0 LIMIT 1', {}, TransactionEntity);
  }

  findAllByType(type: TransactionType): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type ORDER BY dateTime DESC',
      { type },
      TransactionEntity,
    );
  }

  findAllByTypeAndAccount(type: TransactionType, accountId: UUID): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId ORDER BY dateTime DESC',
      { type, accountId },
      TransactionEntity,
    );
  }

  findAllByTypeAndAccountBetween(
    type: TransactionType,
    accountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and accountId = :accountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { type, accountId, startDate, endDate },
      TransactionEntity,
    );
  }

  findAllTransfersToAccount(
    toAccountId: UUID,
    type: TransactionType = TransactionType.TRANSFER,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId ORDER BY dateTime DESC',
      { toAccountId, type },
      TransactionEntity,
    );
  }

  findAllTransfersToAccountBetween(
    toAccountId: UUID,
    startDate: Instant,
    endDate: Instant,
    type: TransactionType = TransactionType.TRANSFER,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND type = :type and toAccountId = :toAccountId and dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { toAccountId, startDate, endDate, type },
      TransactionEntity,
    );
  }

  findAllBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { startDate, endDate },
      TransactionEntity,
    );
  }

  findAllByAccountAndBetween(
    accountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { accountId, startDate, endDate },
      TransactionEntity,
    );
  }

  findAllByCategoryAndBetween(
    categoryId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { categoryId, startDate, endDate },
      TransactionEntity,
    );
  }

  findAllUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { startDate, endDate },
      TransactionEntity,
    );
  }

  findAllByCategoryAndTypeAndBetween(
    categoryId: UUID,
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { categoryId, type, startDate, endDate },
      TransactionEntity,
    );
  }

  findAllUnspecifiedAndTypeAndBetween(
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId IS NULL) AND type = :type AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { type, startDate, endDate },
      TransactionEntity,
    );
  }

  findAllToAccountAndBetween(
    toAccountId: UUID,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND toAccountId = :toAccountId AND dateTime >= :startDate AND dateTime <= :endDate ORDER BY dateTime DESC',
      { toAccountId, startDate, endDate },
      TransactionEntity,
    );
  }

  findAllDueToBetween(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate ORDER BY dueDate ASC',
      { startDate, endDate },
      TransactionEntity,
    );
  }

  findAllDueToBetweenByCategory(
    startDate: Instant,
    endDate: Instant,
    categoryId: UUID,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId = :categoryId) ORDER BY dateTime DESC, dueDate ASC',
      { startDate, endDate, categoryId },
      TransactionEntity,
    );
  }

  findAllDueToBetweenByCategoryUnspecified(startDate: Instant, endDate: Instant): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND (categoryId IS NULL) ORDER BY dateTime DESC, dueDate ASC',
      { startDate, endDate },
      TransactionEntity,
    );
  }

  findAllDueToBetweenByAccount(
    startDate: Instant,
    endDate: Instant,
    accountId: UUID,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dueDate >= :startDate AND dueDate <= :endDate AND accountId = :accountId ORDER BY dateTime DESC, dueDate ASC',
      { startDate, endDate, accountId },
      TransactionEntity,
    );
  }

  findAllByRecurringRuleId(recurringRuleId: UUID): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC',
      { recurringRuleId },
      TransactionEntity,
    );
  }

  findAllBetweenAndType(
    startDate: Instant,
    endDate: Instant,
    type: TransactionType,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND type = :type ORDER BY dateTime DESC',
      { startDate, endDate, type },
      TransactionEntity,
    );
  }

  findAllBetweenAndRecurringRuleId(
    startDate: Instant,
    endDate: Instant,
    recurringRuleId: UUID,
  ): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND dateTime >= :startDate AND dateTime <= :endDate AND recurringRuleId = :recurringRuleId ORDER BY dateTime DESC',
      { startDate, endDate, recurringRuleId },
      TransactionEntity,
    );
  }

  findById(id: UUID): Effect.Effect<TransactionEntity | null> {
    return this.db.queryOne('SELECT * FROM transactions WHERE id = :id', { id }, TransactionEntity);
  }

  findByIds(ids: readonly UUID[]): Effect.Effect<TransactionEntity[]> {
    return this.db.query('SELECT * FROM transactions WHERE id in (:ids)', { ids }, TransactionEntity);
  }

  findByIsSyncedAndIsDeleted(synced: boolean, deleted: boolean = false): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isSynced = :synced AND isDeleted = :deleted',
      { synced, deleted },
      TransactionEntity,
    );
  }

  countHappenedTransactions(): Effect.Effect<number> {
    return this.db
      .queryScalar<number>('SELECT COUNT(*) FROM transactions WHERE isDeleted = 0 AND dateTime IS NOT null', {})
      .pipe(Effect.map((it) => it ?? 0));
  }

  findAllByTitleMatchingPattern(pattern: string): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE title LIKE :pattern AND isDeleted = 0',
      { pattern },
      TransactionEntity,
    );
  }

  countByTitleMatchingPattern(pattern: string): Effect.Effect<number> {
    return this.db
      .queryScalar<number>('SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND isDeleted = 0', { pattern })
      .pipe(Effect.map((it) => it ?? 0));
  }

  findAllByCategory(categoryId: UUID): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND (categoryId = :categoryId) ORDER BY dateTime DESC',
      { categoryId },
      TransactionEntity,
    );
  }

  countByTitleMatchingPatternAndCategoryId(pattern: string, categoryId: UUID): Effect.Effect<number> {
    return this.db
      .queryScalar<number>(
        'SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND categoryId = :categoryId AND isDeleted = 0',
        { pattern, categoryId },
      )
      .pipe(Effect.map((it) => it ?? 0));
  }

  findAllByAccount(accountId: UUID): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND accountId = :accountId ORDER BY dateTime DESC',
      { accountId },
      TransactionEntity,
    );
  }

  countByTitleMatchingPatternAndAccountId(pattern: string, accountId: UUID): Effect.Effect<number> {
    return this.db
      .queryScalar<number>(
        'SELECT COUNT(*) FROM transactions WHERE title LIKE :pattern AND accountId = :accountId AND isDeleted = 0',
        { pattern, accountId },
      )
      .pipe(Effect.map((it) => it ?? 0));
  }

  findLoanTransaction(loanId: UUID): Effect.Effect<TransactionEntity | null> {
    return this.db.queryOne(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId AND loanRecordId IS NULL',
      { loanId },
      TransactionEntity,
    );
  }

  findLoanRecordTransaction(loanRecordId: UUID): Effect.Effect<TransactionEntity | null> {
    return this.db.queryOne(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND loanRecordId = :loanRecordId',
      { loanRecordId },
      TransactionEntity,
    );
  }

  findAllByLoanId(loanId: UUID): Effect.Effect<TransactionEntity[]> {
    return this.db.query(
      'SELECT * FROM transactions WHERE isDeleted = 0 AND loanId = :loanId',
      { loanId },
      TransactionEntity,
    );
  }
}
