import type * as Effect from 'effect/Effect';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { RoomDatabase } from '@ivy/android/room/Room';
import { ExchangeRateEntity } from '../../entity/ExchangeRateEntity';
import { RoomDbModule } from '../../../di/RoomDbModule';

/** @Dao */
export interface WriteExchangeRatesDao {
  /** @Upsert */
  save(value: ExchangeRateEntity): Effect.Effect<void>;

  /** @Upsert */
  saveMany(value: readonly ExchangeRateEntity[]): Effect.Effect<void>;

  /** @Query("DELETE FROM exchange_rates WHERE baseCurrency = :baseCurrency AND currency = :currency") */
  deleteByBaseCurrencyAndCurrency(baseCurrency: string, currency: string): Effect.Effect<void>;

  /** @Query("DELETE FROM exchange_rates") */
  deleteAll(): Effect.Effect<void>;
}

export const WriteExchangeRatesDao: Injectable<WriteExchangeRatesDao> = binding<WriteExchangeRatesDao>(
  'com.ivy.data.db.dao.write.WriteExchangeRatesDao',
  () => RoomDbModule.provideWriteExchangeRatesDao,
);

/** Room-generated implementation. */
export class WriteExchangeRatesDao_Impl implements WriteExchangeRatesDao {
  constructor(private readonly db: RoomDatabase) {}

  save(value: ExchangeRateEntity): Effect.Effect<void> {
    return this.db.upsert(ExchangeRateEntity, value);
  }

  saveMany(value: readonly ExchangeRateEntity[]): Effect.Effect<void> {
    return this.db.upsert(ExchangeRateEntity, value);
  }

  deleteByBaseCurrencyAndCurrency(baseCurrency: string, currency: string): Effect.Effect<void> {
    return this.db.execute('DELETE FROM exchange_rates WHERE baseCurrency = :baseCurrency AND currency = :currency', {
      baseCurrency,
      currency,
    });
  }

  deleteAll(): Effect.Effect<void> {
    return this.db.execute('DELETE FROM exchange_rates');
  }
}
