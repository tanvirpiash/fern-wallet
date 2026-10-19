import * as fc from 'fast-check';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import { type Account, AccountId as AccountIdOf } from '@ivy/data/model/Account';
import { CategoryId as CategoryIdOf } from '@ivy/data/model/Category';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { account as arbAccount } from '@ivy/data/model/testing/ArbAccount';
import {
  Expense,
  Income,
  TransactionId as TransactionIdOf,
  TransactionMetadata,
  Transfer,
} from '@ivy/data/model/Transaction';
import { PositiveValue } from '@ivy/data/model/Value';
import type { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

/** Kotest `Arb.next()` */
function next<A>(arb: fc.Arbitrary<A>): A {
  return fc.sample(arb, 1)[0];
}

const { EUR, USD } = AssetCode;

// companion object
const AccountId = AccountIdOf(UUID.randomUUID());
const ToAccountId = AccountIdOf(UUID.randomUUID());
const CategoryId = CategoryIdOf(UUID.randomUUID());
const RecurringRuleId = UUID.randomUUID();
const PaidForDateTime: Instant = Instant.now();
const LoanId = UUID.randomUUID();
const LoanRecordId = UUID.randomUUID();
const TransactionId = TransactionIdOf(UUID.randomUUID());
const InstantNow = Instant.now();

const ValidIncome = TransactionEntity.create({
  accountId: AccountId.value,
  type: TransactionType.INCOME,
  amount: 100.0,
  toAccountId: null,
  toAmount: null,
  title: 'Income',
  description: 'Income desc',
  dateTime: InstantNow,
  categoryId: CategoryId.value,
  dueDate: null,
  paidForDateTime: PaidForDateTime,
  recurringRuleId: RecurringRuleId,
  attachmentUrl: null,
  loanId: LoanId,
  loanRecordId: LoanRecordId,
  isSynced: true,
  isDeleted: false,
  id: TransactionId.value,
});

const ValidExpense = TransactionEntity.create({
  accountId: AccountId.value,
  type: TransactionType.EXPENSE,
  amount: 100.0,
  toAccountId: null,
  toAmount: null,
  title: 'Expense',
  description: 'Expense desc',
  dateTime: InstantNow,
  categoryId: CategoryId.value,
  dueDate: null,
  paidForDateTime: PaidForDateTime,
  recurringRuleId: RecurringRuleId,
  attachmentUrl: null,
  loanId: LoanId,
  loanRecordId: LoanRecordId,
  isSynced: true,
  isDeleted: false,
  id: TransactionId.value,
});

const ValidTransfer = TransactionEntity.create({
  accountId: AccountId.value,
  type: TransactionType.TRANSFER,
  amount: 100.0,
  toAccountId: ToAccountId.value,
  toAmount: 100.0,
  title: 'Transfer',
  description: 'Transfer desc',
  dateTime: InstantNow,
  categoryId: CategoryId.value,
  dueDate: null,
  paidForDateTime: PaidForDateTime,
  recurringRuleId: RecurringRuleId,
  attachmentUrl: null,
  loanId: LoanId,
  loanRecordId: LoanRecordId,
  isSynced: false,
  isDeleted: false,
  id: TransactionId.value,
});

const Booleans = [false, true];
const SettledRemoved = Booleans.flatMap((settled) => Booleans.map((removed) => ({ settled, removed })));

const Metadata = () =>
  TransactionMetadata({
    recurringRuleId: RecurringRuleId,
    loanId: LoanId,
    paidForDateTime: PaidForDateTime,
    loanRecordId: LoanRecordId,
  });

describe('TransactionMapperTest', () => {
  // mockk<AccountRepository>(): `coEvery { accountRepo.findById(id) } returns x` → `findByIdAnswers.set(id, x)`
  let findByIdAnswers: Map<AccountIdOf, Account | null>;
  let accountRepo: { findById: Mock };

  let mapper: TransactionMapper;

  beforeEach(() => {
    findByIdAnswers = new Map();
    accountRepo = {
      findById: vi.fn((id: AccountIdOf) => {
        if (!findByIdAnswers.has(id)) throw new Error(`no answer found for AccountRepository.findById(${id.value})`);
        return Effect.succeed(findByIdAnswers.get(id) ?? null);
      }),
    };
    mapper = new TransactionMapper(/* accountRepository = */ accountRepo as unknown as AccountRepository);
  });

  function mockkAccounts({ account, toAccount = null }: { account: AssetCode; toAccount?: AssetCode | null }) {
    findByIdAnswers.set(AccountId, next(arbAccount({ asset: Option.some(account) })));
    if (toAccount != null) {
      findByIdAnswers.set(ToAccountId, next(arbAccount({ asset: Option.some(toAccount) })));
    }
  }

  // region entity -> domain
  it.each(Booleans)('maps domain income to entity[settled=%s]', (settled) => {
    // given
    const income = Income({
      id: TransactionId,
      title: NotBlankTrimmedString.unsafe('Income'),
      description: NotBlankTrimmedString.unsafe('Income desc'),
      category: CategoryId,
      time: InstantNow,
      settled: settled,
      metadata: Metadata(),
      value: PositiveValue({
        amount: PositiveDouble.unsafe(100.0),
        asset: AssetCode.unsafe('NGN'),
      }),
      account: AccountId,
      tags: [],
    });

    // when
    const entity = mapper.toEntity(income);

    // then
    const dateTime = InstantNow;
    expect(entity).toEqual(
      TransactionEntity.create({
        accountId: AccountId.value,
        type: TransactionType.INCOME,
        amount: 100.0,
        toAccountId: null,
        toAmount: null,
        title: 'Income',
        description: 'Income desc',
        dateTime: settled ? dateTime : null,
        categoryId: CategoryId.value,
        dueDate: !settled ? dateTime : null,
        paidForDateTime: PaidForDateTime,
        recurringRuleId: RecurringRuleId,
        attachmentUrl: null,
        loanId: LoanId,
        loanRecordId: LoanRecordId,
        isSynced: true,
        isDeleted: false,
        id: TransactionId.value,
      }),
    );
  });

  it.each(Booleans)('maps domain expense to entity[settled=%s]', (settled) => {
    // given
    const expense = Expense({
      id: TransactionId,
      title: NotBlankTrimmedString.unsafe('Expense'),
      description: NotBlankTrimmedString.unsafe('Expense desc'),
      category: CategoryId,
      time: InstantNow,
      settled: settled,
      metadata: Metadata(),
      value: PositiveValue({
        amount: PositiveDouble.unsafe(100.0),
        asset: AssetCode.unsafe('NGN'),
      }),
      account: AccountId,
      tags: [],
    });

    // when
    const entity = mapper.toEntity(expense);

    // then
    const dateTime = InstantNow;
    expect(entity).toEqual(
      TransactionEntity.create({
        accountId: AccountId.value,
        type: TransactionType.EXPENSE,
        amount: 100.0,
        toAccountId: null,
        toAmount: null,
        title: 'Expense',
        description: 'Expense desc',
        dateTime: settled ? dateTime : null,
        categoryId: CategoryId.value,
        dueDate: !settled ? dateTime : null,
        paidForDateTime: PaidForDateTime,
        recurringRuleId: RecurringRuleId,
        attachmentUrl: null,
        loanId: LoanId,
        loanRecordId: LoanRecordId,
        isSynced: true,
        isDeleted: false,
        id: TransactionId.value,
      }),
    );
  });

  it.each(Booleans)('maps domain transfer to entity[settled=%s]', (settled) => {
    // given
    const transfer = Transfer({
      id: TransactionId,
      title: NotBlankTrimmedString.unsafe('Transfer'),
      description: NotBlankTrimmedString.unsafe('Transfer desc'),
      category: CategoryId,
      time: InstantNow,
      settled: settled,
      metadata: Metadata(),
      fromValue: PositiveValue({
        amount: PositiveDouble.unsafe(100.0),
        asset: AssetCode.unsafe('NGN'),
      }),
      fromAccount: AccountId,
      toValue: PositiveValue({
        amount: PositiveDouble.unsafe(100.0),
        asset: AssetCode.unsafe('NGN'),
      }),
      toAccount: ToAccountId,
      tags: [],
    });

    // when
    const entity = mapper.toEntity(transfer);

    // then
    const dateTime = InstantNow;
    expect(entity).toEqual(
      TransactionEntity.create({
        accountId: AccountId.value,
        type: TransactionType.TRANSFER,
        amount: 100.0,
        toAccountId: ToAccountId.value,
        toAmount: 100.0,
        title: 'Transfer',
        description: 'Transfer desc',
        dateTime: settled ? dateTime : null,
        categoryId: CategoryId.value,
        dueDate: !settled ? dateTime : null,
        paidForDateTime: PaidForDateTime,
        recurringRuleId: RecurringRuleId,
        attachmentUrl: null,
        loanId: LoanId,
        loanRecordId: LoanRecordId,
        isSynced: true,
        isDeleted: false,
        id: TransactionId.value,
      }),
    );
  });
  // endregion
  // domain -> entity
  it.each(SettledRemoved)(
    'maps income entity to domain - valid income[settled=$settled,removed=$removed]',
    async ({ settled, removed }) => {
      // given
      const entity = {
        ...ValidIncome,
        dateTime: settled ? InstantNow : null,
        dueDate: !settled ? InstantNow : null,
        isDeleted: removed,
      };
      mockkAccounts({ account: EUR });

      // when
      const income = await Effect.runPromise(mapper.toDomain(entity));

      // then
      if (removed) {
        shouldBeLeft(income);
      } else {
        expect(shouldBeRight(income)).toEqual(
          Income({
            id: TransactionId,
            title: NotBlankTrimmedString.unsafe('Income'),
            description: NotBlankTrimmedString.unsafe('Income desc'),
            category: CategoryId,
            time: InstantNow,
            settled: settled,
            metadata: Metadata(),
            value: PositiveValue({
              amount: PositiveDouble.unsafe(100.0),
              asset: EUR,
            }),
            account: AccountId,
            tags: [],
          }),
        );
      }
    },
  );

  it('maps income entity to domain - blank title is okay', async () => {
    const blankTitleEntity = { ...ValidIncome, title: '' };
    mockkAccounts({ account: EUR });

    // when
    const income = await Effect.runPromise(mapper.toDomain(blankTitleEntity));

    // then
    shouldBeRight(income);
  });

  it('maps income entity to domain - blank description is okay', async () => {
    const blankDescriptionEntity = { ...ValidIncome, description: '' };
    mockkAccounts({ account: EUR });

    // when
    const income = await Effect.runPromise(mapper.toDomain(blankDescriptionEntity));

    // then
    shouldBeRight(income);
  });

  it('maps income entity to domain - no category is okay', async () => {
    const noCategoryEntity = { ...ValidIncome, categoryId: null };
    mockkAccounts({ account: EUR });

    // when
    const income = await Effect.runPromise(mapper.toDomain(noCategoryEntity));

    // then
    shouldBeRight(income);
  });

  it('maps income entity to domain - no recurringId is okay', async () => {
    const noRecurringId = { ...ValidIncome, recurringRuleId: null };
    mockkAccounts({ account: EUR });

    // when
    const income = await Effect.runPromise(mapper.toDomain(noRecurringId));

    // then
    shouldBeRight(income);
  });

  it('maps income entity to domain - no loanId is okay', async () => {
    // given
    const noLoanId = { ...ValidIncome, loanId: null };
    mockkAccounts({ account: USD });

    // when
    const income = await Effect.runPromise(mapper.toDomain(noLoanId));

    // then
    shouldBeRight(income);
  });

  it('maps income entity to domain - no loanRecordId is okay', async () => {
    // given
    const noLoanRecordId = { ...ValidIncome, loanRecordId: null };
    mockkAccounts({ account: EUR });

    // when
    const income = await Effect.runPromise(mapper.toDomain(noLoanRecordId));

    // then
    shouldBeRight(income);
  });

  it('income entity to domain - missing source account is failure', async () => {
    // given
    findByIdAnswers.set(AccountId, null);

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(ValidIncome));

    // then
    shouldBeLeft(transfer);
  });

  it.each(SettledRemoved)(
    'expense entity to domain - valid expense[settled=$settled,removed=$removed]',
    async ({ settled, removed }) => {
      // given
      const entity = {
        ...ValidExpense,
        dateTime: settled ? InstantNow : null,
        dueDate: !settled ? InstantNow : null,
        isDeleted: removed,
      };
      mockkAccounts({ account: EUR });

      // when
      const expense = await Effect.runPromise(mapper.toDomain(entity));

      // then
      if (removed) {
        shouldBeLeft(expense);
      } else {
        expect(shouldBeRight(expense)).toEqual(
          Expense({
            id: TransactionId,
            title: NotBlankTrimmedString.unsafe('Expense'),
            description: NotBlankTrimmedString.unsafe('Expense desc'),
            category: CategoryId,
            time: InstantNow,
            settled: settled,
            metadata: Metadata(),
            value: PositiveValue({
              amount: PositiveDouble.unsafe(100.0),
              asset: EUR,
            }),
            account: AccountId,
            tags: [],
          }),
        );
      }
    },
  );

  it('expense entity to domain - blank title is okay', async () => {
    const blankTitleEntity = { ...ValidExpense, title: '' };
    mockkAccounts({ account: USD });

    // when
    const expense = await Effect.runPromise(mapper.toDomain(blankTitleEntity));

    // then
    shouldBeRight(expense);
  });

  it('expense entity to domain - blank description is okay', async () => {
    const blankDescriptionEntity = { ...ValidExpense, description: '' };
    mockkAccounts({ account: EUR });

    // when
    const expense = await Effect.runPromise(mapper.toDomain(blankDescriptionEntity));

    // then
    shouldBeRight(expense);
  });

  it('expense entity to domain - no category is okay', async () => {
    // given
    const noCategoryEntity = { ...ValidExpense, categoryId: null };
    mockkAccounts({ account: EUR });

    // when
    const expense = await Effect.runPromise(mapper.toDomain(noCategoryEntity));

    // then
    shouldBeRight(expense);
  });

  it('expense entity to domain - no recurringId is okay', async () => {
    const noRecurringId = { ...ValidExpense, recurringRuleId: null };
    mockkAccounts({ account: EUR });

    // when
    const expense = await Effect.runPromise(mapper.toDomain(noRecurringId));

    // then
    shouldBeRight(expense);
  });

  it('expense entity to domain - no loanId is okay', async () => {
    const noLoanId = { ...ValidExpense, loanId: null };
    mockkAccounts({ account: USD });

    // when
    const expense = await Effect.runPromise(mapper.toDomain(noLoanId));

    // then
    shouldBeRight(expense);
  });

  it('expense entity to domain - no loanRecordId is okay', async () => {
    // given
    const noLoanRecordId = { ...ValidExpense, loanRecordId: null };
    mockkAccounts({ account: EUR });

    // when
    const expense = await Effect.runPromise(mapper.toDomain(noLoanRecordId));

    // then
    shouldBeRight(expense);
  });

  it('expense entity to domain - missing source account is failure', async () => {
    // given
    findByIdAnswers.set(AccountId, null);

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(ValidExpense));

    // then
    shouldBeLeft(transfer);
  });

  it.each(SettledRemoved)(
    'transfer entity to domain - valid transfer[settled=$settled,removed=$removed]',
    async ({ settled, removed }) => {
      // given
      const entity = {
        ...ValidTransfer,
        dateTime: settled ? InstantNow : null,
        dueDate: !settled ? InstantNow : null,
        isDeleted: removed,
        amount: 50.0,
        toAmount: 55.0,
      };
      mockkAccounts({
        account: EUR,
        toAccount: USD,
      });

      // when
      const transfer = await Effect.runPromise(mapper.toDomain(entity));

      // then
      if (removed) {
        shouldBeLeft(transfer);
      } else {
        expect(shouldBeRight(transfer)).toEqual(
          Transfer({
            id: TransactionId,
            title: NotBlankTrimmedString.unsafe('Transfer'),
            description: NotBlankTrimmedString.unsafe('Transfer desc'),
            category: CategoryId,
            time: InstantNow,
            settled: settled,
            metadata: Metadata(),
            fromValue: PositiveValue({
              amount: PositiveDouble.unsafe(50.0),
              asset: EUR,
            }),
            fromAccount: AccountId,
            toValue: PositiveValue({
              amount: PositiveDouble.unsafe(55.0),
              asset: USD,
            }),
            toAccount: ToAccountId,
            tags: [],
          }),
        );
      }
    },
  );

  it('transfer entity to domain - blank title is okay', async () => {
    // given
    const blankTitleEntity = { ...ValidTransfer, title: '' };
    mockkAccounts({
      account: EUR,
      toAccount: EUR,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(blankTitleEntity));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - blank description is okay', async () => {
    const blankDescriptionEntity = { ...ValidTransfer, description: '' };
    mockkAccounts({
      account: USD,
      toAccount: USD,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(blankDescriptionEntity));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - no category is okay', async () => {
    // given
    const noCategoryEntity = { ...ValidTransfer, categoryId: null };
    mockkAccounts({
      account: USD,
      toAccount: EUR,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(noCategoryEntity));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - no recurringId is okay', async () => {
    // given
    const noRecurringId = { ...ValidTransfer, recurringRuleId: null };
    mockkAccounts({
      account: EUR,
      toAccount: USD,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(noRecurringId));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - no loanId is okay', async () => {
    // given
    const noLoanId = { ...ValidTransfer, loanId: null };
    mockkAccounts({
      account: USD,
      toAccount: USD,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(noLoanId));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - no loanRecordId is okay', async () => {
    // given
    const noLoanRecordId = { ...ValidTransfer, loanRecordId: null };
    mockkAccounts({
      account: EUR,
      toAccount: USD,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(noLoanRecordId));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - no toAmount is okay', async () => {
    // given
    const noLoanRecordId = { ...ValidTransfer, toAmount: null };
    mockkAccounts({
      account: EUR,
      toAccount: USD,
    });

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(noLoanRecordId));

    // then
    shouldBeRight(transfer);
  });

  it('transfer entity to domain - missing source account is failure', async () => {
    // given
    findByIdAnswers.set(AccountId, null);
    findByIdAnswers.set(ToAccountId, next(arbAccount({ asset: Option.some(EUR) })));

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(ValidTransfer));

    // then
    shouldBeLeft(transfer);
  });

  it('transfer entity to domain - missing destination account is failure', async () => {
    // given
    findByIdAnswers.set(AccountId, next(arbAccount({ asset: Option.some(EUR) })));
    findByIdAnswers.set(ToAccountId, null);

    // when
    const transfer = await Effect.runPromise(mapper.toDomain(ValidTransfer));

    // then
    shouldBeLeft(transfer);
  });
  // endregion
});
