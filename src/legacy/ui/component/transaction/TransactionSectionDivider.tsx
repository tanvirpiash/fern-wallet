import { animateFloatAsState } from '@ivy/compose/animation';
import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { rememberInteractionSource } from '@ivy/legacy/utils/ComposeExt';
import '@ivy/legacy/utils/ComposeExt';
import { springBounce } from '@ivy/legacy/utils/IvyAnimation';
import { R } from '@ivy/R';
import { IvyDividerDot } from '@ivy/wallet/ui/theme/components/IvyDividerDot';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const SectionDivider = composable(function SectionDivider({
  expanded,
  title,
  titleColor,
  baseCurrency,
  income,
  expenses,

  showIncomeExpenseRow = true,

  setExpanded,
}: {
  expanded: boolean;
  title: string;
  titleColor: Color;
  baseCurrency: string;
  income: number;
  expenses: number;

  showIncomeExpenseRow?: boolean;

  setExpanded: (expanded: boolean) => void;
}) {
  const expandIconRotation = animateFloatAsState(expanded ? -180 : 0, {
    animationSpec: springBounce(),
  }).value;

  return (
    <>
      <Spacer modifier={Modifier.height(24)} />

      <Row
        modifier={Modifier.fillMaxWidth().clickableNoIndication(rememberInteractionSource(), () => {
          setExpanded(!expanded);
        })}
        verticalAlignment={Alignment.CenterVertically}
      >
        <Spacer modifier={Modifier.width(24)} />

        <Column>
          <Text
            modifier={Modifier.testTag('upcoming_title')}
            text={title}
            style={UI.typo.b1.style({
              fontWeight: FontWeight.ExtraBold,
              color: titleColor,
            })}
          />

          {showIncomeExpenseRow ? (
            <>
              <Spacer modifier={Modifier.height(4)} />

              <SectionDividerIncomeExpenseRow income={income} expenses={expenses} baseCurrency={baseCurrency} />
            </>
          ) : (
            <Spacer modifier={Modifier.height(8)} />
          )}
        </Column>

        <Spacer modifier={Modifier.weight(1)} />

        <IvyIcon modifier={Modifier.rotate(expandIconRotation)} icon={R.drawable.ic_expandarrow} />

        <Spacer modifier={Modifier.width(32)} />
      </Row>
    </>
  );
});

const SectionDividerIncomeExpenseRow = composable(function SectionDividerIncomeExpenseRow({
  income,
  expenses,
  baseCurrency,
}: {
  income: number;
  expenses: number;
  baseCurrency: string;
}) {
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      {expenses > 0 ? (
        <>
          <Text
            modifier={Modifier.testTag('upcoming_expense')}
            text={`${format(expenses, baseCurrency)} ${baseCurrency}`}
            style={UI.typo.nC.style({
              fontWeight: FontWeight.ExtraBold,
              color: UI.colors.pureInverse,
            })}
          />
          <Spacer modifier={Modifier.width(4)} />
          <Text
            text={stringResource(R.string.expenses_lowercase)}
            style={UI.typo.c.style({
              fontWeight: FontWeight.Normal,
              color: UI.colors.pureInverse,
            })}
          />
        </>
      ) : null}

      {income > 0 && expenses > 0 ? (
        <>
          <Spacer modifier={Modifier.width(8)} />

          <IvyDividerDot />

          <Spacer modifier={Modifier.width(8)} />
        </>
      ) : null}

      {income > 0 ? (
        <>
          <Text
            modifier={Modifier.testTag('upcoming_income')}
            text={`${format(income, baseCurrency)} ${baseCurrency}`}
            style={UI.typo.nC.style({
              fontWeight: FontWeight.ExtraBold,
              color: UI.colors.green,
            })}
          />
          <Spacer modifier={Modifier.width(4)} />
          <Text
            text={stringResource(R.string.income_lowercase)}
            style={UI.typo.c.style({
              fontWeight: FontWeight.Normal,
              color: UI.colors.pureInverse,
            })}
          />
        </>
      ) : null}
    </Row>
  );
});

// @Preview Preview_Income_Expenses omitted

// @Preview Preview_Expenses omitted

// @Preview Preview_Income omitted
