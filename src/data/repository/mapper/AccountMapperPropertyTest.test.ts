import * as fc from 'fast-check';
import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { invalidAccountEntity, validAccountEntity } from '@ivy/data/ArbAccountEntity';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { account } from '@ivy/data/model/testing/ArbAccount';
import type { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { AccountMapper } from '@ivy/data/repository/mapper/AccountMapper';

/** kotest-assertions-arrow `shouldBeLeft()` / `shouldBeRight()` */
function shouldBeLeft<A, E>(self: Result.Result<A, E>): E {
  if (!Result.isFailure(self)) throw new Error(`Expected Either.Left, but found Either.Right(${String(self.success)})`);
  return self.failure;
}

function shouldBeRight<A, E>(self: Result.Result<A, E>): A {
  if (!Result.isSuccess(self)) throw new Error(`Expected Either.Right, but found Either.Left(${String(self.failure)})`);
  return self.success;
}

describe('AccountMapperPropertyTest', () => {
  let currencyRepository: { getBaseCurrency: Mock };

  let mapper: AccountMapper;

  beforeEach(() => {
    // mockk<CurrencyRepository>()
    currencyRepository = {
      getBaseCurrency: vi.fn(() => {
        throw new Error('no answer found for CurrencyRepository.getBaseCurrency()');
      }),
    };
    mapper = new AccountMapper(/* currencyRepository = */ currencyRepository as unknown as CurrencyRepository);
  });

  it('property - domain-entity isomorphism', async () => {
    await fc.assert(
      fc.asyncProperty(account(), async (accOrig) => {
        // when: domain -> entity -> domain
        const entityOne = mapper.toEntity(accOrig);
        const accTwo = Result.getOrNull(await Effect.runPromise(mapper.toDomain(entityOne)));

        // then: the recovered domain trn must be the same
        expect(accTwo).not.toBeNull();
        expect(accTwo).toEqual(accOrig);

        // and when again: domain -> entity
        const entityTwo = mapper.toEntity(accTwo!);

        // then: the recovered entity must be the same
        expect(entityTwo).toEqual(entityOne);
      }),
    );
  });

  it('maps invalid accounts - always fails', async () => {
    await fc.assert(
      fc.asyncProperty(invalidAccountEntity(), async (entity) => {
        // given
        currencyRepository.getBaseCurrency.mockReturnValue(Effect.succeed(AssetCode.EUR));

        // when
        const res = await Effect.runPromise(mapper.toDomain(entity));

        // then
        shouldBeLeft(res);
      }),
    );
  });

  it('maps valid accounts - always succeeds', async () => {
    await fc.assert(
      fc.asyncProperty(validAccountEntity(), async (entity) => {
        // given
        currencyRepository.getBaseCurrency.mockReturnValue(Effect.succeed(AssetCode.EUR));

        // when
        const res = await Effect.runPromise(mapper.toDomain(entity));

        // then
        shouldBeRight(res);
      }),
    );
  });
});
