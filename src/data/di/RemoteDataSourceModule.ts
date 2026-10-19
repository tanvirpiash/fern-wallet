import { binds, hiltModule } from '@ivy/di/Hilt';
import { RemoteExchangeRatesDataSource } from '../remote/RemoteExchangeRatesDataSource';
import { RemoteExchangeRatesDataSourceImpl } from '../remote/impl/RemoteExchangeRatesDataSourceImpl';

/** @Module @InstallIn(SingletonComponent::class) */
export const RemoteDataSourceModule = hiltModule({
  /** @Binds */
  bindExchangeRatesDataSource: () => binds(RemoteExchangeRatesDataSource, RemoteExchangeRatesDataSourceImpl),
});
