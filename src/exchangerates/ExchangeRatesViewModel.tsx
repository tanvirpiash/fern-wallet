import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { Toaster } from '@ivy/base/Toaster';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { collectAsState, LaunchedEffect, mutableStateOf, remember } from '@ivy/compose/runtime';
import { viewModelDeps, viewModelFactory } from '@ivy/compose/viewmodel';
import { ExchangeRate } from '@ivy/data/model/ExchangeRate';
import { AssetCode } from '@ivy/data/model/primitive/AssetCode';
import { PositiveDouble } from '@ivy/data/model/primitive/PositiveDouble';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { ExchangeRatesRepository } from '@ivy/data/repository/ExchangeRatesRepository';
import { SyncExchangeRatesUseCase } from '@ivy/domain/usecase/exchange/SyncExchangeRatesUseCase';
import { toImmutableList } from '@ivy/kotlin/collections';
import { isNotBlank } from '@ivy/kotlin/Kotlin';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';
import { RateUi } from './data/RateUi';
import type { RatesEvent } from './RatesEvent';
import { RatesState } from './RatesState';

/** @Stable @HiltViewModel */
export class ExchangeRatesViewModel extends ComposeViewModel<RatesState, RatesEvent> {
  static readonly make = viewModelFactory(
    () =>
      [SyncExchangeRatesUseCase, CurrencyRepository, ExchangeRatesRepository, DispatchersProvider, Toaster] as const,
    (syncExchangeRatesUseCase, currencyRepo, exchangeRatesRepo, dispatchers, toaster) =>
      new ExchangeRatesViewModel(syncExchangeRatesUseCase, currencyRepo, exchangeRatesRepo, dispatchers, toaster),
  );
  static readonly deps = viewModelDeps(() => [
    SyncExchangeRatesUseCase,
    CurrencyRepository,
    ExchangeRatesRepository,
    DispatchersProvider,
    Toaster,
  ]);

  constructor(
    private readonly syncExchangeRatesUseCase: SyncExchangeRatesUseCase,
    private readonly currencyRepo: CurrencyRepository,
    private readonly exchangeRatesRepo: ExchangeRatesRepository,
    private readonly dispatchers: DispatchersProvider,
    private readonly toaster: Toaster,
  ) {
    super();
  }

  private readonly searchQuery = mutableStateOf('');
  private readonly baseCurrency = mutableStateOf<AssetCode | null>(null);

  private toUi(exchangeRate: ExchangeRate): RateUi {
    return RateUi({
      from: exchangeRate.baseCurrency.code,
      to: exchangeRate.currency.code,
      rate: exchangeRate.rate.value,
    });
  }

  /** @Composable */
  override uiState(): RatesState {
    LaunchedEffect([], () =>
      Effect.gen({ self: this }, function* () {
        const it = yield* this.currencyRepo.getBaseCurrency();
        this.viewModelScope.launch(this.syncExchangeRatesUseCase.sync(it));
        this.baseCurrency.value = it;
      }),
    );

    const rates = this.getRates();

    return RatesState({
      baseCurrency: this.baseCurrency.value?.code ?? '',
      manual: toImmutableList(rates.filter((it) => it.manualOverride).map((it) => this.toUi(it))),
      automatic: toImmutableList(rates.filter((it) => !it.manualOverride).map((it) => this.toUi(it))),
    });
  }

  /** @Composable */
  private getRates(): ExchangeRate[] {
    const rates = collectAsState(
      remember(() => this.exchangeRatesRepo.findAll()),
      [] as ExchangeRate[],
    );

    const searchQuery = this.searchQuery.value;
    const baseCurrency = this.baseCurrency.value;
    return rates
      .filter((it) => {
        if (isNotBlank(searchQuery)) {
          return it.currency.code.toLowerCase().includes(searchQuery.toLowerCase());
        } else {
          return true;
        }
      })
      .filter((it) => baseCurrency === it.baseCurrency);
  }

  // region Event Handling
  override onEvent(event: RatesEvent): void {
    this.viewModelScope.launch(
      Effect.gen({ self: this }, function* () {
        switch (event._tag) {
          case 'RemoveOverride':
            yield* this.handleRemoveOverride(event);
            break;
          case 'Search':
            this.handleSearch(event);
            break;
          case 'UpdateRate':
            yield* this.handleUpdateRate(event);
            break;
          case 'AddRate':
            yield* this.handleAddRate(event);
            break;
        }
      }),
    );
  }

  private handleRemoveOverride(event: RatesEvent.RemoveOverride): Effect.Effect<void> {
    // withContext(dispatchers.io)
    return Effect.gen({ self: this }, function* () {
      const result = yield* Effect.result(
        Effect.gen({ self: this }, function* () {
          yield* this.exchangeRatesRepo.deleteByBaseCurrencyAndCurrency(
            /* baseCurrency = */ yield* Effect.fromResult(AssetCode.from(event.rate.from)),
            /* currency = */ yield* Effect.fromResult(AssetCode.from(event.rate.to)),
          );
        }),
      );
      if (Result.isSuccess(result)) {
        // Sync to fetch the real rate
        const baseCurrency = this.baseCurrency.value;
        if (baseCurrency != null) yield* this.syncExchangeRatesUseCase.sync(baseCurrency);
      }
      if (Result.isFailure(result)) yield* this.toaster.show(result.failure);
    });
  }

  private handleSearch(event: RatesEvent.Search): void {
    this.searchQuery.value = event.query.trim();
  }

  private handleUpdateRate(event: RatesEvent.UpdateRate): Effect.Effect<void> {
    // withContext(dispatchers.io)
    return Effect.gen({ self: this }, function* () {
      const result = yield* Effect.result(
        Effect.gen(function* () {
          return ExchangeRate({
            baseCurrency: yield* Effect.fromResult(AssetCode.from(event.rate.from)),
            currency: yield* Effect.fromResult(AssetCode.from(event.rate.to)),
            rate: yield* Effect.fromResult(PositiveDouble.from(event.newRate)),
            manualOverride: true,
          });
        }),
      );
      if (Result.isSuccess(result)) yield* this.exchangeRatesRepo.save(result.success);
      if (Result.isFailure(result)) yield* this.toaster.show(result.failure);
    });
  }

  private handleAddRate(event: RatesEvent.AddRate): Effect.Effect<void> {
    // withContext(dispatchers.io)
    return Effect.gen({ self: this }, function* () {
      const result = yield* Effect.result(
        Effect.gen(function* () {
          return ExchangeRate({
            baseCurrency: yield* Effect.fromResult(AssetCode.from(event.rate.from)),
            currency: yield* Effect.fromResult(AssetCode.from(event.rate.to)),
            rate: yield* Effect.fromResult(PositiveDouble.from(event.rate.rate)),
            manualOverride: true,
          });
        }),
      );
      if (Result.isSuccess(result)) yield* this.exchangeRatesRepo.save(result.success);
      if (Result.isFailure(result)) yield* this.toaster.show(result.failure);
    });
  }
  // endregion
}
