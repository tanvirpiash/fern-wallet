import * as fc from 'fast-check';
import { AccountEntity } from './db/entity/AccountEntity';
import { colorInt, iconAsset, maybe, notBlankTrimmedString } from './model/testing/ArbUtils';

export function invalidAccountEntity(): fc.Arbitrary<AccountEntity> {
  return fc.gen().map((g) => {
    const validEntity = g(validAccountEntity);
    return {
      ...validEntity,
      name: g(() => fc.constantFrom('', ' ', '  ')),
    };
  });
}

export function validAccountEntity(): fc.Arbitrary<AccountEntity> {
  return fc.gen().map((g) =>
    AccountEntity.create({
      name: g(notBlankTrimmedString).value,
      // NOTE(port): Kotest `Arb.string()` = 0..100 printable-ASCII code points (see ArbUtils).
      currency: g(() => maybe(fc.string({ minLength: 0, maxLength: 100 }))),
      color: g(colorInt).value,
      icon: g(iconAsset).id,
      // Kotest `Arb.double().removeEdgecases()` → no bias towards NaN/±Infinity/±0.0.
      orderNum: g(() => fc.noBias(fc.double())),
      includeInBalance: g(fc.boolean),
      isSynced: g(fc.boolean),
      isDeleted: false,
      id: g(() => fc.uuid({ version: 4 })),
    }),
  );
}
