import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { AccountDao } from '@ivy/data/db/dao/read/AccountDao';
import { ExchangeRatesDao } from '@ivy/data/db/dao/read/ExchangeRatesDao';
import type { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/AccountExt';

/** @deprecated Use FP style, look into `domain.fp` package */
export class ExchangeRatesLogic {
  static readonly Tag = Context.Service<ExchangeRatesLogic>('com.ivy.wallet.domain.deprecated.logic.currency.ExchangeRatesLogic');
  static readonly layer: Layer.Layer<ExchangeRatesLogic> = injectable(
    ExchangeRatesLogic.Tag,
    () => [ExchangeRatesDao] as const,
    (exchangeRatesDao) => new ExchangeRatesLogic(exchangeRatesDao),
  );

  constructor(private readonly exchangeRatesDao: ExchangeRatesDao) {}

  /**
   * Kotlin overloads of `amountBaseCurrency`, dispatched at runtime:
   *  - `(plannedPayment, baseCurrency, accounts)`
   *  - `(transaction, baseCurrency, accounts)`
   *  - `private (amount, accountId, baseCurrency, accounts)`
   *  - `(amount, amountCurrency, baseCurrency)`
   */
  amountBaseCurrency(
    plannedPayment: PlannedPaymentRule,
    baseCurrency: string,
    accounts: readonly Account[], // helper
  ): Effect.Effect<number>;
  amountBaseCurrency(
    transaction: Transaction,
    baseCurrency: string,
    accounts: readonly Account[], // helper
  ): Effect.Effect<number>;
  /** NOTE(port): `private` overload in Kotlin. */
  amountBaseCurrency(
    amount: number,
    accountId: UUID,
    baseCurrency: string,
    accounts: readonly Account[], // helper
  ): Effect.Effect<number>;
  amountBaseCurrency(
    amount: number,
    amountCurrency: string,
    baseCurrency: string,
  ): Effect.Effect<number>;
  amountBaseCurrency(
    a: PlannedPaymentRule | Transaction | number,
    b: string,
    c: string | readonly Account[],
    d?: readonly Account[],
  ): Effect.Effect<number> {
    if (typeof a === 'number') {
      if (d !== undefined) {
        return this.amountBaseCurrencyByAccountId(a, b, c as string, d);
      }
      return this.amountBaseCurrencyByCurrency(a, b, c as string);
    }
    if (isPlannedPaymentRule(a)) {
      const plannedPayment = a;
      return this.amountBaseCurrencyByAccountId(
        plannedPayment.amount,
        plannedPayment.accountId,
        b,
        c as readonly Account[],
      );
    }
    const transaction = a;
    return this.amountBaseCurrencyByAccountId(
      transaction.amount.toDouble(),
      transaction.accountId,
      b,
      c as readonly Account[],
    );
  }

  toAmountBaseCurrency(
    transaction: Transaction,
    baseCurrency: string,
    accounts: readonly Account[], // helper
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const amount = transaction.toAmount ?? transaction.amount;
      const toCurrency = accounts.find((it) => it.id === transaction.toAccountId)?.currency ?? null;
      if (toCurrency == null) return amount.toDouble(); // no conversion

      return yield* this.amountBaseCurrency(
        amount.toDouble(),
        toCurrency,
        baseCurrency,
      );
    });
  }

  /** `private suspend fun amountBaseCurrency(amount: Double, accountId: UUID, baseCurrency: String, accounts: List<Account>)` */
  private amountBaseCurrencyByAccountId(
    amount: number,
    accountId: UUID,
    baseCurrency: string,
    accounts: readonly Account[], // helper
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const trnCurrency = accounts.find((it) => it.id === accountId)?.currency ?? null;
      if (trnCurrency == null) return amount; // no conversion

      return yield* this.amountBaseCurrencyByCurrency(
        amount,
        trnCurrency,
        baseCurrency,
      );
    });
  }

  /** `suspend fun amountBaseCurrency(amount: Double, amountCurrency: String, baseCurrency: String)` */
  private amountBaseCurrencyByCurrency(
    amount: number,
    amountCurrency: string,
    baseCurrency: string,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      if (amountCurrency !== baseCurrency) {
        // convert to base currency
        return amount / (yield* this.exchangeRate(baseCurrency, amountCurrency));
      } else {
        // no conversion needed, return amount
        return amount;
      }
    });
  }

  convertAmount(
    baseCurrency: string,
    amount: number,
    fromCurrency: string,
    toCurrency: string,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      if (fromCurrency === toCurrency) return amount;

      const amountBaseCurrency =
        amount / (yield* this.exchangeRate(baseCurrency, fromCurrency));
      return amountBaseCurrency * (yield* this.exchangeRate(baseCurrency, toCurrency));
    });
  }

  /**
   * base = BGN, currency = EUR => rate = 0.51
   */
  private exchangeRate(
    baseCurrency: string,
    currency: string,
  ): Effect.Effect<number> {
    return Effect.gen({ self: this }, function* () {
      const rate = (yield* this.exchangeRatesDao.findByBaseCurrencyAndCurrency(
        baseCurrency,
        currency,
      ))?.rate ?? null;
      if (rate == null) return 1.0;
      if (rate <= 0) {
        return 1.0;
      }
      return rate;
    });
  }
}

function isPlannedPaymentRule(x: PlannedPaymentRule | Transaction): x is PlannedPaymentRule {
  return 'oneTime' in x;
}

/** @deprecated Use FP style, look into `domain.fp` package */
export function sumInBaseCurrency(
  self: Iterable<Transaction>,
  exchangeRatesLogic: ExchangeRatesLogic,
  settingsDao: SettingsDao,
  accountDao: AccountDao,
): Effect.Effect<number> {
  return Effect.gen(function* () {
    const baseCurrency = (yield* settingsDao.findFirst()).currency;
    const accounts = yield* accountDao.findAll();

    let sum = 0;
    for (const it of self) {
      sum += yield* exchangeRatesLogic.amountBaseCurrency(
        it,
        baseCurrency,
        accounts.map((it) => toLegacyDomain(it)),
      );
    }
    return sum;
  });
}

/** @deprecated Use FP style, look into `domain.fp` package */
export function sumByDoublePlannedInBaseCurrency(
  self: Iterable<PlannedPaymentRule>,
  exchangeRatesLogic: ExchangeRatesLogic,
  settingsDao: SettingsDao,
  accountDao: AccountDao,
): Effect.Effect<number> {
  return Effect.gen(function* () {
    const baseCurrency = (yield* settingsDao.findFirst()).currency;
    const accounts = yield* accountDao.findAll();

    let sum = 0;
    for (const it of self) {
      sum += yield* exchangeRatesLogic.amountBaseCurrency(
        it,
        baseCurrency,
        accounts.map((it) => toLegacyDomain(it)),
      );
    }
    return sum;
  });
}
