import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import type * as Option from 'effect/Option';
import { ExchangeRatesDao } from '@ivy/data/db/dao/read/ExchangeRatesDao';
import type { ExchangeRateEntity } from '@ivy/data/db/entity/ExchangeRateEntity';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import type { BigDecimal } from '@ivy/java/math';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/ExchangeRateExt';
import { type ExchangeData, exchange } from '../../pure/exchange/Exchange';

export class ExchangeAct extends FPAction<ExchangeAct.Input, Option.Option<BigDecimal>> {
  static readonly Tag = Context.Service<ExchangeAct>('com.ivy.wallet.domain.action.exchange.ExchangeAct');
  static readonly layer: Layer.Layer<ExchangeAct> = injectable(
    ExchangeAct.Tag,
    () => [ExchangeRatesDao] as const,
    (exchangeRatesDao) => new ExchangeAct(exchangeRatesDao),
  );

  constructor(
    private readonly exchangeRatesDao: ExchangeRatesDao,
  ) {
    super();
  }

  protected override compose(input: ExchangeAct.Input): () => Effect.Effect<Option.Option<BigDecimal>> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* exchange(
          input.data,
          input.amount,
          then(
            (baseCurrency: string, currency: string) => this.exchangeRatesDao.findByBaseCurrencyAndCurrency(baseCurrency, currency),
            (it: ExchangeRateEntity | null) => (it != null ? toLegacyDomain(it) : null),
          ),
        );
      });
  }
}

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ExchangeAct {
  export interface Input {
    readonly data: ExchangeData;
    readonly amount: BigDecimal;
  }

  export function Input(p: Input): Input {
    return p;
  }
}

export function actInput(
  data: ExchangeData,
  amount: BigDecimal,
): ExchangeAct.Input {
  return ExchangeAct.Input({
    data: data,
    amount: amount,
  });
}
