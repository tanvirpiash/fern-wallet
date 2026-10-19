import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { AccountEntity } from '../../db/entity/AccountEntity';
import { Account, AccountId } from '../../model/Account';
import { AssetCode } from '../../model/primitive/AssetCode';
import { ColorInt } from '../../model/primitive/ColorInt';
import { IconAsset } from '../../model/primitive/IconAsset';
import { NotBlankTrimmedString } from '../../model/primitive/NotBlankTrimmedString';
import { CurrencyRepository } from '../CurrencyRepository';

export class AccountMapper {
  static readonly Tag = Context.Service<AccountMapper>('com.ivy.data.repository.mapper.AccountMapper');
  static readonly layer: Layer.Layer<AccountMapper> = injectable(
    AccountMapper.Tag,
    () => [CurrencyRepository] as const,
    (currencyRepository) => new AccountMapper(currencyRepository),
  );

  constructor(private readonly currencyRepository: CurrencyRepository) {}

  /** `suspend fun AccountEntity.toDomain(): Either<String, Account>` */
  toDomain(self: AccountEntity): Effect.Effect<Result.Result<Account, string>> {
    return Effect.result(
      Effect.gen({ self: this }, function* () {
        if (!!self.isDeleted) return yield* Effect.fail('Account is deleted');

        return Account({
          id: AccountId(self.id),
          name: yield* Effect.fromResult(NotBlankTrimmedString.from(self.name)),
          asset:
            (self.currency != null ? Result.getOrNull(AssetCode.from(self.currency)) : null) ??
            (yield* this.currencyRepository.getBaseCurrency()),
          color: ColorInt(self.color),
          icon: self.icon != null ? Result.getOrNull(IconAsset.from(self.icon)) : null,
          includeInBalance: self.includeInBalance,
          orderNum: self.orderNum,
        });
      }),
    );
  }

  /** `fun Account.toEntity(): AccountEntity` */
  toEntity(self: Account): AccountEntity {
    return AccountEntity.create({
      name: self.name.value,
      currency: self.asset.code,
      color: self.color.value,
      icon: self.icon?.id ?? null,
      orderNum: self.orderNum,
      includeInBalance: self.includeInBalance,
      id: self.id.value,
      isSynced: true, // TODO: Delete this
    });
  }
}
