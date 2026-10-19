import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { format, shortenAmount, shouldShortAmount } from '@ivy/legacy/utils/AmountFormatting';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const AmountCurrencyB2Row = composable(function AmountCurrencyB2Row({
  amount,
  currency,
  amountFontWeight = FontWeight.ExtraBold,
  textColor = UI.colors.pureInverse,
}: {
  amount: number;
  currency: string;
  amountFontWeight?: FontWeight;
  textColor?: ComposeColor;
}) {
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Text
        text={format(amount, currency)}
        style={UI.typo.nB2.style({
          fontWeight: amountFontWeight,
          color: textColor,
        })}
      />
      <Spacer modifier={Modifier.width(4)} />
      <Text
        text={currency}
        style={UI.typo.nB2.style({
          fontWeight: FontWeight.Normal,
          color: textColor,
        })}
      />
    </Row>
  );
});

export const AmountCurrencyB1Row = composable(function AmountCurrencyB1Row({
  amount,
  currency,
  amountFontWeight = FontWeight.Bold,
  textColor = UI.colors.pureInverse,
}: {
  amount: number;
  currency: string;
  amountFontWeight?: FontWeight;
  textColor?: ComposeColor;
}) {
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <AmountCurrencyB1 amount={amount} currency={currency} amountFontWeight={amountFontWeight} textColor={textColor} />
    </Row>
  );
});

export const AmountCurrencyB1 = composable(function AmountCurrencyB1({
  amount,
  currency,
  amountFontWeight = FontWeight.Bold,
  textColor = UI.colors.pureInverse,
  shortenBigNumbers = false,
}: {
  amount: number;
  currency: string;
  amountFontWeight?: FontWeight;
  textColor?: ComposeColor;
  shortenBigNumbers?: boolean;
}) {
  const shortAmount = shortenBigNumbers && shouldShortAmount(amount);
  const text = shortAmount ? shortenAmount(amount) : format(amount, currency);
  return (
    <>
      <Text
        modifier={Modifier.testTag('amount_currency_b1')}
        text={text}
        style={UI.typo.nB1.style({
          fontWeight: amountFontWeight,
          color: textColor,
        })}
      />
      <Spacer modifier={Modifier.width(4)} />
      <Text
        text={currency}
        style={UI.typo.nB1.style({
          fontWeight: FontWeight.Normal,
          color: textColor,
        })}
      />
    </>
  );
});

export const AmountCurrencyH1 = composable(function AmountCurrencyH1({
  amount,
  currency,
  textColor = UI.colors.pureInverse,
}: {
  amount: number;
  currency: string;
  textColor?: ComposeColor;
}) {
  return (
    <>
      <Text
        text={format(amount, currency)}
        style={UI.typo.nH1.style({
          fontWeight: FontWeight.Bold,
          color: textColor,
        })}
      />
      <Spacer modifier={Modifier.width(4)} />
      <Text
        text={currency}
        style={UI.typo.nH2.style({
          fontWeight: FontWeight.Normal,
          color: textColor,
        })}
      />
    </>
  );
});

export const AmountCurrencyH2Row = composable(function AmountCurrencyH2Row({
  amount,
  currency,
  textColor = UI.colors.pureInverse,
}: {
  amount: number;
  currency: string;
  textColor?: ComposeColor;
}) {
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Text
        text={format(amount, currency)}
        style={UI.typo.nH2.style({
          fontWeight: FontWeight.Bold,
          color: textColor,
        })}
      />
      <Spacer modifier={Modifier.width(4)} />
      <Text
        text={currency}
        style={UI.typo.b1.style({
          fontWeight: FontWeight.Normal,
          color: textColor,
        })}
      />
    </Row>
  );
});

export const AmountCurrencyCaption = composable(function AmountCurrencyCaption({
  amount,
  currency,
  amountFontWeight = FontWeight.ExtraBold,
  textColor = UI.colors.pureInverse,
}: {
  amount: number;
  currency: string;
  amountFontWeight?: FontWeight;
  textColor?: ComposeColor;
}) {
  return (
    <>
      <Text
        text={format(amount, currency)}
        style={UI.typo.nC.style({
          fontWeight: amountFontWeight,
          color: textColor,
        })}
      />
      <Spacer modifier={Modifier.width(4)} />
      <Text
        text={currency}
        style={UI.typo.nC.style({
          fontWeight: FontWeight.Normal,
          color: textColor,
        })}
      />
    </>
  );
});
