import * as fc from 'fast-check';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { instant, invalidTransactionEntity, validTransactionEntity } from '@ivy/data/ArbTransactionEntity';
import { FakeTransactionDao } from '@ivy/data/db/dao/fake/FakeTransactionDao';
import type { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import type { WriteTransactionDao } from '@ivy/data/db/dao/write/WriteTransactionDao';
import { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import type { AccountId } from '@ivy/data/model/Account';
import type { Transaction } from '@ivy/data/model/Transaction';
import { accountId } from '@ivy/data/model/testing/ArbAccount';
import { transaction, transactionId } from '@ivy/data/model/testing/ArbTransaction';
import { ModelFixtures } from '@ivy/data/model/testing/ModelFixtures';
import type { TagRepository } from '@ivy/data/repository/TagRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import type { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';

type TrnMappingRow = readonly [TransactionEntity, Result.Result<Transaction, string>];

/** Kotest `Arb.next()` */
function next<A>(arb: fc.Arbitrary<A>): A {
  return fc.sample(arb, 1)[0];
}

/** A mockk stubbed call: `coEvery { fn(*args) }` (args matched by equality). */
interface DaoCall {
  readonly fn: Mock;
  readonly args: readonly unknown[];
}

function coEveryReturns(call: DaoCall, value: unknown): void {
  call.fn.mockImplementation((...actual: unknown[]) => {
    expect(actual).toEqual(call.args);
    return Effect.succeed(value);
  });
}

describe('TransactionRepositoryTest', () => {
  // mockk<TransactionMapper>(): `coEvery { entity.toDomain(any()) } returns x` → `toDomainAnswers.set(entity, x)`,
  // `every { trn.toEntity() } returns x` → `toEntityAnswers.set(trn, x)`
  let toDomainAnswers: Map<TransactionEntity, Result.Result<Transaction, string>>;
  let toEntityAnswers: Map<Transaction, TransactionEntity>;
  let mapper: { toDomain: Mock; toEntity: Mock };
  // mockk<TransactionDao>()
  let transactionDao: {
    findById: Mock;
    findAll: Mock;
    findAllByTypeAndAccount: Mock;
    findAllTransfersToAccount: Mock;
    findByIds: Mock;
    findAllBetween: Mock;
    findAllByAccountAndBetween: Mock;
    findAllToAccountAndBetween: Mock;
    findAllDueToBetweenByCategory: Mock;
    findAllDueToBetweenByCategoryUnspecified: Mock;
    findAllDueToBetweenByAccount: Mock;
    findAllByCategoryAndTypeAndBetween: Mock;
  };
  // mockk<WriteTransactionDao>()
  let writeTransactionDao: WriteTransactionDao;
  // mockk<TagRepository>(relaxed = true)
  let tagRepository: { findByAssociatedId: Mock; findByAllTagsForAssociations: Mock };

  let repository: TransactionRepository;

  beforeEach(() => {
    toDomainAnswers = new Map();
    toEntityAnswers = new Map();
    mapper = {
      toDomain: vi.fn((entity: TransactionEntity) => {
        const answer = toDomainAnswers.get(entity);
        if (answer === undefined) throw new Error('no answer found for TransactionMapper.toDomain()');
        return Effect.succeed(answer);
      }),
      toEntity: vi.fn((trn: Transaction) => {
        const answer = toEntityAnswers.get(trn);
        if (answer === undefined) throw new Error('no answer found for TransactionMapper.toEntity()');
        return answer;
      }),
    };
    transactionDao = {
      findById: vi.fn(),
      findAll: vi.fn(),
      findAllByTypeAndAccount: vi.fn(),
      findAllTransfersToAccount: vi.fn(),
      findByIds: vi.fn(),
      findAllBetween: vi.fn(),
      findAllByAccountAndBetween: vi.fn(),
      findAllToAccountAndBetween: vi.fn(),
      findAllDueToBetweenByCategory: vi.fn(),
      findAllDueToBetweenByCategoryUnspecified: vi.fn(),
      findAllDueToBetweenByAccount: vi.fn(),
      findAllByCategoryAndTypeAndBetween: vi.fn(),
    };
    writeTransactionDao = {} as WriteTransactionDao;
    tagRepository = {
      findByAssociatedId: vi.fn(() => Effect.succeed(new Map())),
      findByAllTagsForAssociations: vi.fn(() => Effect.succeed(new Map())),
    };

    repository = newRepository(/* fakeDao = */ null);
  });

  function newRepository(fakeDao: FakeTransactionDao | null): TransactionRepository {
    return new TransactionRepository(
      /* mapper = */ mapper as unknown as TransactionMapper,
      /* transactionDao = */ fakeDao ?? (transactionDao as unknown as TransactionDao),
      /* writeTransactionDao = */ fakeDao ?? writeTransactionDao,
      /* dispatchersProvider = */ TestDispatchersProvider,
      /* tagRepository = */ tagRepository as unknown as TagRepository,
    );
  }

  it('find by id - not existing', async () => {
    // given
    const transactionId = ModelFixtures.TransactionId;
    coEveryReturns({ fn: transactionDao.findById, args: [transactionId.value] }, null);

    // when
    const trn = await Effect.runPromise(repository.findById(transactionId));

    // then
    expect(trn).toBe(null);
  });

  it('find by id - existing, successful mapping', async () => {
    // given
    const transactionId = ModelFixtures.TransactionId;
    const entity = {} as TransactionEntity; // mockk<TransactionEntity>()
    const transaction = {} as Transaction; // mockk<Transaction>()
    coEveryReturns({ fn: transactionDao.findById, args: [transactionId.value] }, entity);
    toDomainAnswers.set(entity, Result.succeed(transaction));

    // when
    const trn = await Effect.runPromise(repository.findById(transactionId));

    // then
    expect(trn).toBe(transaction);
  });

  it('find by id - existing, failed mapping', async () => {
    // given
    const transactionId = ModelFixtures.TransactionId;
    const entity = {} as TransactionEntity; // mockk<TransactionEntity>()
    coEveryReturns({ fn: transactionDao.findById, args: [transactionId.value] }, entity);
    toDomainAnswers.set(entity, Result.fail('err'));

    // when
    const trn = await Effect.runPromise(repository.findById(transactionId));

    // then
    expect(trn).toBe(null);
  });

  it('find all', () =>
    transactionsTestCase({
      daoMethod: () => ({ fn: transactionDao.findAll, args: [] }),
      repoMethod: () => repository.findAll(),
    }));

  it('findAllIncomeByAccount', () => {
    const account = ModelFixtures.AccountId;

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllByTypeAndAccount,
        args: [/* type = */ TransactionType.INCOME, /* accountId = */ account.value],
      }),
      repoMethod: () => repository.findAllIncomeByAccount(account),
      mapExpectedResult: (it) => it.filter((it) => it._tag === 'Income'),
    });
  });

  it('findAllExpenseByAccount', () => {
    const account = ModelFixtures.AccountId;

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllByTypeAndAccount,
        args: [/* type = */ TransactionType.EXPENSE, /* accountId = */ account.value],
      }),
      repoMethod: () => repository.findAllExpenseByAccount(account),
      mapExpectedResult: (it) => it.filter((it) => it._tag === 'Expense'),
    });
  });

  it('findAllTransferByAccount', () => {
    const account = ModelFixtures.AccountId;

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllByTypeAndAccount,
        args: [/* type = */ TransactionType.TRANSFER, /* accountId = */ account.value],
      }),
      repoMethod: () => repository.findAllTransferByAccount(account),
      mapExpectedResult: (it) => it.filter((it) => it._tag === 'Transfer'),
    });
  });

  it('findAllTransfersToAccount', () => {
    const account = ModelFixtures.AccountId;

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllTransfersToAccount,
        args: [/* toAccountId = */ account.value],
      }),
      repoMethod: () => repository.findAllTransfersToAccount(account),
      mapExpectedResult: (it) => it.filter((it) => it._tag === 'Transfer'),
    });
  });

  it('find all by ids', () => {
    // Kotest `Arb.list()` default size range: 0..100
    const ids = next(fc.array(transactionId(), { minLength: 0, maxLength: 100 }));
    return transactionsTestCase({
      daoMethod: () => ({ fn: transactionDao.findByIds, args: [ids.map((it) => it.value)] }),
      repoMethod: () => repository.findByIds(ids),
    });
  });

  it('find all between', () => {
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllBetween,
        args: [/* startDate = */ startDate, /* endDate = */ endDate],
      }),
      repoMethod: () => repository.findAllBetween(/* startDate = */ startDate, /* endDate = */ endDate),
    });
  });

  it('findAllByAccountAndBetween', () => {
    const account = ModelFixtures.AccountId;
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllByAccountAndBetween,
        args: [/* accountId = */ account.value, /* startDate = */ startDate, /* endDate = */ endDate],
      }),
      repoMethod: () =>
        repository.findAllByAccountAndBetween(
          /* accountId = */ account,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    });
  });

  it('findAllToAccountAndBetween', () => {
    const account = ModelFixtures.AccountId;
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllToAccountAndBetween,
        args: [/* toAccountId = */ account.value, /* startDate = */ startDate, /* endDate = */ endDate],
      }),
      repoMethod: () =>
        repository.findAllToAccountAndBetween(
          /* toAccountId = */ account,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    });
  });

  it('findAllDueToBetweenByCategory', () => {
    const category = ModelFixtures.CategoryId;
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllDueToBetweenByCategory,
        args: [/* startDate = */ startDate, /* endDate = */ endDate, /* categoryId = */ category.value],
      }),
      repoMethod: () =>
        repository.findAllDueToBetweenByCategory(
          /* startDate = */ startDate,
          /* endDate = */ endDate,
          /* categoryId = */ category,
        ),
    });
  });

  it('findAllDueToBetweenByCategoryUnspecified', () => {
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllDueToBetweenByCategoryUnspecified,
        args: [/* startDate = */ startDate, /* endDate = */ endDate],
      }),
      repoMethod: () =>
        repository.findAllDueToBetweenByCategoryUnspecified(/* startDate = */ startDate, /* endDate = */ endDate),
    });
  });

  it('findAllDueToBetweenByAccount', () => {
    const account = ModelFixtures.AccountId;
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllDueToBetweenByAccount,
        args: [/* startDate = */ startDate, /* endDate = */ endDate, /* accountId = */ account.value],
      }),
      repoMethod: () =>
        repository.findAllDueToBetweenByAccount(
          /* startDate = */ startDate,
          /* endDate = */ endDate,
          /* accountId = */ account,
        ),
    });
  });

  it('findAllByCategoryAndTypeAndBetween', () => {
    const categoryId = ModelFixtures.CategoryId;
    const trnType = TransactionType.EXPENSE;
    const startDate = next(instant());
    const endDate = next(instant());

    return transactionsTestCase({
      daoMethod: () => ({
        fn: transactionDao.findAllByCategoryAndTypeAndBetween,
        args: [
          /* categoryId = */ categoryId.value,
          /* type = */ trnType,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ],
      }),
      repoMethod: () =>
        repository.findAllByCategoryAndTypeAndBetween(
          /* categoryId = */ categoryId.value,
          /* type = */ trnType,
          /* startDate = */ startDate,
          /* endDate = */ endDate,
        ),
    });
  });

  it('save', async () => {
    // given
    repository = newRepository(/* fakeDao = */ new FakeTransactionDao());
    const trn = mockkFakeTrnMapping();

    // when
    await Effect.runPromise(repository.save(trn));

    // then
    const savedTrn = await Effect.runPromise(repository.findById(trn.id));
    expect(savedTrn).toEqual(trn);
  });

  it('saveMany', async () => {
    // given
    repository = newRepository(/* fakeDao = */ new FakeTransactionDao());
    const trn1 = mockkFakeTrnMapping();
    const trn2 = mockkFakeTrnMapping();

    // when
    await Effect.runPromise(repository.saveMany([trn1, trn2]));

    // then
    const savedTrns = await Effect.runPromise(repository.findAll());
    expect(new Set(savedTrns)).toEqual(new Set([trn1, trn2]));
  });

  it('deleteById', async () => {
    // given
    repository = newRepository(/* fakeDao = */ new FakeTransactionDao());
    const trn = mockkFakeTrnMapping();
    await Effect.runPromise(repository.save(trn));

    // when
    await Effect.runPromise(repository.deleteById(trn.id));

    // then
    expect(await Effect.runPromise(repository.findById(trn.id))).toBe(null);
  });

  it('deleteAllByAccountId', async () => {
    // given
    repository = newRepository(/* fakeDao = */ new FakeTransactionDao());
    const acc1 = next(accountId());
    const acc2 = next(accountId());
    const trnOneAcc1 = mockkFakeTrnMapping(/* account = */ acc1);
    const trnTwoAcc1 = mockkFakeTrnMapping(/* account = */ acc1);
    const trnAcc2 = mockkFakeTrnMapping(/* account = */ acc2);
    await Effect.runPromise(repository.saveMany([trnOneAcc1, trnTwoAcc1, trnAcc2]));

    // when
    await Effect.runPromise(repository.deleteAllByAccountId(/* accountId = */ acc1));

    // then
    expect(await Effect.runPromise(repository.findAll())).toEqual([trnAcc2]);
  });

  it('countNumberOfTransactions', async () => {
    // given
    repository = newRepository(/* fakeDao = */ new FakeTransactionDao());

    expect((await Effect.runPromise(repository.countHappenedTransactions())).value).toBeGreaterThanOrEqual(0);
  });

  it('deleteAll', async () => {
    // given
    repository = newRepository(/* fakeDao = */ new FakeTransactionDao());
    const trn1 = mockkFakeTrnMapping();
    const trn2 = mockkFakeTrnMapping();
    const trn3 = mockkFakeTrnMapping();
    await Effect.runPromise(repository.saveMany([trn1, trn2, trn3]));

    // when
    await Effect.runPromise(repository.deleteAll());

    // then
    expect(await Effect.runPromise(repository.findAll())).toEqual([]);
  });

  function mockkFakeTrnMapping(account: AccountId = next(accountId())): Transaction {
    const trn = next(transaction({ account: Option.some(account) }));
    // mockk<TransactionEntity>(relaxed = true) { id; accountId } — the other fields get relaxed defaults
    const entity = TransactionEntity.create({
      accountId: account.value,
      type: TransactionType.INCOME,
      amount: 0.0,
      id: trn.id.value,
    });
    toEntityAnswers.set(trn, entity);
    toDomainAnswers.set(entity, Result.succeed(trn));
    return trn;
  }

  async function transactionsTestCase({
    daoMethod,
    repoMethod,
    mapExpectedResult = (it) => it,
  }: {
    daoMethod: () => DaoCall;
    repoMethod: () => Effect.Effect<readonly Transaction[]>;
    mapExpectedResult?: (trns: readonly Transaction[]) => readonly Transaction[];
  }): Promise<void> {
    await fc.assert(
      fc.asyncProperty(
        // Kotest `Arb.map(arb = Arb.trnMappingRow(), minSize = 0, maxSize = 10)`
        fc.array(trnMappingRow(), { minLength: 0, maxLength: 10 }).map((rows) => new Map(rows)),
        async (trnMapping) => {
          // given
          coEveryReturns(daoMethod(), [...trnMapping.keys()]);
          for (const [entity, mappingRes] of trnMapping) {
            toDomainAnswers.set(entity, mappingRes);
          }

          // when
          const trns = await Effect.runPromise(repoMethod());

          // then
          const expectedTrns = [...trnMapping.values()].flatMap((it) => (Result.isSuccess(it) ? [it.success] : []));
          expect(new Set(trns)).toEqual(new Set(mapExpectedResult(expectedTrns)));
        },
      ),
    );
  }

  function trnMappingRow(): fc.Arbitrary<TrnMappingRow> {
    return fc.gen().map((g): TrnMappingRow => {
      const isValid = g(fc.boolean);
      if (isValid) {
        return [g(validTransactionEntity), Result.succeed(g(transaction))];
      } else {
        // Kotest `Arb.string()`: 0..100 printable-ASCII chars
        return [g(invalidTransactionEntity), Result.fail(g(() => fc.string({ minLength: 0, maxLength: 100 })))];
      }
    });
  }
});
