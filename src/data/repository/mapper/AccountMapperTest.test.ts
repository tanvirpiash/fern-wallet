import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { Account, AccountId } from '@ivy/data/model/Account';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { ModelFixtures } from '@ivy/data/model/testing/ModelFixtures';
import type { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { AccountMapper } from '@ivy/data/repository/mapper/AccountMapper';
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

// companion object
const ValidEntity = AccountEntity.create({
  name: 'Test',
  currency: 'USD',
  color: 42,
  icon: 'icon',
  includeInBalance: true,
  isSynced: true,
  isDeleted: false,
  id: UUID.randomUUID(),
});

const Booleans = [false, true];

describe('AccountMapperTest', () => {
  let currencyRepository: { getBaseCurrency: Mock };

  let mapper: AccountMapper;

  beforeEach(() => {
    // mockk<CurrencyRepository>(relaxed = true)
    currencyRepository = { getBaseCurrency: vi.fn() };
    mapper = new AccountMapper(/* currencyRepository = */ currencyRepository as unknown as CurrencyRepository);
  });

  it.each(Booleans)('maps domain to entity[includeInBalance=%s]', (includeInBalance) => {
    // given
    const account = Account({
      id: ModelFixtures.AccountId,
      name: NotBlankTrimmedString.unsafe('Test'),
      asset: AssetCode.unsafe('USD'),
      color: ColorInt(42),
      icon: IconAsset.unsafe('icon'),
      includeInBalance: includeInBalance,
      orderNum: 3.14,
    });

    // when
    const entity = mapper.toEntity(account);

    // then
    expect(entity).toEqual(
      AccountEntity.create({
        name: 'Test',
        currency: 'USD',
        color: 42,
        icon: 'icon',
        includeInBalance: includeInBalance,
        orderNum: 3.14,
        isSynced: true,
        isDeleted: false,
        id: ModelFixtures.AccountId.value,
      }),
    );
  });

  // region entity to domain
  it.each(Booleans.flatMap((includeInBalance) => Booleans.map((removed) => ({ includeInBalance, removed }))))(
    'maps entity to domain - valid entity[includeInBalance=$includeInBalance,removed=$removed]',
    async ({ includeInBalance, removed }) => {
      // given
      const entity = {
        ...ValidEntity,
        orderNum: 42.0,
        includeInBalance: includeInBalance,
        isDeleted: removed,
      };

      // when
      const result = await Effect.runPromise(mapper.toDomain(entity));

      // then
      if (removed) {
        shouldBeLeft(result);
      } else {
        expect(shouldBeRight(result)).toEqual(
          Account({
            id: AccountId(entity.id),
            name: NotBlankTrimmedString.unsafe('Test'),
            asset: AssetCode.unsafe('USD'),
            color: ColorInt(42),
            icon: IconAsset.unsafe('icon'),
            includeInBalance: includeInBalance,
            orderNum: 42.0,
          }),
        );
      }
    },
  );

  it('maps entity to domain - name missing', async () => {
    // given
    const corruptedEntity = { ...ValidEntity, name: '' };

    // when
    const result = await Effect.runPromise(mapper.toDomain(corruptedEntity));

    // then
    shouldBeLeft(result);
  });

  it('maps entity to domain - currency missing, fallbacks to base currency', async () => {
    // given
    const corruptedEntity = { ...ValidEntity, currency: null };
    currencyRepository.getBaseCurrency.mockReturnValue(Effect.succeed(AssetCode.unsafe('BGN')));

    // when
    const result = await Effect.runPromise(mapper.toDomain(corruptedEntity));

    // then
    expect(shouldBeRight(result).asset).toEqual(AssetCode.unsafe('BGN'));
  });

  it('maps entity to domain - missing icon is okay', async () => {
    // given
    const missingIconEntity = { ...ValidEntity, icon: null };

    // when
    const result = await Effect.runPromise(mapper.toDomain(missingIconEntity));

    // then
    expect(shouldBeRight(result).icon).toBe(null);
  });

  it('maps entity to domain - invalid icon is okay', async () => {
    // given
    const invalidIconEntity = { ...ValidEntity, icon: 'invalid icon' };

    // when
    const result = await Effect.runPromise(mapper.toDomain(invalidIconEntity));

    // then
    expect(shouldBeRight(result).icon).toBe(null);
  });
  // endregion
});
