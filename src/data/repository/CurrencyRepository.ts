import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { Theme } from '@ivy/base/legacy/Theme';
import { Currency, Locale } from '@ivy/java/util';
import { UUID } from '@ivy/kotlin/UUID';
import { SettingsDao } from '../db/dao/read/SettingsDao';
import { WriteSettingsDao } from '../db/dao/write/WriteSettingsDao';
import { SettingsEntity } from '../db/entity/SettingsEntity';
import { AssetCode } from '../model/primitive/AssetCode';

/** @Singleton */
export class CurrencyRepository {
  static readonly Tag = Context.Service<CurrencyRepository>('com.ivy.data.repository.CurrencyRepository');
  static readonly layer: Layer.Layer<CurrencyRepository> = injectable(
    CurrencyRepository.Tag,
    () => [SettingsDao, WriteSettingsDao, DispatchersProvider] as const,
    (settingsDao, writeSettingsDao, dispatchersProvider) =>
      new CurrencyRepository(settingsDao, writeSettingsDao, dispatchersProvider),
  );

  constructor(
    private readonly settingsDao: SettingsDao,
    private readonly writeSettingsDao: WriteSettingsDao,
    private readonly dispatchersProvider: DispatchersProvider,
  ) {}

  static readonly FALLBACK_DEFAULT_CURRENCY = 'USD';

  private baseCurrencyMemo: AssetCode | null = null;

  getBaseCurrency(): Effect.Effect<AssetCode> {
    return Effect.gen({ self: this }, function* () {
      const baseCurrency = this.baseCurrencyMemo;
      if (baseCurrency != null) return baseCurrency;

      const currencyCode =
        (yield* this.settingsDao.findFirstOrNull())?.currency ?? this.getDefaultFIATCurrency()?.currencyCode ?? null;
      return (
        (currencyCode != null ? Result.getOrNull(AssetCode.from(currencyCode)) : null) ??
        AssetCode.unsafe(CurrencyRepository.FALLBACK_DEFAULT_CURRENCY)
      );
    });
  }

  private getDefaultFIATCurrency(): Currency | null {
    // `android.icu.util.Currency.getInstance(Locale.getDefault())`
    return Currency.getInstance(Locale.getDefault()) ?? null;
  }

  setBaseBaseCurrency(newCurrency: AssetCode): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const currentEntity =
        (yield* this.settingsDao.findFirstOrNull()) ??
        SettingsEntity.create({
          theme: Theme.AUTO,
          currency: CurrencyRepository.FALLBACK_DEFAULT_CURRENCY,
          bufferAmount: 0.0,
          name: '',
          isSynced: true,
          isDeleted: false,
          id: UUID.randomUUID(),
        });
      this.baseCurrencyMemo = newCurrency;
      yield* this.writeSettingsDao.save({
        ...currentEntity,
        currency: newCurrency.code,
      });
    });
  }
}
