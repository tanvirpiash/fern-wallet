import * as fc from 'fast-check';
import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import {
  invalidIncomeOrExpense,
  invalidTransfer,
  validIncomeOrExpense,
  validTransfer,
} from '@ivy/data/ArbTransactionEntity';
import type { TransactionEntity } from '@ivy/data/db/entity/TransactionEntity';
import { type Account, AccountId } from '@ivy/data/model/Account';
import { account as arbAccount } from '@ivy/data/model/testing/ArbAccount';
import { transaction } from '@ivy/data/model/testing/ArbTransaction';
import { getFromAccount, getFromValue } from '@ivy/data/model/Transaction';
import type { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';

/** Kotest `Arb.next()` */
function next<A>(arb: fc.Arbitrary<A>): A {
  return fc.sample(arb, 1)[0];
}

describe('TransactionMapperPropertyTest', () => {
  // mockk<AccountRepository>(): `coEvery { accountRepo.findById(id) } returns x` → `findByIdAnswers.set(id, x)`
  let findByIdAnswers: Map<AccountId, Account | null>;
  let accountRepo: { findById: Mock };

  let mapper: TransactionMapper;

  beforeEach(() => {
    findByIdAnswers = new Map();
    accountRepo = {
      findById: vi.fn((id: AccountId) => {
        if (!findByIdAnswers.has(id)) throw new Error(`no answer found for AccountRepository.findById(${id.value})`);
        return Effect.succeed(findByIdAnswers.get(id) ?? null);
      }),
    };
    mapper = new TransactionMapper(/* accountRepository = */ accountRepo as unknown as AccountRepository);
  });

  it('property - domain-entity isomorphism', async () => {
    await fc.assert(
      fc.asyncProperty(transaction(), async (trnOrig) => {
        // given
        const account = next(
          arbAccount({
            accountId: Option.some(getFromAccount(trnOrig)),
            asset: Option.some(getFromValue(trnOrig).asset),
          }),
        );
        findByIdAnswers.set(account.id, account);

        if (trnOrig._tag === 'Transfer') {
          const toAccount = next(
            arbAccount({
              accountId: Option.some(trnOrig.toAccount),
              asset: Option.some(trnOrig.toValue.asset),
            }),
          );
          findByIdAnswers.set(toAccount.id, toAccount);
        }

        // when: domain -> entity -> domain
        const entityOne = mapper.toEntity(trnOrig);
        const trnTwo = Result.getOrNull(await Effect.runPromise(mapper.toDomain(entityOne, /* tags = */ [])));

        // then: the recovered domain trn must be the same
        expect(trnTwo).not.toBeNull();
        expect(trnTwo).toEqual(trnOrig);

        // and when again: domain -> entity
        const entityTwo = mapper.toEntity(trnTwo!);

        // then: the recovered entity must be the same
        expect(entityTwo).toEqual(entityOne);
      }),
    );
  });

  it('maps valid transfer to domain - success', async () => {
    await fc.assert(
      fc.asyncProperty(validTransfer(), async (entity) => {
        // given
        mockkValidAccounts(entity);

        // when
        const res = await Effect.runPromise(mapper.toDomain(entity, /* tags = */ []));

        // then
        return Result.isSuccess(res);
      }),
    );
  });

  it('maps invalid transfer to domain - fails', async () => {
    await fc.assert(
      fc.asyncProperty(invalidTransfer(), async (entity) => {
        // given
        mockkValidAccounts(entity);

        // when
        const res = await Effect.runPromise(mapper.toDomain(entity, /* tags = */ []));

        // then
        return Result.isFailure(res);
      }),
    );
  });

  it('maps invalid incomes or expense to domain - fails', async () => {
    await fc.assert(
      fc.asyncProperty(invalidIncomeOrExpense(), async (entity) => {
        // given
        mockkValidAccounts(entity);

        // when
        const res = await Effect.runPromise(mapper.toDomain(entity, /* tags = */ []));

        // then
        return Result.isFailure(res);
      }),
    );
  });

  it('maps valid incomes or expense to domain - success', async () => {
    await fc.assert(
      fc.asyncProperty(validIncomeOrExpense(), async (entity) => {
        // given
        mockkValidAccounts(entity);

        // when
        const res = await Effect.runPromise(mapper.toDomain(entity, /* tags = */ []));

        // then
        return Result.isSuccess(res);
      }),
    );
  });

  function mockkValidAccounts(entity: TransactionEntity) {
    findByIdAnswers.set(AccountId(entity.accountId), next(arbAccount()));
    const toAccountId = entity.toAccountId;
    if (toAccountId != null) {
      findByIdAnswers.set(AccountId(toAccountId), next(arbAccount()));
    }
  }
});
