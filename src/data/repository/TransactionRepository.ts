import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import type { TransactionType } from '@ivy/base/model/TransactionType';
import * as table from '@ivy/features/transactions/data/transactions';
import * as rules from '@ivy/features/transactions/logic/transactionRules';
import type { Instant } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import type { AccountId } from '../model/Account';
import type { CategoryId } from '../model/Category';
import type { Transaction, TransactionId } from '../model/Transaction';
import { fromDomainTransaction, toDomainTransactions } from './tableModels';

/** Rows in repository form → the domain transactions (no tags). */
const domain = (read: () => Promise<rules.Transaction[]>): Effect.Effect<Transaction[]> =>
  Effect.promise(async () => toDomainTransactions(await read()));

/**
 * NOTE(port): domain pass D2a — thin adapter over `@ivy/features/transactions/logic/transactionRules` (where the
 * repository reads and the `TransactionMapper` rules live) with the methods the legacy Acts/Logic still call; goes
 * with D2b/D3.
 */
export class TransactionRepository {
  static readonly Tag = Context.Service<TransactionRepository>('com.ivy.data.repository.TransactionRepository');
  static readonly layer: Layer.Layer<TransactionRepository> = injectable(
    TransactionRepository.Tag,
    () => [] as const,
    () => new TransactionRepository(),
  );

  /** with the tag ids of every association */
  findAll(): Effect.Effect<Transaction[]> {
    return Effect.promise(async () =>
      toDomainTransactions(await rules.findAllTransactions(), await rules.allTransactionTagIds()),
    );
  }

  /** with the ids of the transactions' valid tags */
  findAllBetween(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return Effect.promise(async () => {
      const rows = await rules.findTransactionsBetween(startDate, endDate);
      return toDomainTransactions(rows, await rules.transactionTagIds(rows.map((it) => it.id)));
    });
  }

  findAllByAccountAndBetween(accountId: AccountId, startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return domain(() => rules.findByAccountAndBetween(accountId.value, startDate, endDate));
  }

  findAllToAccountAndBetween(
    toAccountId: AccountId,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<Transaction[]> {
    return domain(() => rules.findToAccountAndBetween(toAccountId.value, startDate, endDate));
  }

  findAllDueToBetween(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return domain(() => rules.findDueBetween(startDate, endDate));
  }

  findAllDueToBetweenByCategory(
    startDate: Instant,
    endDate: Instant,
    categoryId: CategoryId,
  ): Effect.Effect<Transaction[]> {
    return domain(() => rules.findDueBetweenByCategory(startDate, endDate, categoryId.value));
  }

  findAllDueToBetweenByCategoryUnspecified(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return domain(() => rules.findDueBetweenByCategoryUnspecified(startDate, endDate));
  }

  findAllDueToBetweenByAccount(
    startDate: Instant,
    endDate: Instant,
    accountId: AccountId,
  ): Effect.Effect<Transaction[]> {
    return domain(() => rules.findDueBetweenByAccount(startDate, endDate, accountId.value));
  }

  findAllByCategoryAndTypeAndBetween(
    categoryId: UUID,
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<Transaction[]> {
    return domain(() => rules.findByCategoryAndTypeAndBetween(categoryId, type, startDate, endDate));
  }

  findAllUnspecifiedAndTypeAndBetween(
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<Transaction[]> {
    return domain(() => rules.findUnspecifiedAndTypeAndBetween(type, startDate, endDate));
  }

  findAllUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return domain(() => rules.findUnspecifiedAndBetween(startDate, endDate));
  }

  findAllByCategoryAndBetween(categoryId: UUID, startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return domain(() => rules.findByCategoryAndBetween(categoryId, startDate, endDate));
  }

  findAllByRecurringRuleId(recurringRuleId: UUID): Effect.Effect<Transaction[]> {
    return domain(() => rules.findByRecurringRuleId(recurringRuleId));
  }

  /** Kotlin `save(value)` = `writeTransactionDao.save(mapper.toEntity(value))` */
  save(value: Transaction): Effect.Effect<void> {
    return Effect.promise(() => table.save(fromDomainTransaction(value)));
  }

  deleteById(id: TransactionId): Effect.Effect<void> {
    return Effect.promise(() => table.deleteById(id.value));
  }

  deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: UUID): Effect.Effect<void> {
    return Effect.promise(() => table.deletedByRecurringRuleIdAndNoDateTime(recurringRuleId));
  }

  deleteAll(): Effect.Effect<void> {
    return Effect.promise(() => table.deleteAll());
  }
}
