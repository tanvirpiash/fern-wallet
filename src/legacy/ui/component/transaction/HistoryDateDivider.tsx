import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import type { LocalDate } from '@ivy/java/time';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { dateNowLocal, formatLocal } from '@ivy/legacy/utils/DateExt';
import { R } from '@ivy/R';
import { Gray, Green } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const HistoryDateDivider = composable(function HistoryDateDivider({
  date,
  spacerTop,
  baseCurrency,
  income,
  expenses,
}: {
  date: LocalDate;
  spacerTop: Dp;
  baseCurrency: string;
  income: number;
  expenses: number;
}) {
  const today = dateNowLocal();

  const cashflow = income - expenses;
  return (
    <>
      <Spacer modifier={Modifier.height(spacerTop)} />

      <Row modifier={Modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
        <Spacer modifier={Modifier.width(24)} />

        <Column>
          <Text
            text={formatLocal(date, today.year() === date.year() ? 'MMMM dd.' : 'MMM dd. yyy')}
            style={UI.typo.b1.style({
              fontWeight: FontWeight.ExtraBold,
            })}
          />

          <Spacer modifier={Modifier.height(4)} />

          <Text
            text={(() => {
              if (date.equals(today)) {
                return stringResource(R.string.today);
              } else if (date.equals(today.minusDays(1))) {
                return stringResource(R.string.yesterday);
              } else if (date.equals(today.plusDays(1))) {
                return stringResource(R.string.tomorrow);
              } else {
                return formatLocal(date, 'EEEE');
              }
            })()}
            style={UI.typo.c.style({
              fontWeight: FontWeight.Bold,
            })}
          />
        </Column>

        <Spacer modifier={Modifier.weight(1)} />

        <Text
          text={`${format(cashflow, baseCurrency)} ${baseCurrency}`}
          style={UI.typo.nB2.style({
            fontWeight: FontWeight.Bold,
            color: cashflow > 0 ? Green : Gray,
          })}
        />

        <Spacer modifier={Modifier.width(32)} />
      </Row>

      <Spacer modifier={Modifier.height(4)} />
    </>
  );
});

// @Preview Preview_Today omitted

// @Preview Preview_Yesterday omitted

// @Preview Preview_OneYear_Ago omitted
