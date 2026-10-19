import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import { BigDecimal, toBigDecimal } from '@ivy/java/math';
import type { ExchangeRate } from '@ivy/legacy/datamodel/ExchangeRate';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';

export interface ExchangeData {
  readonly baseCurrency: string;
  readonly fromCurrency: Option.Option<string>;
  readonly toCurrency: string;
}

export function ExchangeData(
  p: Omit<ExchangeData, 'toCurrency'> & { toCurrency?: string },
): ExchangeData {
  return { ...p, toCurrency: p.toCurrency ?? p.baseCurrency };
}

// @Pure
export function exchange(
  data: ExchangeData,
  amount: BigDecimal,

  // @SideEffect
  getExchangeRate: (baseCurrency: string, toCurrency: string) => Effect.Effect<ExchangeRate | null>,
): Effect.Effect<Option.Option<BigDecimal>> {
  // NOTE(port): Arrow `option { … }` (suspend) -> Effect.gen returning Option; every `.bind()` on None
  // short-circuits with `Option.none()`.
  return Effect.gen(function* () {
    // NOTE(port): Kotlin `==` on BigDecimal is `equals` (compares the scale too: 0.00 != 0).
    if (amount.equals(BigDecimal.ZERO)) {
      return Option.some(BigDecimal.ZERO);
    }

    const fromCurrencyOpt = Option.flatMap(data.fromCurrency, validateCurrency);
    if (Option.isNone(fromCurrencyOpt)) return Option.none<BigDecimal>();
    const fromCurrency = fromCurrencyOpt.value;
    const toCurrencyOpt = validateCurrency(data.toCurrency);
    if (Option.isNone(toCurrencyOpt)) return Option.none<BigDecimal>();
    const toCurrency = toCurrencyOpt.value;

    if (fromCurrency === toCurrency) {
      return Option.some(amount);
    }

    const baseCurrencyOpt = validateCurrency(data.baseCurrency);
    if (Option.isNone(baseCurrencyOpt)) return Option.none<BigDecimal>();
    const baseCurrency = baseCurrencyOpt.value;
    switch (baseCurrency) {
      case fromCurrency: {
        // exchange from base currency to other currency
        // we need the rate from baseCurrency to toCurrency
        const rateFromTo = yield* validExchangeRate(
          fromCurrency, // fromCurrency = baseCurrency
          toCurrency,
          getExchangeRate,
        );
        if (Option.isNone(rateFromTo)) return Option.none<BigDecimal>();

        // toAmount = fromAmount * rateFromTo
        return Option.some(amount.times(rateFromTo.value));
      }
      case toCurrency: {
        // exchange from other currency to base currency
        // we'll get the rate to

        const rateToFrom = yield* validExchangeRate(
          toCurrency, // toCurrency = baseCurrency
          fromCurrency,
          getExchangeRate,
        );
        if (Option.isNone(rateToFrom)) return Option.none<BigDecimal>();

        /*
        Example: fromA = 10 fromC = EUR; toC = BGN
        rateToFrom = rate (BGN EUR) ~= 0.51

        Formula: (10 EUR / 0.51 ~= 19.67)
            fromAmount / rateToFrom

        EXPECTED: 10 EUR ~= 19.67 BGN
         */
        // NOTE(port): Kotlin `BigDecimal / BigDecimal` keeps the dividend's scale (HALF_EVEN).
        return Option.some(amount.div(rateToFrom.value));
      }
      default: {
        // exchange from other currency to other currency
        // that's the only possible case left because we already checked "fromCurrency == toCurrency"

        const rateBaseFrom = yield* validExchangeRate(
          baseCurrency,
          fromCurrency,
          getExchangeRate,
        );
        if (Option.isNone(rateBaseFrom)) return Option.none<BigDecimal>();

        const rateBaseTo = yield* validExchangeRate(
          baseCurrency,
          toCurrency,
          getExchangeRate,
        );
        if (Option.isNone(rateBaseTo)) return Option.none<BigDecimal>();

        // Convert: toBaseCurrency -> toToCurrency
        const amountBaseCurrency = amount.div(rateBaseFrom.value);
        return Option.some(amountBaseCurrency.times(rateBaseTo.value));
      }
    }
  });
}

// @Pure
/** Kotlin `private fun String.validateCurrency(): Option<String>` */
function validateCurrency(self: string): Option.Option<string> {
  return isNotNullOrBlank(self) ? Option.some(self) : Option.none();
}

// @Pure
export function validExchangeRate(
  baseCurrency: string,
  toCurrency: string,
  retrieveExchangeRate: (baseCurrency: string, toCurrency: string) => Effect.Effect<ExchangeRate | null>,
): Effect.Effect<Option.Option<BigDecimal>> {
  return Effect.gen(function* () {
    const rate = Option.fromNullishOr(yield* retrieveExchangeRate(baseCurrency, toCurrency));
    if (Option.isNone(rate)) return Option.none<BigDecimal>();
    return validateRate(rate.value);
  });
}

// @Pure
/** Kotlin `fun ExchangeRate.validateRate(): Option<BigDecimal>` */
export function validateRate(self: ExchangeRate): Option.Option<BigDecimal> {
  // exchange rate which <= 0 is invalid!
  return self.rate > 0 ? Option.some(toBigDecimal(self.rate)) : Option.none();
}
