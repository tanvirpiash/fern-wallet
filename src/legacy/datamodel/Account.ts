import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { AccountEntity } from '@ivy/data/db/entity/AccountEntity';
import { Account as DomainAccount, AccountId } from '@ivy/data/model/Account';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import type { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface Account {
  readonly name: string;
  readonly color: number;
  readonly currency: string | null;
  readonly icon: string | null;
  readonly orderNum: number;
  readonly includeInBalance: boolean;

  readonly isSynced: boolean;
  readonly isDeleted: boolean;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Account(
  p: Pick<Account, 'name' | 'color'> & Partial<Omit<Account, 'name' | 'color'>>,
): Account {
  return {
    currency: null,
    icon: null,
    orderNum: 0.0,
    includeInBalance: true,
    isSynced: false,
    isDeleted: false,
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}

export function toEntity(self: Account): AccountEntity {
  return AccountEntity.create({
    name: self.name,
    currency: self.currency,
    color: self.color,
    icon: self.icon,
    orderNum: self.orderNum,
    includeInBalance: self.includeInBalance,
    isSynced: self.isSynced,
    isDeleted: self.isDeleted,
    id: self.id,
  });
}

export function toDomainAccount(
  self: Account,
  currencyRepository: CurrencyRepository,
): Effect.Effect<Result.Result<DomainAccount, string>> {
  return Effect.result(
    Effect.gen(function* () {
      return DomainAccount({
        id: AccountId(self.id),
        name: yield* Effect.fromResult(NotBlankTrimmedString.from(self.name)),
        asset:
          (self.currency != null ? yield* Effect.fromResult(AssetCode.from(self.currency)) : null) ??
          (yield* currencyRepository.getBaseCurrency()),
        color: ColorInt(self.color),
        icon: self.icon != null ? Result.getOrNull(IconAsset.from(self.icon)) : null,
        includeInBalance: self.includeInBalance,
        orderNum: self.orderNum,
      });
    }),
  );
}
