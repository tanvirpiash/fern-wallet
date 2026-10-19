import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { UUID } from '@ivy/kotlin/UUID';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { Account, AccountId } from '@ivy/data/model/Account';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { WalletAccountLogic } from '@ivy/wallet/domain/deprecated/logic/WalletAccountLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';
import { Account as LegacyAccount, toDomainAccount } from '@ivy/legacy/datamodel/Account';

export class AccountCreator {
  static readonly Tag = Context.Service<AccountCreator>('com.ivy.legacy.domain.deprecated.logic.AccountCreator');
  static readonly layer: Layer.Layer<AccountCreator> = injectable(
    AccountCreator.Tag,
    () => [WalletAccountLogic, AccountDao, AccountRepository, CurrencyRepository] as const,
    (accountLogic, accountDao, accountRepository, currencyRepository) =>
      new AccountCreator(accountLogic, accountDao, accountRepository, currencyRepository),
  );

  constructor(
    private readonly accountLogic: WalletAccountLogic,
    private readonly accountDao: AccountDao,
    private readonly accountRepository: AccountRepository,
    private readonly currencyRepository: CurrencyRepository,
  ) {}

  createAccount(
    data: CreateAccountData,
    onRefreshUI: () => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      // ioThread {
      yield* Effect.gen({ self: this }, function* () {
        const account = Result.getOrNull(
          yield* Effect.result(
            Effect.gen({ self: this }, function* () {
              return Account({
                id: AccountId(UUID.randomUUID()),
                name: yield* Effect.fromResult(NotBlankTrimmedString.from(data.name)),
                asset: yield* Effect.fromResult(AssetCode.from(data.currency)),
                color: ColorInt(data.color.toArgb()),
                icon: data.icon != null ? Result.getOrNull(IconAsset.from(data.icon)) : null,
                includeInBalance: data.includeBalance,
                orderNum: nextOrderNum(yield* this.accountDao.findMaxOrderNum()),
              });
            }),
          ),
        );
        if (account == null) return; // return@ioThread
        yield* this.accountRepository.save(account);

        const legacyAccount = LegacyAccount({
          name: data.name,
          currency: data.currency,
          color: data.color.toArgb(),
          icon: data.icon,
          includeInBalance: data.includeBalance,
          orderNum: nextOrderNum(yield* this.accountDao.findMaxOrderNum()),
          isSynced: false,
          id: account.id.value,
        });
        yield* this.accountLogic.adjustBalance(
          legacyAccount,
          0.0,
          data.balance,
        );
      });
      // }

      yield* onRefreshUI();
    });
  }

  editAccount(
    legacyAccount: LegacyAccount,
    newBalance: number,
    onRefreshUI: () => Effect.Effect<void>,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const updatedLegacyAccount: LegacyAccount = {
        ...legacyAccount,
        isSynced: false,
      };
      // ioThread {
      yield* Effect.gen({ self: this }, function* () {
        const account = Result.getOrNull(yield* toDomainAccount(legacyAccount, this.currencyRepository));
        if (account == null) return; // return@ioThread
        yield* this.accountRepository.save(account);

        yield* this.accountLogic.adjustBalance(
          updatedLegacyAccount,
          yield* this.accountLogic.calculateAccountBalance(updatedLegacyAccount),
          newBalance,
        );
      });
      // }

      yield* onRefreshUI();
    });
  }
}
