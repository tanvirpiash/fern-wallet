/**
 * Categories: `CategoryRow` — a default card (balance + this month's expenses/income, the Kotlin default and
 * "spent/added" variants), a compact row (Kotlin compact mode), or a plain row for pickers when there are no stats.
 *
 * Functional reference: Kotlin `CategoriesScreen.DefaultCategoryCard` / `CompactCategoryCard`.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { Category } from '@fern/features/categories/data/categories';
import { Card, FText, ItemIcon, ListRow, MoneyText, moneySpoken, useFern, type MoneyKind } from '@fern/fern/ui';
import { t } from '@fern/core/i18n';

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
  const { space } = useFern();
  const name = category.name;
  const icon = <ItemIcon iconName={category.icon ?? 'category'} color={category.color} />;

  if (stats != null && variant === 'default') {
    const kind = balanceKind(stats.monthlyBalance);
    return (
      <Card onPress={onPress} onLongPress={onLongPress} style={[{ gap: space.m }, style]}>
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
              {t('month_expenses')}
            </FText>
            <MoneyText amount={stats.monthlyExpenses} currency={currency} kind="expense" size="S" />
          </View>
          <View style={{ flex: 1, gap: space.xxs }}>
            <FText variant="overline" color="textMuted" numberOfLines={1}>
              {t('month_income')}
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
      trailing={amount}
      // the month's balance is read with the row (Compose can't merge the amount view into it)
      trailingLabel={
        trailing == null && stats != null
          ? moneySpoken(Math.abs(stats.monthlyBalance), currency, { kind: balanceKind(stats.monthlyBalance) })
          : undefined
      }
      selected={selected}
      onPress={onPress}
      onLongPress={onLongPress}
      style={style}
    />
  );
}
