/**
 * Exchange rates screen state: the base currency's rates split into manual overrides and automatic ones, filtered by
 * the search; actions to override, add and remove rates. Syncs the automatic rates when the screen opens.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { useEffect, useState } from 'react';
import { currencyCode, isPositiveNumber } from '@fern/core/money/currency';
import { showToast } from '@fern/core/toast';
import { SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { getBaseCurrency } from '@fern/features/settings/logic/currency';
import { deleteRate, EXCHANGE_RATES_TABLE, findAllRates, saveRate, type ExchangeRate } from '../data/exchangeRates';
import { syncExchangeRates } from '../logic/syncExchangeRates';

/** 1 `from` = `rate` `to` */
export interface RateUi {
  readonly from: string;
  readonly to: string;
  readonly rate: number;
}

export function useBaseCurrency(): string | null {
  return (
    useScreenQuery({ queryKey: ['baseCurrency'], meta: { tables: [SETTINGS_TABLE] }, queryFn: () => getBaseCurrency() })
      .data ?? null
  );
}

/** A manual rate, or the reason it's invalid. */
function manualRate(from: string, to: string, rate: number): ExchangeRate | string {
  const baseCurrency = currencyCode(from);
  const currency = currencyCode(to);
  if (baseCurrency == null || currency == null) return 'Cannot be blank';
  if (!(rate > 0)) return `${rate} is not > 0`;
  if (!isPositiveNumber(rate)) return 'Is not a finite number';
  return { baseCurrency, currency, rate, manualOverride: true };
}

const toUi = (r: ExchangeRate): RateUi => ({ from: r.baseCurrency, to: r.currency, rate: r.rate });

export function useExchangeRatesScreen() {
  const [query, setQuery] = useState('');
  const baseCurrency = useBaseCurrency();
  const rates = useScreenQuery({
    queryKey: ['exchangeRates'],
    meta: { tables: [EXCHANGE_RATES_TABLE] },
    queryFn: () => findAllRates(),
  }).data;

  useEffect(() => {
    // offline or a failing API keeps the stored rates
    if (baseCurrency != null) syncExchangeRates(baseCurrency).catch(() => undefined);
  }, [baseCurrency]);

  const search = query.trim().toLowerCase();
  const visible = (rates ?? []).filter(
    (r) => r.baseCurrency === baseCurrency && (search === '' || r.currency.toLowerCase().includes(search)),
  );

  const save = async (rate: ExchangeRate | string) => {
    if (typeof rate === 'string') showToast(rate);
    else await saveRate(rate);
  };

  return {
    baseCurrency: baseCurrency ?? '',
    manual: visible.filter((r) => r.manualOverride).map(toUi),
    automatic: visible.filter((r) => !r.manualOverride).map(toUi),
    query,
    setQuery,
    /** Drops the override, then syncs to get the real rate back. */
    removeOverride: async (rate: RateUi) => {
      const from = currencyCode(rate.from);
      const to = currencyCode(rate.to);
      if (from == null || to == null) return showToast('Cannot be blank');
      await deleteRate(from, to);
      if (baseCurrency != null) await syncExchangeRates(baseCurrency).catch(() => undefined);
    },
    updateRate: (rate: RateUi, newRate: number) => save(manualRate(rate.from, rate.to, newRate)),
    addRate: (rate: RateUi) => save(manualRate(rate.from, rate.to, rate.rate)),
  };
}
