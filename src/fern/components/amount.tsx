/**
 * `AmountSheet` — amount entry in a sheet: big localized amount + calculator keypad (`useAmountInput`), the currency,
 * an optional ± key (`Keypad.signKey`; account balances can be negative) and a confirm button.
 *
 *   <AmountSheet visible={open} onDismiss={() => setOpen(false)} currency="EUR" initialAmount={balance}
 *                allowNegative onConfirm={(v) => setBalance(v)} />
 *
 * Functional reference: Kotlin `AmountModal` (calculator, `showPlusMinus`, decimals by currency).
 */
import type { ReactNode } from 'react';
import { AmountDisplay, Button, canConfirmAmount, Keypad, Sheet, useAmountInput } from '@fern/fern/ui';
import { useOpenSession } from './internal';
import { t } from '@fern/core/i18n';
import { decimalPlaces } from '@fern/core/money/currency';

export interface AmountSheetProps {
  visible: boolean;
  onDismiss: () => void;
  /** currency code shown next to the amount; also sets the max decimals (the currency's: JPY 0, EUR 2, KWD 3; crypto
   * up to 8) — no decimal key for a currency without decimals */
  currency: string;
  /** prefilled when the sheet opens (null/0 → empty) */
  initialAmount?: number | null;
  /** confirmed amount (the evaluated expression); the sheet closes itself */
  onConfirm: (amount: number) => void;
  title?: string;
  subtitle?: string;
  /** show the keypad's ± key and accept negative results (Kotlin `showPlusMinus`: only the account balance); without
   * it a negative result ("5 − 8") can't be confirmed */
  allowNegative?: boolean;
  /** amount color while typing a typed transaction */
  tone?: 'text' | 'income' | 'expense' | 'transfer';
  /** confirm label (default `R.string.set`) */
  confirmLabel?: string;
  /** when false, an empty amount confirms as 0 (default true: confirm needs an amount) */
  requireValue?: boolean;
  /** confirm needs an amount > 0 (exchange rates) */
  requirePositive?: boolean;
  /** max decimals; default: the currency's (JPY 0, EUR 2, KWD 3, crypto up to 8). Exchange rates use 12 (Kotlin
   * `decimalCountMax`) */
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
  const decimals = decimalsProp ?? Math.min(decimalPlaces(currency), 8);
  const input = useAmountInput({ initial: initialAmount === 0 ? null : initialAmount, decimals });
  const value = input.value;
  const canConfirm = canConfirmAmount(value, { requireValue, requirePositive, allowNegative });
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
      footer={<Button label={confirmLabel ?? t('set')} onPress={confirm} disabled={!canConfirm} fullWidth />}
    >
      <AmountDisplay input={input} currency={currency} tone={tone} />
      <Keypad
        onKey={input.press}
        decimalKey={decimals > 0}
        signKey={allowNegative}
        signDisabled={input.expression === ''}
      />
    </Sheet>
  );
}
