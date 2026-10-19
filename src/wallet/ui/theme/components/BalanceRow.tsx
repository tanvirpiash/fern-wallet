import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import type { ComposeColor, Dp, TextUnit } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { format, shortenAmount, shouldShortAmount } from '@ivy/legacy/utils/AmountFormatting';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const BalanceRowMedium = composable(function BalanceRowMedium({
  currency,
  balance,
  modifier = Modifier,
  textColor = UI.colors.pureInverse,
  balanceAmountPrefix = null,
  currencyUpfront = true,
  shortenBigNumbers = false,
  hiddenMode = false,
}: {
  currency: string;
  balance: number;
  modifier?: ModifierImpl;
  textColor?: ComposeColor;
  balanceAmountPrefix?: string | null;
  currencyUpfront?: boolean;
  shortenBigNumbers?: boolean;
  hiddenMode?: boolean;
}) {
  return (
    <BalanceRow
      modifier={modifier}
      textColor={textColor}
      currency={currency}
      balance={balance}
      hiddenMode={hiddenMode}
      spacerCurrency={12}
      currencyFontSize={24}
      balanceFontSize={26}
      balanceAmountPrefix={balanceAmountPrefix}
      currencyUpfront={currencyUpfront}
      shortenBigNumbers={shortenBigNumbers}
    />
  );
});

export const BalanceRowMini = composable(function BalanceRowMini({
  currency,
  balance,
  modifier = Modifier,
  textColor = UI.colors.pureInverse,
  balanceAmountPrefix = null,
  currencyUpfront = true,
  shortenBigNumbers = false,
  hiddenMode = false,
  doubleRowDisplay = false,
}: {
  currency: string;
  balance: number;
  modifier?: ModifierImpl;
  textColor?: ComposeColor;
  balanceAmountPrefix?: string | null;
  currencyUpfront?: boolean;
  shortenBigNumbers?: boolean;
  hiddenMode?: boolean;
  doubleRowDisplay?: boolean;
}) {
  return (
    <BalanceRow
      modifier={modifier}
      textColor={textColor}
      currency={currency}
      balance={balance}
      hiddenMode={hiddenMode}
      spacerCurrency={8}
      currencyFontSize={20}
      balanceFontSize={22}
      balanceAmountPrefix={balanceAmountPrefix}
      currencyUpfront={currencyUpfront}
      shortenBigNumbers={shortenBigNumbers}
      doubleRowDisplay={doubleRowDisplay}
    />
  );
});

export const BalanceRow = composable(function BalanceRow({
  currency,
  balance,
  modifier = Modifier,
  textColor = UI.colors.pureInverse,
  hiddenMode = false,
  spacerCurrency = 12,
  currencyFontSize = null,
  balanceFontSize = null,
  currencyUpfront = true,
  balanceAmountPrefix = null,
  shortenBigNumbers = false,
  doubleRowDisplay = false,
}: {
  currency: string;
  balance: number;
  modifier?: ModifierImpl;
  textColor?: ComposeColor;
  hiddenMode?: boolean;
  spacerCurrency?: Dp;
  currencyFontSize?: TextUnit | null;
  balanceFontSize?: TextUnit | null;
  currencyUpfront?: boolean;
  balanceAmountPrefix?: string | null;
  shortenBigNumbers?: boolean;
  doubleRowDisplay?: boolean;
}) {
  const shortAmount = shortenBigNumbers && shouldShortAmount(balance);
  const integerPartFormatted = shortAmount ? shortenAmount(balance) : format(balance, currency);

  let balanceCurrencyText: string | null = null;
  if (!doubleRowDisplay) {
    const balanceText = hiddenMode
      ? '****'
      : balanceAmountPrefix != null
        ? `${balanceAmountPrefix}${integerPartFormatted}`
        : integerPartFormatted;

    balanceCurrencyText = currencyUpfront ? `${currency} ${balanceText}` : `${balanceText} ${currency}`;
  }

  return (
    <Column modifier={modifier} verticalArrangement={Arrangement.Center}>
      <Row verticalAlignment={Alignment.CenterVertically} horizontalArrangement={Arrangement.SpaceBetween}>
        {doubleRowDisplay ? (
          <>
            <Currency currency={currency} textColor={textColor} currencyFontSize={currencyFontSize} />
            <Spacer modifier={Modifier.width(spacerCurrency)} />
          </>
        ) : null}

        {!doubleRowDisplay ? (
          <Text
            text={balanceCurrencyText ?? ''}
            style={
              balanceFontSize == null
                ? UI.typo.nH1.style({
                    fontWeight: FontWeight.ExtraBold,
                    color: textColor,
                  })
                : UI.typo.nH1
                    .style({
                      fontWeight: FontWeight.ExtraBold,
                      color: textColor,
                    })
                    .copy({ fontSize: balanceFontSize })
            }
          />
        ) : null}
      </Row>

      {doubleRowDisplay ? (
        <Row verticalAlignment={Alignment.CenterVertically} horizontalArrangement={Arrangement.SpaceBetween}>
          <Text
            text={
              hiddenMode
                ? '****'
                : balanceAmountPrefix != null
                  ? `${balanceAmountPrefix}${integerPartFormatted}`
                  : integerPartFormatted
            }
            style={
              balanceFontSize == null
                ? UI.typo.nH1.style({
                    fontWeight: FontWeight.ExtraBold,
                    color: textColor,
                  })
                : UI.typo.nH1
                    .style({
                      fontWeight: FontWeight.ExtraBold,
                      color: textColor,
                    })
                    .copy({ fontSize: balanceFontSize })
            }
          />
        </Row>
      ) : null}
    </Column>
  );
});

const Currency = composable(function Currency({
  currency,
  currencyFontSize,
  textColor,
}: {
  currency: string;
  currencyFontSize: TextUnit | null;
  textColor: ComposeColor;
}) {
  return (
    <Text
      text={currency}
      style={
        currencyFontSize == null
          ? UI.typo.h1.style({
              fontWeight: FontWeight.Light,
              color: textColor,
            })
          : UI.typo.h1
              .style({
                fontWeight: FontWeight.Light,
                color: textColor,
              })
              .copy({ fontSize: currencyFontSize })
      }
    />
  );
});

// @Preview Preview_Default omitted
// @Preview Preview_Medium omitted
// @Preview Preview_Mini omitted
