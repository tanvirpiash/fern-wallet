import * as fc from 'fast-check';
import * as Option from 'effect/Option';
import { Account, AccountId } from '../Account';
import type { AssetCode } from '../primitive/AssetCode';
import { assetCode } from './ArbTransaction';
import { colorInt, getOrElseArb, iconAsset, maybe, notBlankTrimmedString } from './ArbUtils';

export function account({
  accountId: accountIdOpt = Option.none(),
  asset = Option.none(),
  includeInBalance = Option.none(),
  orderNum = Option.none(),
}: {
  accountId?: Option.Option<AccountId>;
  asset?: Option.Option<AssetCode>;
  includeInBalance?: Option.Option<boolean>;
  orderNum?: Option.Option<number>;
} = {}): fc.Arbitrary<Account> {
  return fc
    .record({
      id: getOrElseArb(accountIdOpt, () => accountId()),
      name: notBlankTrimmedString(),
      asset: getOrElseArb(asset, () => assetCode()),
      color: colorInt(),
      icon: maybe(iconAsset()),
      includeInBalance: getOrElseArb(includeInBalance, () => fc.boolean()),
      // NOTE(port): Kotest `Arb.double()` (edge cases incl. NaN, ±Infinity, -0.0) → `fc.double()` (same specials).
      orderNum: getOrElseArb(orderNum, () => fc.double()),
    })
    .map((it) => Account(it));
}

// NOTE(port): Kotest `Arb.uuid()` (V4) also has the nil UUID as its only edge case; `fc.uuid({ version: 4 })`
// doesn't generate it.
export function accountId(): fc.Arbitrary<AccountId> {
  return fc.uuid({ version: 4 }).map(AccountId);
}
