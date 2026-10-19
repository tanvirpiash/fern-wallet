// UI: Fresh UI (Fern). Kotlin `OnboardingSetCurrency`: back (→ back handling), a currency list preselected with the
// default currency, "Set" → `SetBaseCurrency`. The layout is new.
import { useState, type ReactNode } from 'react';
import { stringResource } from '@ivy/compose/resources';
import { CurrencyList } from '@ivy/fern/components';
import { Button, Icons, Screen, useFern } from '@ivy/fern/ui';
import { R } from '@ivy/R';
import type { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { FlowTopBar, StepHeading } from '../shared/components';

export function CurrencyStep({
  preselected,
  onBack,
  onSetCurrency,
}: {
  preselected: IvyCurrency;
  onBack: () => void;
  onSetCurrency: (currency: IvyCurrency) => void;
}): ReactNode {
  const { space } = useFern();
  // Kotlin: `remember { mutableStateOf(preselectedCurrency) }`
  const [currency, setCurrency] = useState<IvyCurrency>(preselected);

  return (
    <Screen
      topBar={<FlowTopBar onBack={onBack} step={2} />}
      footer={
        <Button
          label={`${stringResource(R.string.set)} ${currency.code}`}
          iconRight={Icons.ArrowRight}
          onPress={() => onSetCurrency(currency)}
          size="l"
          fullWidth
        />
      }
    >
      <StepHeading
        title={stringResource(R.string.set_currency)}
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
