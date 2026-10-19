/**
 * Exchange-rate sheets: edit one rate (Kotlin `AmountModal` with `decimalCountMax = 12`) and add a manual rate
 * (Kotlin `AddRateModal`). Rates need far more decimals than money, so these use the Fern amount primitives directly
 * instead of `AmountSheet` (whose decimals follow the currency, max 8).
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { CurrencyPicker, useOpenSession } from '@ivy/fern/components';
import {
  AmountDisplay,
  Button,
  Card,
  formatExpression,
  fromNumber,
  FText,
  Icons,
  Keypad,
  ListRow,
  Sheet,
  useAmountInput,
  useFern,
} from '@ivy/fern/ui';
import type { RateUi } from '@ivy/exchangerates/data/RateUi';
import { localDecimalSeparator, localGroupingSeparator } from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';

/** Kotlin `decimalCountMax = 12` */
export const RATE_DECIMALS = 12;

/** A rate for display: localized, grouped, up to 4 decimals (≥ 1) or 8 decimals (< 1), trailing zeros dropped. */
export function formatRate(rate: number): string {
  const decimals = Math.abs(rate) >= 1 ? 4 : 8;
  return formatExpression(fromNumber(rate, decimals), localDecimalSeparator(), localGroupingSeparator());
}

// ---------------------------------------------------------------- edit rate

export interface RateSheetProps {
  visible: boolean;
  onDismiss: () => void;
  rate: RateUi | null;
  onConfirm: (rate: RateUi, newRate: number) => void;
}

export function RateSheet(props: RateSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <RateSheetBody key={session} {...props} />;
}

function RateSheetBody({ visible, onDismiss, rate, onConfirm }: RateSheetProps): ReactNode {
  const input = useAmountInput({ initial: rate?.rate ?? null, decimals: RATE_DECIMALS });
  const value = input.value;
  const valid = rate != null && value != null && value > 0;
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={rate != null ? `${rate.from} → ${rate.to}` : undefined}
      subtitle={rate != null ? `1 ${rate.from} =` : undefined}
      footer={
        <Button
          label={stringResource(R.string.set)}
          onPress={() => {
            if (rate != null && value != null) onConfirm(rate, value);
            onDismiss();
          }}
          disabled={!valid}
          fullWidth
        />
      }
    >
      <AmountDisplay input={input} currency={rate?.to ?? ''} />
      <Keypad onKey={input.press} />
    </Sheet>
  );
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
            label={stringResource(R.string.add)}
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
        <Card tone="alt" padding={0} style={{ overflow: 'hidden' }}>
          <ListRow icon={Icons.Banknote} title={baseCurrency} subtitle="From · base currency" />
          <ListRow
            icon={Icons.ArrowRight}
            title={to ?? stringResource(R.string.choose_currency)}
            subtitle="To"
            onPress={() => setPickerOpen(true)}
            chevron
          />
        </Card>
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
