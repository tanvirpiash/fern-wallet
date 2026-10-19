import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { Orange } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyIcon } from './IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CustomExchangeRateCard = composable(function CustomExchangeRateCard({
  fromCurrencyCode,
  toCurrencyCode,
  exchangeRate,
  modifier = Modifier,
  title = stringResource(R.string.exchange_rate),
  onRefresh = () => {},
  onClick,
}: {
  fromCurrencyCode: string;
  toCurrencyCode: string;
  exchangeRate: number;
  modifier?: ModifierImpl;
  title?: string;
  onRefresh?: () => void;
  onClick: () => void;
}) {
  return (
    <Row
      modifier={modifier
        .fillMaxWidth()
        .padding({ horizontal: 16 })
        .clip(UI.shapes.r4)
        .background(UI.colors.medium, UI.shapes.r4)
        .clickable(onClick)
        .padding({ vertical: 20 })}
      verticalAlignment={Alignment.CenterVertically}
      horizontalArrangement={Arrangement.SpaceBetween}
    >
      <Spacer modifier={Modifier.width(16)} />

      <IvyIcon icon={R.drawable.ic_currency} />

      <Spacer modifier={Modifier.width(8)} />
      <Column modifier={Modifier.fillMaxWidth().weight(1)}>
        <Text
          text={title}
          style={UI.typo.b2.style({
            fontWeight: FontWeight.ExtraBold,
            color: UI.colors.pureInverse,
          })}
        />

        <Spacer modifier={Modifier.height(4)} />

        <Row verticalAlignment={Alignment.CenterVertically}>
          <Text
            text={fromCurrencyCode}
            style={UI.typo.b2.style({
              fontWeight: FontWeight.ExtraBold,
              color: Orange,
            })}
          />
          <IvyIcon icon={R.drawable.ic_arrow_right} tint={Orange} />
          <Text
            text={toCurrencyCode}
            style={UI.typo.nB2.style({
              fontWeight: FontWeight.ExtraBold,
              color: Orange,
            })}
          />
        </Row>

        <Spacer modifier={Modifier.height(4)} />

        <Row verticalAlignment={Alignment.CenterVertically}>
          <Text
            text="1"
            style={UI.typo.nB2.style({
              fontWeight: FontWeight.ExtraBold,
              color: Orange,
            })}
          />
          <IvyIcon icon={R.drawable.ic_arrow_right} tint={Orange} />
          <Text
            text={format(exchangeRate, IvyCurrency.getDecimalPlaces(toCurrencyCode))}
            style={UI.typo.nB2.style({
              fontWeight: FontWeight.ExtraBold,
              color: Orange,
            })}
          />
        </Row>
      </Column>
      <IvyIcon
        icon={R.drawable.ic_refresh}
        modifier={Modifier.padding({ end: 16 }).clickable(() => {
          onRefresh();
        })}
      />
    </Row>
  );
});

// @Preview Preview_OneTime omitted
