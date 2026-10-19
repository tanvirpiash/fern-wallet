/**
 * `AmountSheet` — amount entry in a sheet: big localized amount + calculator keypad (`useAmountInput`), the currency,
 * an optional ± toggle (account balances can be negative) and a confirm button.
 *
 *   <AmountSheet visible={open} onDismiss={() => setOpen(false)} currency="EUR" initialAmount={balance}
 *                allowNegative onConfirm={(v) => setBalance(v)} />
 *
 * Functional reference: Kotlin `AmountModal` (calculator, `showPlusMinus`, decimals by currency).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { AmountDisplay, Button, Keypad, Sheet, useAmountInput, useFern } from '@ivy/fern/ui';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { useOpenSession } from './internal';

export interface AmountSheetProps {
  visible: boolean;
  onDismiss: () => void;
  /** currency code shown next to the amount; also sets the max decimals (fiat 2, crypto up to 8) */
  currency: string;
  /** prefilled when the sheet opens (null/0 → empty) */
  initialAmount?: number | null;
  /** confirmed amount (the evaluated expression); the sheet closes itself */
  onConfirm: (amount: number) => void;
  title?: string;
  subtitle?: string;
  /** show a ± button (Kotlin `showPlusMinus`, account balances) */
  allowNegative?: boolean;
  /** amount color while typing a typed transaction */
  tone?: 'text' | 'income' | 'expense' | 'transfer';
  /** confirm label (default `R.string.set`) */
  confirmLabel?: string;
  /** when false, an empty amount confirms as 0 (default true: confirm needs an amount) */
  requireValue?: boolean;
  /** confirm needs an amount > 0 (exchange rates) */
  requirePositive?: boolean;
  /** max decimals; default: the currency's (fiat 2, crypto up to 8). Exchange rates use 12 (Kotlin `decimalCountMax`) */
  decimals?: number;
}

export function AmountSheet(props: AmountSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <AmountSheetBody key={session} {...props} />;
}

function AmountSheetBody({
  visible,
  onDismiss,
  currency,
  initialAmount = null,
  onConfirm,
  title,
  subtitle,
  allowNegative,
  tone = 'text',
  confirmLabel,
  requireValue = true,
  requirePositive = false,
  decimals: decimalsProp,
}: AmountSheetProps): ReactNode {
  const { space } = useFern();
  const decimals = decimalsProp ?? Math.min(IvyCurrency.getDecimalPlaces(currency), 8);
  const input = useAmountInput({ initial: initialAmount === 0 ? null : initialAmount, decimals });
  const value = input.value;
  const canConfirm = requirePositive ? value != null && value > 0 : !requireValue || value != null;
  const confirm = (): void => {
    onConfirm(value ?? 0);
    onDismiss();
  };
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={title}
      subtitle={subtitle}
      footer={
        <Button
          label={confirmLabel ?? stringResource(R.string.set)}
          onPress={confirm}
          disabled={!canConfirm}
          fullWidth
        />
      }
    >
      <AmountDisplay input={input} currency={currency} tone={tone} />
      {allowNegative && (
        <View style={{ alignItems: 'center', marginBottom: space.m }}>
          <Button
            label="+/−"
            variant="tonal"
            size="s"
            disabled={value == null}
            onPress={() => {
              if (value != null) input.set(-value);
            }}
          />
        </View>
      )}
      <Keypad onKey={input.press} />
    </Sheet>
  );
}
