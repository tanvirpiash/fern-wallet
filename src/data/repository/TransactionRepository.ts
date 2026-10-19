import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import type { Instant } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';
import { TransactionDao } from '../db/dao/read/TransactionDao';
import { WriteTransactionDao } from '../db/dao/write/WriteTransactionDao';
import type { TransactionEntity } from '../db/entity/TransactionEntity';
import type { AccountId } from '../model/Account';
import type { CategoryId } from '../model/Category';
import type { TagId } from '../model/Tag';
import { TransactionId, type Expense, type Income, type Transaction, type Transfer } from '../model/Transaction';
import { AssociationId } from '../model/primitive/AssociationId';
import { toNonNegative, type NonNegativeLong } from '../model/primitive/NonNegativeLong';
import { TransactionMapper } from './mapper/TransactionMapper';
import { TagRepository } from './TagRepository';

export class TransactionRepository {
  static readonly Tag = Context.Service<TransactionRepository>('com.ivy.data.repository.TransactionRepository');
  static readonly layer: Layer.Layer<TransactionRepository> = injectable(
    TransactionRepository.Tag,
    () => [TransactionMapper, TransactionDao, WriteTransactionDao, DispatchersProvider, TagRepository] as const,
    (mapper, transactionDao, writeTransactionDao, dispatchersProvider, tagRepository) =>
      new TransactionRepository(mapper, transactionDao, writeTransactionDao, dispatchersProvider, tagRepository),
  );

  constructor(
    private readonly mapper: TransactionMapper,
    private readonly transactionDao: TransactionDao,
    private readonly writeTransactionDao: WriteTransactionDao,
    private readonly dispatchersProvider: DispatchersProvider,
    private readonly tagRepository: TagRepository,
  ) {}

