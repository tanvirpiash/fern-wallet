import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import {
  findContrastTextColor,
  Gradient,
  Green,
  isDarkColor,
  MediumBlack,
  MediumWhite,
} from '@ivy/wallet/ui/theme/IvyColors';

// NOTE(port): `filterIsInstance(Transaction::class.java)` — `TransactionHistoryItem` is an open interface;
// a legacy `Transaction` is recognised structurally by its `accountId` field.
function isTransaction(it: TransactionHistoryItem): it is Transaction {
  return typeof it === 'object' && it !== null && 'accountId' in it;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IncomeExpensesCards = composable(function IncomeExpensesCards({
  history,
  currency,
  income,
  expenses,

  hasAddButtons,
  itemColor,

  incomeHeaderCardClicked = () => {},
  expenseHeaderCardClicked = () => {},
  onAddTransaction = () => {},
}: {
  history: readonly TransactionHistoryItem[];
  currency: string;
  income: number;
  expenses: number;

  hasAddButtons: boolean;
  itemColor: Color;

  incomeHeaderCardClicked?: () => void;
  expenseHeaderCardClicked?: () => void;
  onAddTransaction?: (type: TransactionType) => void;
}) {
  return (
    <Row modifier={Modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(16)} />

      <HeaderCard
        title={stringRes(R.string.income_uppercase)}
        currencyCode={currency}
        amount={income}
        transactionCount={history.filter(isTransaction).filter((it) => it.type === TransactionType.INCOME).length}
        addButtonText={hasAddButtons ? stringResource(R.string.add_income) : null}
        isIncome={true}
        itemColor={itemColor}
        onHeaderCardClicked={() => incomeHeaderCardClicked()}
        onAddClick={() => {
          onAddTransaction(TransactionType.INCOME);
        }}
      />

      <Spacer modifier={Modifier.width(12)} />

      <HeaderCard
        title={stringRes(R.string.expenses_uppercase)}
        currencyCode={currency}
        amount={expenses}
        transactionCount={history.filter(isTransaction).filter((it) => it.type === TransactionType.EXPENSE).length}
        addButtonText={hasAddButtons ? stringResource(R.string.add_expense) : null}
        isIncome={false}
        itemColor={itemColor}
        onHeaderCardClicked={() => expenseHeaderCardClicked()}
        onAddClick={() => {
          onAddTransaction(TransactionType.EXPENSE);
        }}
      />

      <Spacer modifier={Modifier.width(16)} />
    </Row>
  );
});

// NOTE(port): Kotlin receiver `RowScope` dropped (`Modifier.weight` resolves against the parent Row).
const HeaderCard = composable(function HeaderCard({
  title,
  currencyCode,
  amount,
  transactionCount,

  isIncome,
  addButtonText,

  itemColor,

  onHeaderCardClicked = () => {},
  onAddClick,
}: {
  title: string;
  currencyCode: string;
  amount: number;
  transactionCount: number;

  isIncome: boolean;
  addButtonText: string | null;

  itemColor: Color;

  onHeaderCardClicked?: () => void;
  onAddClick: () => void;
}) {
  const backgroundColor = isDarkColor(itemColor) ? MediumBlack.copy({ alpha: 0.9 }) : MediumWhite.copy({ alpha: 0.9 });

  const contrastColor = findContrastTextColor(backgroundColor);

  const addButtonBackground = isIncome ? Green : contrastColor;
  return (
    <Column
      modifier={Modifier.weight(1)
        .drawColoredShadow(backgroundColor, 0.1)
        .background(backgroundColor, UI.shapes.r2)
        .clickable(() => onHeaderCardClicked())}
    >
      <Spacer modifier={Modifier.height(24)} />

      <Text
        modifier={Modifier.padding({ horizontal: 24 })}
        text={title}
        style={UI.typo.c.style({
          color: contrastColor,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(12)} />

      <Text
        modifier={Modifier.padding({ horizontal: 24 })}
        text={format(amount, currencyCode)}
        style={UI.typo.nB1.style({
          color: contrastColor,
          fontWeight: FontWeight.ExtraBold,
        })}
      />
      <Text
        modifier={Modifier.padding({ horizontal: 24 })}
        text={IvyCurrency.fromCode(currencyCode)?.name ?? ''}
        style={UI.typo.b2.style({
          color: contrastColor,
          fontWeight: FontWeight.Normal,
        })}
      />

      <Spacer modifier={Modifier.height(12)} />

      <Text
        modifier={Modifier.padding({ horizontal: 24 })}
        text={String(transactionCount)}
        style={UI.typo.nB1.style({
          color: contrastColor,
          fontWeight: FontWeight.ExtraBold,
        })}
      />
      <Text
        modifier={Modifier.padding({ horizontal: 24 })}
        text={stringRes(R.string.transactions)}
        style={UI.typo.b2.style({
          color: contrastColor,
          fontWeight: FontWeight.Normal,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      {addButtonText != null ? (
        <>
          <IvyButton
            modifier={Modifier.fillMaxWidth().padding({ horizontal: 8 }).align(Alignment.CenterHorizontally)}
            text={addButtonText}
            shadowAlpha={0.1}
            backgroundGradient={Gradient.solid(addButtonBackground)}
            textStyle={UI.typo.b2
              .style({
                color: findContrastTextColor(addButtonBackground),
                fontWeight: FontWeight.Bold,
              })
              .copy({ fontSize: 12 })}
            wrapContentMode={false}
            onClick={() => {
              onAddClick();
            }}
          />

          <Spacer modifier={Modifier.height(12)} />
        </>
      ) : null}
    </Column>
  );
});
