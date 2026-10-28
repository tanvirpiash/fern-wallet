/**
 * Amount entry: `useAmountInput` (state), `AmountDisplay` (big localized amount + live result) and `Keypad`.
 *
 *   const amount = useAmountInput({ initial: 12.5 });
 *   <AmountDisplay input={amount} currency="EUR" />
 *   <Keypad onKey={amount.press} />
 *   … onSave(amount.value)
 */
import * as Haptics from 'expo-haptics';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { decimalSeparator, groupingSeparator } from '@fern/core/money/format';
import { Icons } from '../icons';
import { FText, Icon, Tappable } from '../primitives';
import { useFern } from '../theme/FernTheme';
import {
  evaluate,
  formatExpression,
  fromNumber,
  hasOperator,
  pressCalcKey,
  type AmountKey,
  type CalcState,
} from './calc';

/**
 * The calculator operators (+ − × ÷) in the system font, inside a Manrope text: Manrope's ÷ is broken in every weight
 * (its lower dot overlaps the bar), and the four operators stay one family on the keys and in the amount.
 */
const OPERATOR_FONT = { fontFamily: 'sans-serif', fontWeight: '700' } as const;
const OPERATOR_RE = /([+−×÷])/;

/** `text` with its operators in `OPERATOR_FONT` (the rest stays in the surrounding text's font). */
function withOperatorGlyphs(text: string): ReactNode[] {
  return text
    .split(OPERATOR_RE)
    .filter((part) => part !== '')
    .map((part, i) =>
      OPERATOR_RE.test(part) ? (
        <Text key={i} style={OPERATOR_FONT}>
          {part}
        </Text>
      ) : (
        part
      ),
    );
}

export interface AmountInput {
  /** canonical expression ('.' decimal point) */
  readonly expression: string;
  /** localized expression for display */
  readonly display: string;
  /** evaluated amount rounded to the allowed decimals (what a confirm saves), or null when empty/invalid */
  readonly value: number | null;
  /** localized result while the expression contains an operator, else null */
  readonly preview: string | null;
  readonly press: (key: AmountKey) => void;
  readonly set: (amount: number | null) => void;
}

export function useAmountInput({
  initial = null,
  decimals = 2,
}: { initial?: number | null; decimals?: number } = {}): AmountInput {
  const [state, setState] = useState<CalcState>(() => ({ expr: fromNumber(initial, decimals), result: false }));
  const expression = state.expr;
  const press = useCallback((key: AmountKey) => setState((s) => pressCalcKey(s, key, decimals)), [decimals]);
  const set = useCallback(
    (amount: number | null) => setState({ expr: fromNumber(amount, decimals), result: false }),
    [decimals],
  );
  return useMemo(() => {
    const dec = decimalSeparator();
    const group = groupingSeparator();
    const value = evaluate(expression, decimals);
    const preview =
      hasOperator(expression) && value != null ? formatExpression(fromNumber(value, decimals), dec, group) : null;
    return { expression, display: formatExpression(expression, dec, group), value, preview, press, set };
  }, [expression, decimals, press, set]);
}

export function AmountDisplay({
  input,
  currency,
  placeholder = '0',
  tone = 'text',
  style,
}: {
  input: AmountInput;
  currency: string;
  placeholder?: string;
  /** amount color: e.g. `'income'` / `'expense'` while editing a typed transaction */
  tone?: 'text' | 'income' | 'expense' | 'transfer';
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { space } = useFern();
  const empty = input.expression === '';
  return (
    <View style={[{ alignItems: 'center', gap: space.xs, paddingVertical: space.m }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s, maxWidth: '100%' }}>
        <FText
          variant="amountXL"
          color={empty ? 'textSubtle' : tone}
          numberOfLines={1}
          style={{ flexShrink: 1 }}
          accessibilityLabel={`${input.display || placeholder} ${currency}`}
        >
          {empty ? placeholder : withOperatorGlyphs(input.display)}
        </FText>
        <FText variant="h3" color="textMuted">
          {currency}
        </FText>
      </View>
      <FText variant="amountS" color="textMuted" style={{ opacity: input.preview ? 1 : 0 }}>
        = {input.preview ?? ' '}
      </FText>
    </View>
  );
}

interface KeyDef {
  readonly key: AmountKey;
  readonly label?: string;
  readonly op?: boolean;
}

const ROWS: readonly (readonly KeyDef[])[] = [
  [{ key: '7' }, { key: '8' }, { key: '9' }, { key: 'divide', label: '÷', op: true }],
  [{ key: '4' }, { key: '5' }, { key: '6' }, { key: 'times', label: '×', op: true }],
  [{ key: '1' }, { key: '2' }, { key: '3' }, { key: 'minus', label: '−', op: true }],
  [{ key: 'dot' }, { key: '0' }, { key: 'back' }, { key: 'plus', label: '+', op: true }],
];

/**
 * Calculator keypad. Backspace long-press clears. `signKey` adds a full-width ± row on top (key `'sign'`): opt in only
 * where the Kotlin app allowed negative amounts (`AmountModal(showPlusMinus = true)`: the account balance).
 * `decimalKey={false}` leaves the decimal key's slot empty (a currency without decimals: JPY, KRW…).
 */
export function Keypad({
  onKey,
  operators = true,
  decimalKey = true,
  signKey = false,
  signDisabled = false,
  style,
}: {
  onKey: (key: AmountKey) => void;
  /** show the calculator column (+ − × ÷) */
  operators?: boolean;
  /** show the decimal separator key (false: the currency has no decimals) */
  decimalKey?: boolean;
  /** show the ± (sign toggle) key */
  signKey?: boolean;
  /** e.g. while the amount is empty (Kotlin's ± did nothing then) */
  signDisabled?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const tap = (k: AmountKey): void => {
    void Haptics.selectionAsync().catch(() => undefined);
    onKey(k);
  };
  return (
    <View style={[{ gap: space.s }, style]}>
      {signKey && (
        <Tappable
          onPress={() => tap('sign')}
          disabled={signDisabled}
          accessibilityLabel="Change sign"
          style={{
            height: 48,
            borderRadius: radius.m,
            backgroundColor: colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: signDisabled ? 0.45 : 1,
          }}
        >
          <FText variant="h3" color="onPrimarySoft" tabular>
            {withOperatorGlyphs('+ / −')}
          </FText>
        </Tappable>
      )}
      {ROWS.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: space.s }}>
          {row
            .filter((k) => operators || !k.op)
            .map((k) =>
              k.key === 'dot' && !decimalKey ? (
                <View key={k.key} style={{ flex: 1, height: 56 }} />
              ) : (
                <Tappable
                  key={k.key}
                  onPress={() => tap(k.key)}
                  onLongPress={k.key === 'back' ? () => tap('clear') : undefined}
                  accessibilityLabel={
                    k.key === 'back' ? 'Delete' : k.key === 'dot' ? 'Decimal separator' : (k.label ?? k.key)
                  }
                  style={{
                    flex: 1,
                    height: 56,
                    borderRadius: radius.m,
                    backgroundColor: k.op ? colors.primarySoft : colors.surfaceAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {k.key === 'back' ? (
                    <Icon icon={Icons.Backspace} size={22} color="text" />
                  ) : (
                    <FText variant="h2" color={k.op ? 'onPrimarySoft' : 'text'} tabular>
                      {k.key === 'dot' ? decimalSeparator() : withOperatorGlyphs(k.label ?? k.key)}
                    </FText>
                  )}
                </Tappable>
              ),
            )}
        </View>
      ))}
    </View>
  );
}
