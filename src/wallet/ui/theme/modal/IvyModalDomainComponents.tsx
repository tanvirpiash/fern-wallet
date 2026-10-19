import type { ReactNode } from 'react';
import { Column, Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/legacy/utils/ComposeExt';
import { rememberInteractionSource } from '@ivy/legacy/utils/ComposeExt';
import { BalanceRow } from '@ivy/wallet/ui/theme/components/BalanceRow';
import { IvyDividerLine } from '@ivy/wallet/ui/theme/components/IvyDivider';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
// @Suppress("UnusedParameter") — `modifier` is unused, like in Kotlin
export const ModalAmountSection = composable(function ModalAmountSection({
  label,
  currency,
  amount,
  modifier: _modifier = Modifier,
  Header = null,
  amountPaddingTop = 48,
  amountPaddingBottom = 48,
  showAmountModal,
}: {
  label: string;
  currency: string;
  amount: number;
  modifier?: ModifierImpl;
  Header?: (() => ReactNode) | null;
  amountPaddingTop?: Dp;
  amountPaddingBottom?: Dp;
  showAmountModal: () => void;
}) {
  const interactionSource = rememberInteractionSource();
  return (
    <Column modifier={Modifier.fillMaxWidth()} horizontalAlignment={Alignment.CenterHorizontally}>
      <IvyDividerLine />

      {Header?.()}

      <Spacer modifier={Modifier.height(amountPaddingTop)} />

      <Text
        text={label}
        style={UI.typo.c.style({
          color: UI.colors.gray,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(4)} />

      <BalanceRow
        modifier={Modifier.clickableNoIndication(interactionSource, () => {
          showAmountModal();
        }).testTag('amount_balance')}
        currency={currency}
        balance={amount}
        spacerCurrency={8}
        balanceFontSize={40}
        currencyFontSize={30}
        currencyUpfront={false}
      />

      <Spacer modifier={Modifier.height(amountPaddingBottom)} />
    </Column>
  );
});
