/**
 * Categories: `CategoryRow` — a default card (balance + this month's expenses/income, the Kotlin default and
 * "spent/added" variants), a compact row (Kotlin compact mode), or a plain row for pickers when there are no stats.
 *
 * Functional reference: Kotlin `CategoriesScreen.DefaultCategoryCard` / `CompactCategoryCard`.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import { Card, FText, Icon, Icons, ItemIcon, ListRow, MoneyText, useFern, type MoneyKind } from '@ivy/fern/ui';
import { R } from '@ivy/R';

/** The monthly numbers of a `CategoryData` (pass the `CategoryData` itself). */
export interface CategoryStats {
  readonly monthlyBalance: number;
  readonly monthlyIncome: number;
  readonly monthlyExpenses: number;
}

export interface CategoryRowProps {
  category: Category;
  /** `CategoryData` (Categories screen); omit for a plain row (pickers, onboarding) */
  stats?: CategoryStats | null;
  /** currency of the stats (base currency) */
  currency?: string;
  /** `'default'`: card with balance + month expenses/income; `'compact'`: one row with the balance */
  variant?: 'default' | 'compact';
  /** picker state: tinted background + check */
  selected?: boolean;
  /** replaces the amount on the right (rows only) */
  trailing?: ReactNode;
  subtitle?: string | null;
  /** Kotlin: tap → `TransactionsScreen(categoryId)` */
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Sign/color of a category balance (`compactBalancePrefix`: + when income wins, − when expenses win). */
function balanceKind(balance: number): MoneyKind {
  return balance > 0 ? 'income' : balance < 0 ? 'expense' : 'neutral';
}

export function CategoryRow({
  category,
  stats,
  currency = '',
  variant = 'default',
  selected,
  trailing,
  subtitle,
  onPress,
  onLongPress,
  style,
}: CategoryRowProps): ReactNode {
  const { colors, radius, space } = useFern();
  const name = category.name.value;
  const icon = <ItemIcon iconName={category.icon?.id ?? 'category'} color={category.color.value} />;

  if (stats != null && variant === 'default') {
    const kind = balanceKind(stats.monthlyBalance);
    return (
      <Card onPress={onPress} onLongPress={onLongPress} accessibilityLabel={name} style={[{ gap: space.m }, style]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
          {icon}
          <FText variant="h3" numberOfLines={1} style={{ flex: 1 }}>
            {name}
          </FText>
          <MoneyText amount={Math.abs(stats.monthlyBalance)} currency={currency} kind={kind} size="L" align="right" />
        </View>
        <View style={{ flexDirection: 'row', gap: space.l }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="overline" color="textMuted" numberOfLines={1}>
              {stringResource(R.string.month_expenses)}
            </FText>
            <MoneyText amount={stats.monthlyExpenses} currency={currency} kind="expense" size="S" />
          </View>
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="overline" color="textMuted" numberOfLines={1}>
              {stringResource(R.string.month_income)}
            </FText>
            <MoneyText amount={stats.monthlyIncome} currency={currency} kind="income" size="S" />
          </View>
        </View>
      </Card>
    );
  }

  const amount =
    trailing ??
    (stats != null ? (
      <MoneyText
        amount={Math.abs(stats.monthlyBalance)}
        currency={currency}
        kind={balanceKind(stats.monthlyBalance)}
        size="M"
        align="right"
      />
    ) : null);
  return (
    <ListRow
      title={name}
      subtitle={subtitle}
      leading={icon}
      trailing={
        <>
          {amount}
          {selected && <Icon icon={Icons.Check} size={20} color="primary" />}
        </>
      }
      onPress={onPress}
      onLongPress={onLongPress}
      style={[selected ? { backgroundColor: colors.primarySoft, borderRadius: radius.l } : null, style]}
    />
  );
}
