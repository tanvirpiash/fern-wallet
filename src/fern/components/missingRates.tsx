/**
 * `MissingRatesBanner` — the warning a screen shows when its totals left amounts out because a currency has no
 * exchange rate (user decision 2026-10-25: such amounts are never counted 1:1). Its action opens Exchange rates.
 * Renders nothing when no currency is missing.
 *
 *   <MissingRatesBanner currencies={data.missingCurrencies} />
 */
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { t } from '@fern/core/i18n';
import { Banner } from '@fern/fern/ui';
import { openExchangeRates } from './internal';

export function MissingRatesBanner({
  currencies,
  style,
}: {
  /** the currencies left out (`missingCurrencies` of the screen's data) */
  currencies: readonly string[] | null | undefined;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  if (currencies == null || currencies.length === 0) return null;
  const codes = currencies.join(', ');
  return (
    <Banner
      tone="warning"
      title={currencies.length === 1 ? t('missing_exchange_rate', codes) : t('missing_exchange_rates', codes)}
      action={t('missing_exchange_rate_action')}
      onAction={openExchangeRates}
      style={style}
    />
  );
}
