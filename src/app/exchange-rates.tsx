import type { ReactNode } from 'react';
import { ExchangeRatesScreen } from '@ivy/fern/screens/settings/ExchangeRatesScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function ExchangeRatesRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <ExchangeRatesScreen />
    </RestartOnFocus>
  );
}
