import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { ExchangeRatesDao } from '@ivy/data/db/dao/read/ExchangeRatesDao';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { injectable } from '@ivy/di/Hilt';

export interface WalletDAOs {
  readonly accountDao: AccountDao;
  readonly transactionDao: TransactionDao;
  readonly exchangeRatesDao: ExchangeRatesDao;
}

/** `data class WalletDAOs @Inject constructor(...)` */
export function WalletDAOs(p: WalletDAOs): WalletDAOs {
  return p;
}

// NOTE(port): the `@Inject constructor` of the data class -> `WalletDAOs.Tag` / `WalletDAOs.layer`.
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace WalletDAOs {
  export const Tag = Context.Service<WalletDAOs>('com.ivy.wallet.domain.pure.data.WalletDAOs');
  export const layer: Layer.Layer<WalletDAOs> = injectable(
    Tag,
    () => [AccountDao, TransactionDao, ExchangeRatesDao] as const,
    (accountDao, transactionDao, exchangeRatesDao) =>
      WalletDAOs({
        accountDao: accountDao,
        transactionDao: transactionDao,
        exchangeRatesDao: exchangeRatesDao,
      }),
  );
}
