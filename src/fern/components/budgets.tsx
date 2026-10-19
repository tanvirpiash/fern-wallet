/**
 * Budgets: `BudgetCard` — name, budget type, limit, spent progress, "left to spend" / "budget exceeded by" and the
 * budget's categories.
 *
 * Functional reference: Kotlin `BudgetScreen.BudgetItem` + `BudgetBattery`.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { determineBudgetType } from '@ivy/budgets/BudgetExt';
import type { DisplayBudget } from '@ivy/budgets/model/DisplayBudget';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import { Card, Chip, ColorDot, FText, MoneyText, ProgressBar, useFern } from '@ivy/fern/ui';
import { parseCategoryIds } from '@ivy/legacy/datamodel/Budget';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';

export interface BudgetCardProps {
  /** one item of `BudgetScreenState.budgets` */
  data: DisplayBudget;
  baseCurrency: string;
  /** all categories: the budget's categories show as chips (omit to hide them) */
  categories?: readonly Category[];
  /** Kotlin: tap → edit budget (`OnBudgetModalData`) */
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function BudgetCard({
  data,
  baseCurrency,
  categories,
  onPress,
  onLongPress,
  style,
}: BudgetCardProps): ReactNode {
  const { space } = useFern();
  const budget = data.budget;
  const spent = data.spentAmount;
  const categoryIds = parseCategoryIds(budget);
  const budgetCategories =
    categories != null ? categories.filter((c) => categoryIds.includes(c.id.value)) : ([] as Category[]);
  // Kotlin BudgetBattery: nothing when the budget is 0
  const percentSpent = budget.amount !== 0 ? spent / budget.amount : null;
  const exceeded = percentSpent != null && percentSpent > 1;
  const tone = percentSpent == null || percentSpent <= 0.75 ? 'primary' : 'accent';

  return (
    <Card
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel={budget.name}
      style={[{ gap: space.m }, style]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m }}>
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="h3" numberOfLines={1}>
            {budget.name}
          </FText>
          <FText variant="caption" color="textMuted" numberOfLines={1}>
            {determineBudgetType(categoryIds.length)}
          </FText>
        </View>
        <MoneyText amount={budget.amount} currency={baseCurrency} size="M" align="right" />
      </View>

      {percentSpent != null && (
        <>
          <ProgressBar progress={percentSpent} tone={tone} />
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.m }}>
            <View style={{ flexShrink: 1, gap: 2 }}>
              <FText variant="caption" color={exceeded ? 'danger' : 'textMuted'}>
                {exceeded ? stringResource(R.string.budget_exceeded_by) : stringResource(R.string.left_to_spend)}
              </FText>
              <MoneyText
                amount={Math.abs(budget.amount - spent)}
                currency={baseCurrency}
                size="M"
                color={exceeded ? 'danger' : undefined}
              />
            </View>
            <FText variant="amountS" color="textMuted" numberOfLines={1}>
              {`${format(spent, baseCurrency)} / ${format(budget.amount, baseCurrency)} ${baseCurrency}`}
            </FText>
          </View>
        </>
      )}

      {budgetCategories.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {budgetCategories.map((c) => (
            <Chip key={c.id.value} label={c.name.value} leading={<ColorDot color={c.color.value} />} />
          ))}
        </View>
      )}
    </Card>
  );
}
