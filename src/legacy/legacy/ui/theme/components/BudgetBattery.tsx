import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Size, type Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import { Green, Ivy, Orange, Red, White } from '@ivy/wallet/ui/theme/IvyColors';
import { AmountCurrencyB2Row } from '@ivy/wallet/ui/theme/wallet/AmountCurrency';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const BudgetBattery = composable(function BudgetBattery({
  modifier = Modifier,
  currency,
  expenses,
  budget,
  backgroundNotFilled: backgroundNotFilledParam,
  onClick = null,
}: {
  modifier?: ModifierImpl;
  currency: string;
  expenses: number;
  budget: number;
  backgroundNotFilled?: Color;
  onClick?: (() => void) | null;
}) {
  const backgroundNotFilled = backgroundNotFilledParam ?? UI.colors.pure;
  if (budget === 0.0) return null;
  const percentSpent = expenses / budget;

  const textColor = (() => {
    if (percentSpent <= 0.3) {
      return UI.colors.pureInverse;
    } else if (percentSpent <= 0.5) {
      return White;
    } else if (percentSpent <= 0.75) {
      return White;
    } else {
      return White;
    }
  })();

  const captionTextColor = (() => {
    if (percentSpent <= 0.3) {
      return UI.colors.mediumInverse;
    } else if (percentSpent <= 0.5) {
      return White;
    } else if (percentSpent <= 0.75) {
      return White;
    } else {
      return White;
    }
  })();

  return (
    <Row
      modifier={modifier
        .fillMaxWidth()
        .clip(UI.shapes.r4)
        .background(backgroundNotFilled)
        .drawBehind((scope) => {
          scope.drawRect({
            color: (() => {
              if (percentSpent <= 0.25) {
                return Green;
              } else if (percentSpent <= 0.5) {
                return Ivy;
              } else if (percentSpent <= 0.75) {
                return Orange;
              } else {
                return Red;
              }
            })(),
            size: new Size(scope.size.width * percentSpent, scope.size.height),
          });
        })
        .thenIf(onClick != null, (m) =>
          m.clickable(() => {
            onClick?.();
          }),
        )
        .padding({ vertical: 16 })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(16)} />

      <IvyIcon icon={percentSpent > 1.0 ? R.drawable.ic_buffer_exceeded : R.drawable.ic_buffer_ok} tint={textColor} />

      <Spacer modifier={Modifier.width(16)} />

      <Column>
        <Text
          text={
            percentSpent <= 1 ? stringResource(R.string.left_to_spend) : stringResource(R.string.budget_exceeded_by)
          }
          style={UI.typo.c.style({
            color: textColor,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        <Spacer modifier={Modifier.height(4)} />

        <AmountCurrencyB2Row amount={Math.abs(budget - expenses)} currency={currency} textColor={textColor} />

        <Spacer modifier={Modifier.height(2)} />

        <Text
          text={`${format(expenses, currency)}/${format(budget, currency)} ${currency}`}
          style={UI.typo.nC.style({
            fontWeight: FontWeight.ExtraBold,
            color: captionTextColor,
          })}
        />
      </Column>
    </Row>
  );
});

// @Preview Preview_budget_0 omitted

// @Preview Preview_expenses_0 omitted

// @Preview Preview_spent_very_low omitted

// @Preview Preview_buffer_25 omitted

// @Preview Preview_buffer_50 omitted

// @Preview Preview_buffer_75 omitted

// @Preview Preview_buffer_90 omitted

// @Preview Preview_buffer_100 omitted

// @Preview Preview_buffer_125 omitted

// @Preview Preview_expenses_negative omitted
