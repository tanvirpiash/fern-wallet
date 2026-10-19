// UI: Fresh UI (Fern). Kotlin `PlannedPaymentsScreen` + `PlannedPaymentsLazyColumn` + `PlannedPaymentsBottomBar` —
// same sections, events and navigation, new layout (top bar back instead of the bottom close button, a Fab to add).
import type { ReactElement, ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { rememberLazyListState } from '@ivy/compose/foundation/lazy';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { openAccountTransactions, openCategoryTransactions } from '@ivy/fern/components';
import { EmptyState, Fab, FText, Icon, Icons, MoneyText, Screen, Tappable, TopBar, useFern } from '@ivy/fern/ui';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { EditPlannedScreen } from '@ivy/navigation/Screens';
import { onPlannedPaymentClick } from '@ivy/planned/list/PlannedPaymentsLazyColumn';
import { PlannedPaymentsScreenEvent } from '@ivy/planned/list/PlannedPaymentsScreenEvent';
import { PlannedPaymentsViewModel } from '@ivy/planned/list/PlannedPaymentsViewModel';
import { R } from '@ivy/R';
import { PlannedPaymentCard } from './PlannedPaymentCard';

type Item =
  | { readonly kind: 'section'; readonly key: string; readonly which: 'oneTime' | 'recurring' }
  | { readonly kind: 'rule'; readonly key: string; readonly rule: PlannedPaymentRule };

/** NOTE(port): Kotlin `BoxWithConstraintsScope.PlannedPaymentsScreen(screen)` — the screen has no arguments. */
export const PlannedPaymentsScreen = composable(function PlannedPaymentsScreen(): ReactNode {
  const viewModel = screenScopedViewModel(PlannedPaymentsViewModel);
  const state = viewModel.uiState(); // self-starts (LaunchedEffect inside)
  const nav = navigation();
  const listState = rememberLazyListState();
  const { space } = useFern();

  const items: Item[] = [];
  if (state.oneTimePlannedPayment.length > 0) {
    items.push({ kind: 'section', key: 'section-oneTime', which: 'oneTime' });
    if (state.isOneTimePaymentsExpanded) {
      for (const rule of state.oneTimePlannedPayment) items.push({ kind: 'rule', key: `rule-${rule.id}`, rule });
    }
  }
  if (state.recurringPlannedPayment.length > 0) {
    items.push({ kind: 'section', key: 'section-recurring', which: 'recurring' });
    if (state.isRecurringPaymentsExpanded) {
      for (const rule of state.recurringPlannedPayment) items.push({ kind: 'rule', key: `rule-${rule.id}`, rule });
    }
  }

  const renderItem = ({ item }: { item: Item }): ReactElement => {
    if (item.kind === 'section') {
      const oneTime = item.which === 'oneTime';
      return (
        <SectionToggle
          title={stringResource(oneTime ? R.string.one_time_payments : R.string.recurring_payments)}
          count={oneTime ? state.oneTimePlannedPayment.length : state.recurringPlannedPayment.length}
          currency={state.currency}
          income={oneTime ? state.oneTimeIncome : state.recurringIncome}
          expenses={Math.abs(oneTime ? state.oneTimeExpenses : state.recurringExpenses)}
          expanded={oneTime ? state.isOneTimePaymentsExpanded : state.isRecurringPaymentsExpanded}
          onExpandedChange={(isExpanded) =>
            viewModel.onEvent(
              oneTime
                ? PlannedPaymentsScreenEvent.OnOneTimePaymentsExpanded({ isExpanded })
                : PlannedPaymentsScreenEvent.OnRecurringPaymentsExpanded({ isExpanded }),
            )
          }
        />
      );
    }
    return (
      <PlannedPaymentCard
        rule={item.rule}
        categories={state.categories}
        accounts={state.accounts}
        baseCurrency={state.currency}
        onPress={(rule) => onPlannedPaymentClick(nav, listState, rule)}
        onCategoryPress={(c) => openCategoryTransactions(nav, c.id.value)}
        onAccountPress={(a) => openAccountTransactions(nav, a.id)}
      />
    );
  };

  return (
    <Screen
      padded={false}
      topBar={<TopBar title={stringResource(R.string.planned_payments_inline)} onBack={() => nav.back()} />}
      fab={
        <Fab
          icon={Icons.Add}
          label={stringResource(R.string.add_payment)}
          extended
          onPress={() =>
            nav.navigateTo(EditPlannedScreen({ type: TransactionType.EXPENSE, plannedPaymentRuleId: null }))
          }
        />
      }
    >
      <FlatList
        data={items}
        keyExtractor={(it) => it.key}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={{ height: space.s }} />}
        ListEmptyComponent={
          <EmptyState
            icon={Icons.Planned}
            title={stringResource(R.string.no_planned_payments)}
            // NOTE: Kotlin's `no_planned_payments_description` points at the old '⚡' bottom-bar button.
            message={stringResource(R.string.create_first_planned_payment_description)}
          />
        }
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.s, paddingBottom: 120 }}
      />
    </Screen>
  );
});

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
