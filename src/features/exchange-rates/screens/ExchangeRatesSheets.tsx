/**
 * Exchange-rate helpers and the add-rate sheet (Kotlin `AddRateModal`: base currency → a picked currency + a rate
 * keypad with 12 decimals). Editing one rate is a plain `AmountSheet` with `decimals={RATE_DECIMALS}`.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { CurrencyPicker, useOpenSession } from '@fern/fern/components';
import {
  AmountDisplay,
  Button,
  formatExpression,
  fromNumber,
  FText,
  Icons,
  Keypad,
  ListGroup,
  ListRow,
  Sheet,
  useAmountInput,
  useFern,
} from '@fern/fern/ui';
import type { RateUi } from '../hooks/useExchangeRatesScreen';
import { decimalSeparator, groupingSeparator } from '@fern/core/money/format';
import { t } from '@fern/core/i18n';

/** Kotlin `decimalCountMax = 12` */
export const RATE_DECIMALS = 12;

/**
 * A rate for display: localized, grouped, trailing zeros dropped; up to 4 decimals (≥ 1), else at least 8 decimals and
 * 4 significant digits (up to 12): 0.000000063 instead of 0.00000006.
 */
export function formatRate(rate: number): string {
  const abs = Math.abs(rate);
  const decimals = abs >= 1 ? 4 : abs === 0 ? 8 : Math.min(RATE_DECIMALS, Math.max(8, 3 - Math.floor(Math.log10(abs))));
  return formatExpression(fromNumber(rate, decimals), decimalSeparator(), groupingSeparator());
}

// ---------------------------------------------------------------- add rate

export interface AddRateSheetProps {
  visible: boolean;
  onDismiss: () => void;
  /** Kotlin: the new rate is always `baseCurrency → to` (the screen only lists rates from the base currency) */
  baseCurrency: string;
  onAdd: (rate: RateUi) => void;
}

export function AddRateSheet(props: AddRateSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <AddRateSheetBody key={session} {...props} />;
}

function AddRateSheetBody({ visible, onDismiss, baseCurrency, onAdd }: AddRateSheetProps): ReactNode {
  const { space } = useFern();
  const [to, setTo] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const input = useAmountInput({ decimals: RATE_DECIMALS });
  const value = input.value;
  const valid = to != null && value != null && value > 0;
  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title="Add rate"
        footer={
          <Button
            label={t('add')}
            icon={Icons.Add}
            onPress={() => {
              if (to != null && value != null) onAdd({ from: baseCurrency, to, rate: value });
              onDismiss();
            }}
            disabled={!valid}
            fullWidth
          />
        }
      >
        <ListGroup tone="alt">
          <ListRow icon={Icons.Banknote} title={baseCurrency} subtitle="From · base currency" />
          <ListRow
            icon={Icons.ArrowRight}
            title={to ?? t('choose_currency')}
            subtitle="To"
            onPress={() => setPickerOpen(true)}
            chevron
          />
        </ListGroup>
        <View style={{ marginTop: space.l }}>
          <FText variant="label" color="textMuted" align="center">
            {`1 ${baseCurrency} =`}
          </FText>
          <AmountDisplay input={input} currency={to ?? '???'} />
        </View>
        <Keypad onKey={input.press} />
      </Sheet>
      <CurrencyPicker
        visible={visible && pickerOpen}
        onDismiss={() => setPickerOpen(false)}
        selected={to}
        onSelect={(code) => setTo(code)}
      />
    </>
  );
}
