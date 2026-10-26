// UI: Fresh UI (Fern). Kotlin `OnboardingSetCurrency`: back (→ back handling), a currency list preselected with the
// default currency, "Set" → `SetBaseCurrency`. The layout is new.
import { useState, type ReactNode } from 'react';
import { CurrencyList } from '@fern/fern/components';
import { Button, Icons, Screen, useFern } from '@fern/fern/ui';
import { FlowTopBar, StepHeading } from '../components';
import { t } from '@fern/core/i18n';
import type { CurrencyInfo } from '@fern/core/money/currency';

export function CurrencyStep({
  preselected,
  onBack,
  onSetCurrency,
}: {
  preselected: CurrencyInfo;
  onBack: () => void;
  onSetCurrency: (currency: CurrencyInfo) => void;
}): ReactNode {
  const { space } = useFern();
  // Kotlin: `remember { mutableStateOf(preselectedCurrency) }`
  const [currency, setCurrency] = useState<CurrencyInfo>(preselected);

  return (
    <Screen
      topBar={<FlowTopBar onBack={onBack} step={2} />}
      footer={
        <Button
          label={`${t('set')} ${currency.code}`}
          iconRight={Icons.ArrowRight}
          onPress={() => onSetCurrency(currency)}
          size="l"
          fullWidth
        />
      }
    >
      <StepHeading
        title={t('set_currency')}
        lead="Your main currency for balances and reports. You can change it later in Settings."
        style={{ marginBottom: space.l }}
      />
      <CurrencyList
        selected={currency.code}
        onSelect={(_code, picked) => setCurrency(picked)}
        contentContainerStyle={{ paddingBottom: space.l }}
      />
    </Screen>
  );
}
