import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import type * as Stream from 'effect/Stream';
import { ExchangeRateEntity } from '../../entity/ExchangeRateEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface ExchangeRatesDao {
  /** @Query("SELECT * FROM exchange_rates") */
  findAll(): Stream.Stream<ExchangeRateEntity[]>;

  /** @Query("SELECT * FROM exchange_rates WHERE manualOverride = 1") */
  findAllManuallyOverridden(): Effect.Effect<ExchangeRateEntity[]>;

  /** @Query("SELECT * FROM exchange_rates WHERE baseCurrency = :baseCurrency AND currency = :currency") */
  findByBaseCurrencyAndCurrency(baseCurrency: string, currency: string): Effect.Effect<ExchangeRateEntity | null>;
}

export const ExchangeRatesDao: Injectable<ExchangeRatesDao> = binding<ExchangeRatesDao>(
  'com.ivy.data.db.dao.read.ExchangeRatesDao',
  () => RoomDbModule.provideExchangeRatesDao,
);

/** Room-generated implementation. */
export class ExchangeRatesDao_Impl implements ExchangeRatesDao {
  constructor(private readonly db: RoomDatabase) {}

  findAll(): Stream.Stream<ExchangeRateEntity[]> {
    return this.db.flow(['exchange_rates'], () =>
      this.db.query('SELECT * FROM exchange_rates', {}, ExchangeRateEntity),
    );
  }

  findAllManuallyOverridden(): Effect.Effect<ExchangeRateEntity[]> {
    return this.db.query('SELECT * FROM exchange_rates WHERE manualOverride = 1', {}, ExchangeRateEntity);
  }

  findByBaseCurrencyAndCurrency(baseCurrency: string, currency: string): Effect.Effect<ExchangeRateEntity | null> {
    return this.db.queryOne(
      'SELECT * FROM exchange_rates WHERE baseCurrency = :baseCurrency AND currency = :currency',
      { baseCurrency, currency },
      ExchangeRateEntity,
    );
  }
}
