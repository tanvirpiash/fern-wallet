// UI: Fresh UI (Fern). Kotlin `PlannedPaymentCard` — same data (category, account, rule, title, amount) and taps
// (card → edit, category/account → their detail screens), new layout.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import { timeServices } from '@ivy/fern/components';
import { Card, Chip, ColorDot, FText, Icon, Icons, ItemIcon, MoneyText, useFern } from '@ivy/fern/ui';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { moneyKind, ruleText, typeLabel } from './shared';

export function PlannedPaymentCard({
  rule,
  categories,
  accounts,
  baseCurrency,
  onPress,
  onCategoryPress,
  onAccountPress,
}: {
  rule: PlannedPaymentRule;
  categories: readonly Category[];
  accounts: readonly Account[];
  baseCurrency: string;
  onPress: (rule: PlannedPaymentRule) => void;
  onCategoryPress: (category: Category) => void;
  onAccountPress: (account: Account) => void;
}): ReactNode {
  const { space } = useFern();
  const account = accounts.find((it) => it.id === rule.accountId) ?? null;
  const category = rule.categoryId != null ? (categories.find((it) => it.id.value === rule.categoryId) ?? null) : null;
  const currency = account?.currency ?? baseCurrency;
  const startDate = rule.startDate != null ? timeServices().converter.toLocalDateTime(rule.startDate) : null;
  const title = isNotNullOrBlank(rule.title) ? (rule.title ?? '') : (category?.name.value ?? typeLabel(rule.type));

  return (
    <Card
      // Kotlin: the card only opens when its account still exists.
      onPress={account != null ? () => onPress(rule) : undefined}
      accessibilityLabel={title}
      style={{ gap: space.m }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon
          iconName={category?.icon?.id ?? null}
          color={category?.color.value ?? null}
          size="m"
          fallback={Icons.Planned}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="bodyStrong" numberOfLines={1}>
            {title}
          </FText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon icon={rule.oneTime ? Icons.Planned : Icons.Recurring} size={12} color="accent" />
            <FText variant="overline" color="accent" numberOfLines={1} style={{ flexShrink: 1 }}>
              {ruleText(rule.oneTime, startDate, rule.intervalN, rule.intervalType)}
            </FText>
          </View>
        </View>
        <MoneyText amount={rule.amount} currency={currency} kind={moneyKind(rule.type)} size="M" align="right" />
      </View>

      {/* Kotlin hid the category/account buttons for transfers. */}
      {rule.type !== TransactionType.TRANSFER && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {category != null && (
            <Chip
              label={category.name.value}
              leading={<ColorDot color={category.color.value} size={10} />}
              onPress={() => onCategoryPress(category)}
            />
          )}
          <Chip
            label={account?.name ?? stringResource(R.string.deleted)}
            icon={Icons.Wallet}
            onPress={account != null ? () => onAccountPress(account) : undefined}
          />
        </View>
      )}
    </Card>
  );
}
