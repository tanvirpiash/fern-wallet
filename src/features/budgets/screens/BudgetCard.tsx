/**
 * `BudgetCard` — name, budget type, limit, spent progress, "left to spend" / "budget exceeded by" and the budget's
 * categories.
 *
 * Functional reference: Kotlin `BudgetScreen.BudgetItem` + `BudgetBattery`.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { t } from '@fern/core/i18n';
import { Card, Chip, ColorDot, FText, MoneyText, ProgressBar, useFern } from '@fern/fern/ui';
import { determineBudgetType, parseCategoryIds } from '../logic/budgetIds';
import { budgetProgress, type DisplayBudget } from '../logic/budgetTotals';
import type { BudgetCategory } from '../logic/loadBudgets';
import { formatAmount } from '@fern/core/money/format';

export interface BudgetCardProps {
  data: DisplayBudget;
  baseCurrency: string;
  /** all categories: the budget's categories show as chips (omit to hide them) */
  categories?: readonly BudgetCategory[];
  /** Kotlin: tap → edit budget */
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
  const budgetCategories = categories != null ? categories.filter((c) => categoryIds.includes(c.id)) : [];
  // Kotlin BudgetBattery: nothing when the budget is 0
  const progress = budgetProgress(budget.amount, spent, baseCurrency);
  const percentSpent = progress?.percentSpent ?? null;
  const exceeded = progress?.exceeded === true;
  const tone = percentSpent == null || percentSpent <= 0.75 ? 'primary' : 'accent';

  return (
    <Card
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel={budget.name}
      style={[{ gap: space.m }, style]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m }}>
        <View style={{ flex: 1, gap: space.xxs }}>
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
            <View style={{ flexShrink: 1, gap: space.xxs }}>
              <FText variant="caption" color={exceeded ? 'danger' : 'textMuted'}>
                {exceeded ? t('budget_exceeded_by') : t('left_to_spend')}
              </FText>
              <MoneyText
                amount={progress?.left ?? 0}
                currency={baseCurrency}
                size="M"
                color={exceeded ? 'danger' : undefined}
              />
            </View>
            <FText variant="amountS" color="textMuted" numberOfLines={1}>
              {`${formatAmount(spent, baseCurrency)} / ${formatAmount(budget.amount, baseCurrency)} ${baseCurrency}`}
            </FText>
          </View>
        </>
      )}

      {budgetCategories.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {budgetCategories.map((c) => (
            <Chip key={c.id} label={c.name} leading={<ColorDot color={c.color} />} />
          ))}
        </View>
      )}
    </Card>
  );
}
