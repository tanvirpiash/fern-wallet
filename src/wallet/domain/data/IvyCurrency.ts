import { isBlank } from '@ivy/kotlin/Kotlin';
import { kContains } from '@ivy/kotlin/equals';
// NOTE(port): `android.icu.util.Currency` -> `Currency` from `@ivy/java/util` (same `currencyCode`/`displayName`).
import { Currency } from '@ivy/java/util';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';

// @Immutable
export interface IvyCurrency {
  readonly code: string;
  readonly name: string;
  readonly isCrypto: boolean;
}

/**
 * `IvyCurrency(code, name, isCrypto)` or the secondary constructor `IvyCurrency(fiatCurrency: Currency)`.
 */
export function IvyCurrency(p: IvyCurrency): IvyCurrency;
export function IvyCurrency(fiatCurrency: Currency): IvyCurrency;
export function IvyCurrency(p: IvyCurrency | Currency): IvyCurrency {
  if (p instanceof Currency) {
    return {
      code: p.currencyCode,
      name: p.displayName,
      isCrypto: false,
    };
  }
  return p;
}

// companion object
const CRYPTO_DECIMAL = 18;
const FIAT_DECIMAL = 2;

// NOTE(port): Kotlin `setOf(...)` -> array (insertion order, all items are distinct).
const CRYPTO: readonly IvyCurrency[] = [
  IvyCurrency({
    code: 'BTC',
    name: 'Bitcoin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'ETH',
    name: 'Ethereum',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'USDT',
    name: 'Tether USD',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'BNB',
    name: 'Binance Coin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'ADA',
    name: 'Cardano',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'XRP',
    name: 'Ripple',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'DOGE',
    name: 'Dogecoin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'USDC',
    name: 'USD Coin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'DOT',
    name: 'Polkadot',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'UNI',
    name: 'Uniswap',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'BUSD',
    name: 'Binance USD',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'BCH',
    name: 'Bitcoin Cash',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'SOL',
    name: 'Solana',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'LTC',
    name: 'Litecoin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'LINK',
    name: 'ChainLink Token',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'SHIB',
    name: 'Shiba Inu coin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'LUNA',
    name: 'Terra',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'AVAX',
    name: 'Avalanche',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'MATIC',
    name: 'Polygon',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'CRO',
    name: 'Cronos',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'WBTC',
    name: 'Wrapped Bitcoin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'ALGO',
    name: 'Algorand',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'XLM',
    name: 'Stellar',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'MANA',
    name: 'Decentraland',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'AXS',
    name: 'Axie Infinity',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'DAI',
    name: 'Dai',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'ICP',
    name: 'Internet Computer',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'ATOM',
    name: 'Cosmos',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'FIL',
    name: 'Filecoin',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'ETC',
    name: 'Ethereum Classic',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'DASH',
    name: 'Dash',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'TRX',
    name: 'Tron',
    isCrypto: true,
  }),
  IvyCurrency({
    code: 'TON',
    name: 'Tonchain',
    isCrypto: true,
  }),
];

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace IvyCurrency {
  export function getAvailable(): IvyCurrency[] {
    return Array.from(Currency.getAvailableCurrencies())
      .map((it) =>
        IvyCurrency({
          code: it.currencyCode,
          name: it.displayName,
          isCrypto: false,
        }),
      )
      .concat(CRYPTO);
  }

  export function fromCode(code: string): IvyCurrency | null {
    if (isBlank(code)) return null;

    const crypto = CRYPTO.find((it) => it.code === code) ?? null;
    if (crypto != null) {
      return crypto;
    }

    try {
      const fiat = Currency.getInstance(code);
      return IvyCurrency(fiat);
    } catch (e) {
      console.error(e); // e.printStackTrace()
      return null;
    }
  }

  export function getDefault(): IvyCurrency {
    return IvyCurrency(getDefaultFIATCurrency());
  }

  export function getDecimalPlaces(assetCode: string): number {
    return kContains(CRYPTO, fromCode(assetCode)) ? CRYPTO_DECIMAL : FIAT_DECIMAL;
  }
}