  findAll(): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      const tagMap = yield* Effect.forkChild(this.findAllTagAssociations());
      return yield* this.retrieveTrns(
        /* dbCall = */ () => this.transactionDao.findAll(),
        /* retrieveTags = */ (it) => Effect.map(Fiber.join(tagMap), (map) => map.get(it.id) ?? []),
      );
    });
  }

  findAllIncomeByAccount(accountId: AccountId): Effect.Effect<Income[]> {
    return Effect.map(
      this.retrieveTrns(
        /* dbCall = */ () =>
          this.transactionDao.findAllByTypeAndAccount(
            /* type = */ TransactionType.INCOME,
            /* accountId = */ accountId.value,
          ),
      ),
      (it) => it.filter((it): it is Income => it._tag === 'Income'),
    );
  }

  findAllExpenseByAccount(accountId: AccountId): Effect.Effect<Expense[]> {
    return Effect.map(
      this.retrieveTrns(
        /* dbCall = */ () =>
          this.transactionDao.findAllByTypeAndAccount(
            /* type = */ TransactionType.EXPENSE,
            /* accountId = */ accountId.value,
          ),
      ),
      (it) => it.filter((it): it is Expense => it._tag === 'Expense'),
    );
  }

  findAllTransferByAccount(accountId: AccountId): Effect.Effect<Transfer[]> {
    return Effect.map(
      this.retrieveTrns(
        /* dbCall = */ () =>
          this.transactionDao.findAllByTypeAndAccount(
            /* type = */ TransactionType.TRANSFER,
            /* accountId = */ accountId.value,
          ),
      ),
      (it) => it.filter((it): it is Transfer => it._tag === 'Transfer'),
    );
  }

  findAllTransfersToAccount(toAccountId: AccountId): Effect.Effect<Transfer[]> {
    return Effect.map(
      this.retrieveTrns(
        /* dbCall = */ () => this.transactionDao.findAllTransfersToAccount(/* toAccountId = */ toAccountId.value),
      ),
      (it) => it.filter((it): it is Transfer => it._tag === 'Transfer'),
    );
  }

  findAllBetween(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      const transactions = yield* this.transactionDao.findAllBetween(startDate, endDate);
      const tagAssociationMap = yield* this.getTagsForTransactionIds(transactions);
      const out: Transaction[] = [];
      for (const it of transactions) {
        const tags = tagAssociationMap.get(it.id) ?? [];
        const trn = Result.getOrNull(yield* this.mapper.toDomain(it, /* tags = */ tags));
        if (trn != null) out.push(trn);
      }
      return out;
    });
  }

  findAllByAccountAndBetween(accountId: AccountId, startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllByAccountAndBetween(
          /* accountId = */ accountId.value,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    );
  }

  findAllToAccountAndBetween(
    toAccountId: AccountId,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllToAccountAndBetween(
          /* toAccountId = */ toAccountId.value,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    );
  }

  findAllDueToBetween(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllDueToBetween(/* startDate = */ startDate, /* endDate = */ endDate),
    );
  }

  findAllDueToBetweenByCategory(
    startDate: Instant,
    endDate: Instant,
    categoryId: CategoryId,
  ): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllDueToBetweenByCategory(
          /* startDate = */ startDate,
          /* endDate = */ endDate,
          /* categoryId = */ categoryId.value,
        ),
    );
  }

  findAllDueToBetweenByCategoryUnspecified(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllDueToBetweenByCategoryUnspecified(
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    );
  }

  findAllDueToBetweenByAccount(
    startDate: Instant,
    endDate: Instant,
    accountId: AccountId,
  ): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllDueToBetweenByAccount(
          /* startDate = */ startDate,
          /* endDate = */ endDate,
          /* accountId = */ accountId.value,
        ),
    );
  }

  findAllByCategoryAndTypeAndBetween(
    categoryId: UUID,
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllByCategoryAndTypeAndBetween(
          /* categoryId = */ categoryId,
          /* type = */ type,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    );
  }

  findAllUnspecifiedAndTypeAndBetween(
    type: TransactionType,
    startDate: Instant,
    endDate: Instant,
  ): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllUnspecifiedAndTypeAndBetween(
          /* type = */ type,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    );
  }

  findAllUnspecifiedAndBetween(startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllUnspecifiedAndBetween(/* startDate = */ startDate, /* endDate = */ endDate),
    );
  }

  findAllByCategoryAndBetween(categoryId: UUID, startDate: Instant, endDate: Instant): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(
      /* dbCall = */ () =>
        this.transactionDao.findAllByCategoryAndBetween(
          /* categoryId = */ categoryId,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    );
  }

  findAllByRecurringRuleId(recurringRuleId: UUID): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(/* dbCall = */ () => this.transactionDao.findAllByRecurringRuleId(recurringRuleId));
  }

  findById(id: TransactionId): Effect.Effect<Transaction | null> {
    return Effect.gen({ self: this }, function* () {
      const it = yield* this.transactionDao.findById(id.value);
      return it != null ? Result.getOrNull(yield* this.mapper.toDomain(it)) : null;
    });
  }

  findByIds(ids: readonly TransactionId[]): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      const tagMap = yield* Effect.forkChild(this.findTagsForTransactionIds(ids));
      return yield* this.retrieveTrns(
        /* dbCall = */ () => this.transactionDao.findByIds(ids.map((it) => it.value)),
        /* retrieveTags = */ (it) => Effect.map(Fiber.join(tagMap), (map) => map.get(it.id) ?? []),
      );
    });
  }

  save(value: Transaction): Effect.Effect<void> {
    return Effect.suspend(() => this.writeTransactionDao.save(this.mapper.toEntity(value)));
  }

  saveMany(value: readonly Transaction[]): Effect.Effect<void> {
    return Effect.suspend(() => this.writeTransactionDao.saveMany(value.map((it) => this.mapper.toEntity(it))));
  }

  deleteById(id: TransactionId): Effect.Effect<void> {
    return this.writeTransactionDao.deleteById(id.value);
  }

  deleteAllByAccountId(accountId: AccountId): Effect.Effect<void> {
    return this.writeTransactionDao.deleteAllByAccountId(accountId.value);
  }

  deletedByRecurringRuleIdAndNoDateTime(recurringRuleId: UUID): Effect.Effect<void> {
    return this.writeTransactionDao.deletedByRecurringRuleIdAndNoDateTime(recurringRuleId);
  }

  deleteAll(): Effect.Effect<void> {
    return this.writeTransactionDao.deleteAll();
  }

  countHappenedTransactions(): Effect.Effect<NonNegativeLong> {
    return Effect.map(this.transactionDao.countHappenedTransactions(), (it) => toNonNegative(it));
  }

  findLoanTransaction(loanId: UUID): Effect.Effect<Transaction | null> {
    return Effect.gen({ self: this }, function* () {
      const it = yield* this.transactionDao.findLoanTransaction(loanId);
      return it != null ? Result.getOrNull(yield* this.mapper.toDomain(it)) : null;
    });
  }

  findLoanRecordTransaction(loanRecordId: UUID): Effect.Effect<Transaction | null> {
    return Effect.gen({ self: this }, function* () {
      const it = yield* this.transactionDao.findLoanRecordTransaction(loanRecordId);
      return it != null ? Result.getOrNull(yield* this.mapper.toDomain(it)) : null;
    });
  }

  findAllByLoanId(loanId: UUID): Effect.Effect<Transaction[]> {
    return this.retrieveTrns(/* dbCall = */ () => this.transactionDao.findAllByLoanId(loanId));
  }

  private retrieveTrns(
    dbCall: () => Effect.Effect<readonly TransactionEntity[]>,
    retrieveTags: (entity: TransactionEntity) => Effect.Effect<readonly TagId[]> = () => Effect.succeed([]),
  ): Effect.Effect<Transaction[]> {
    return Effect.gen({ self: this }, function* () {
      const out: Transaction[] = [];
      for (const it of yield* dbCall()) {
        const trn = Result.getOrNull(yield* this.mapper.toDomain(it, /* tags = */ yield* retrieveTags(it)));
        if (trn != null) out.push(trn);
      }
      return out;
    });
  }

  private getTagsForTransactionIds(transactions: readonly TransactionEntity[]): Effect.Effect<Map<UUID, TagId[]>> {
    return this.findTagsForTransactionIds(transactions.map((it) => TransactionId(it.id)));
  }

  private findTagsForTransactionIds(transactionIds: readonly TransactionId[]): Effect.Effect<Map<UUID, TagId[]>> {
    return Effect.map(
      this.tagRepository.findByAssociatedId(transactionIds.map((it) => AssociationId(it.value))),
      (found) => {
        const result = new Map<UUID, TagId[]>();
        for (const [key, value] of found)
          result.set(
            key.value,
            value.map((ta) => ta.id),
          );
        return result;
      },
    );
  }

  private findAllTagAssociations(): Effect.Effect<Map<UUID, TagId[]>> {
    return Effect.map(this.tagRepository.findByAllTagsForAssociations(), (found) => {
      const result = new Map<UUID, TagId[]>();
      for (const [key, value] of found)
        result.set(
          key.value,
          value.map((ta) => ta.id),
        );
      return result;
    });
  }
}
