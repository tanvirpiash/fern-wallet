// UI: Fresh UI (Fern). Kotlin `PlannedPaymentsScreen` + `PlannedPaymentsLazyColumn` + `PlannedPaymentsBottomBar` —
// same sections, events and navigation, new layout (top bar back instead of the bottom close button, a Fab to add).
// State: `usePlannedPaymentsScreen`.
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { t } from '@fern/core/i18n';
import { MissingRatesBanner, openAccountTransactions, openCategoryTransactions } from '@fern/fern/components';
import {
  EmptyState,
  Fab,
  FText,
  Icon,
  Icons,
  MoneyText,
  Screen,
  SkeletonList,
  Tappable,
  TopBar,
  useFern,
} from '@fern/fern/ui';
import { Routes } from '@fern/navigation/Screens';
import type { PlannedPaymentRule } from '../data/plannedPaymentRules';
import { usePlannedPaymentsScreen } from '../hooks/usePlannedPaymentsScreen';
import { PlannedPaymentCard } from './PlannedPaymentCard';

type Item =
  | { readonly kind: 'section'; readonly key: string; readonly which: 'oneTime' | 'recurring' }
  | { readonly kind: 'rule'; readonly key: string; readonly rule: PlannedPaymentRule };

export function PlannedPaymentsScreen(): ReactNode {
  const state = usePlannedPaymentsScreen();
  const { space } = useFern();

  const items: Item[] = [];
  if (state.oneTime.length > 0) {
    items.push({ kind: 'section', key: 'section-oneTime', which: 'oneTime' });
    if (state.oneTimeExpanded) {
      for (const rule of state.oneTime) items.push({ kind: 'rule', key: `rule-${rule.id}`, rule });
    }
  }
  if (state.recurring.length > 0) {
    items.push({ kind: 'section', key: 'section-recurring', which: 'recurring' });
    if (state.recurringExpanded) {
      for (const rule of state.recurring) items.push({ kind: 'rule', key: `rule-${rule.id}`, rule });
    }
  }

  const renderItem = ({ item }: { item: Item }): ReactElement => {
    if (item.kind === 'section') {
      const oneTime = item.which === 'oneTime';
      return (
        <SectionToggle
          title={t(oneTime ? 'one_time_payments' : 'recurring_payments')}
          count={oneTime ? state.oneTime.length : state.recurring.length}
          currency={state.currency}
          income={oneTime ? state.oneTimeIncome : state.recurringIncome}
          expenses={Math.abs(oneTime ? state.oneTimeExpenses : state.recurringExpenses)}
          expanded={oneTime ? state.oneTimeExpanded : state.recurringExpanded}
          onExpandedChange={oneTime ? state.setOneTimeExpanded : state.setRecurringExpanded}
        />
      );
    }
    return (
      <PlannedPaymentCard
        rule={item.rule}
        categories={state.categories}
        accounts={state.accounts}
        baseCurrency={state.currency}
        onPress={state.openRule}
        onCategoryPress={(c) => openCategoryTransactions(c.id)}
        onAccountPress={(a) => openAccountTransactions(a.id)}
      />
    );
  };

  return (
    <Screen
      padded={false}
      topBar={<TopBar title={t('planned_payments_inline')} onBack={() => router.back()} />}
      fab={
        <Fab
          icon={Icons.Add}
          label={t('add_payment')}
          extended
          onPress={() =>
            router.push(Routes.editPlanned.href({ type: TransactionType.EXPENSE, plannedPaymentRuleId: null }))
          }
        />
      }
    >
      <FlatList
        strictMode
        data={items}
        keyExtractor={(it) => it.key}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={{ height: space.s }} />}
        ListHeaderComponent={
          state.missingCurrencies.length > 0 ? (
            <MissingRatesBanner currencies={state.missingCurrencies} style={{ marginBottom: space.l }} />
          ) : undefined
        }
        ListEmptyComponent={
          state.loading ? (
            <SkeletonList count={3} variant="card" />
          ) : (
            <EmptyState
              icon={Icons.Planned}
              title={t('no_planned_payments')}
              // NOTE: Kotlin's `no_planned_payments_description` points at the old '⚡' bottom-bar button.
              message={t('create_first_planned_payment_description')}
              fill
            />
          )
        }
        contentContainerStyle={{
          paddingHorizontal: space.gutter,
          paddingTop: space.s,
          paddingBottom: space.fabClearance,
          flexGrow: 1,
        }}
      />
    </Screen>
  );
}

/** Kotlin `SectionDivider` (expand/collapse + the section's income and expenses). */
function SectionToggle({
  title,
  count,
  currency,
  income,
  expenses,
  expanded,
  onExpandedChange,
}: {
  title: string;
  count: number;
  currency: string;
  income: number;
  expenses: number;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
}): ReactNode {
  const { space, radius } = useFern();
  return (
    <Tappable
      onPress={() => onExpandedChange(!expanded)}
      scale={false}
      accessibilityLabel={`${title}, ${count}`}
      accessibilityState={{ selected: expanded }}
      style={{
        minHeight: 56,
        marginTop: space.l,
        paddingHorizontal: space.xs,
        borderRadius: radius.m,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
      }}
    >
      <View style={{ flex: 1 }}>
        <FText variant="overline" color="textMuted" numberOfLines={1}>
          {`${title} · ${count}`}
        </FText>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {income !== 0 && <MoneyText amount={income} currency={currency} kind="income" size="S" align="right" />}
        {expenses !== 0 && <MoneyText amount={expenses} currency={currency} kind="expense" size="S" align="right" />}
      </View>
      <Icon icon={expanded ? Icons.ChevronUp : Icons.ChevronDown} size={18} color="textMuted" />
    </Tappable>
  );
}
