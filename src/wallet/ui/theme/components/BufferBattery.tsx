import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Size, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { abs } from '@ivy/kotlin/math';
import { R } from '@ivy/R';
import { Green, Ivy, Orange, Red, White } from '@ivy/wallet/ui/theme/IvyColors';
import { AmountCurrencyB2Row } from '@ivy/wallet/ui/theme/wallet/AmountCurrency';
import { IvyIcon } from './IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const BufferBattery = composable(function BufferBattery({
  modifier = Modifier,
  buffer,
  balance,
  currency,
  backgroundNotFilled = UI.colors.pure,
  onClick = null,
}: {
  modifier?: ModifierImpl;
  buffer: number;
  balance: number;
  currency: string;
  backgroundNotFilled?: ComposeColor;
  onClick?: (() => void) | null;
}) {
  const bufferExceeded = balance < buffer;

  const leftToSpend = balance - buffer;
  const bufferExceededPercent = balance !== 0.0 ? (balance - leftToSpend) / balance : 1.0;

  let textColor: ComposeColor;
  if (bufferExceededPercent <= 0.25) {
    textColor = UI.colors.pureInverse;
  } else if (bufferExceededPercent <= 0.5) {
    textColor = White;
  } else if (bufferExceededPercent <= 0.75) {
    textColor = White;
  } else {
    textColor = White;
  }

  return (
    <Row
      modifier={modifier
        .fillMaxWidth()
        .clip(UI.shapes.r4)
        .background(backgroundNotFilled)
        .drawBehind((scope) => {
          scope.drawRect({
            color:
              bufferExceededPercent <= 0.25
                ? Green
                : bufferExceededPercent <= 0.5
                  ? Ivy
                  : bufferExceededPercent <= 0.75
                    ? Orange
                    : Red,
            size: new Size(scope.size.width * bufferExceededPercent, scope.size.height),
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

      <IvyIcon icon={bufferExceeded ? R.drawable.ic_buffer_exceeded : R.drawable.ic_buffer_ok} tint={textColor} />

      <Spacer modifier={Modifier.width(16)} />

      <Column>
        <Text
          text={bufferExceeded ? stringResource(R.string.buffer_exceeded_by) : stringResource(R.string.left_to_spend)}
          style={UI.typo.c.style({
            color: textColor,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        <Spacer modifier={Modifier.height(4)} />

        <AmountCurrencyB2Row amount={abs(leftToSpend)} currency={currency} textColor={textColor} />
      </Column>
    </Row>
  );
});

// @Preview Preview_buffer_0 omitted
// @Preview Preview_buffer_balance_0 omitted
// @Preview Preview_buffer_very_low omitted
// @Preview Preview_buffer_25 omitted
// @Preview Preview_buffer_50 omitted
// @Preview Preview_buffer_75 omitted
// @Preview Preview_buffer_90 omitted
// @Preview Preview_buffer_100 omitted
// @Preview Preview_buffer_125 omitted
