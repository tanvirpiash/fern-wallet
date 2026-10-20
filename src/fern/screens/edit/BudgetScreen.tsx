// UI: Fresh UI (Fern). Logic 1:1 with Kotlin `BudgetScreen` (header with the current month range and budget totals,
// tap a budget → edit modal without keyboard focus, add → create modal, reorder modal); the layout is the new design.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { determineBudgetType } from '@ivy/budgets/BudgetExt';
import { BudgetModalData } from '@ivy/budgets/BudgetModal';
import { BudgetScreenEvent as E } from '@ivy/budgets/BudgetScreenEvent';
import { BudgetViewModel } from '@ivy/budgets/BudgetViewModel';
import type { BudgetScreenState } from '@ivy/budgets/BudgetScreenState';
import type { DisplayBudget } from '@ivy/budgets/model/DisplayBudget';
import { composable } from '@ivy/compose/runtime';
import { screenScopedViewModel } from '@ivy/compose/viewmodel';
import { BudgetCard, ReorderItemLabel, ReorderSheet, timeServices } from '@ivy/fern/components';
import {
  Card,
  EmptyState,
  Fab,
  FText,
  IconButton,
  Icons,
  MoneyText,
  Screen,
  SkeletonList,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { toDisplay } from '@ivy/legacy/data/model/FromToTimeRange';
import { parseCategoryIds, type Budget } from '@ivy/legacy/datamodel/Budget';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { BudgetEditSheet } from './BudgetEditSheet';
import { t } from '@ivy/core/i18n';

/** Kotlin `BudgetScreen(screen)` (no arguments). */
export const BudgetScreen = composable(function BudgetScreen(): ReactNode {
  const viewModel = screenScopedViewModel(BudgetViewModel);
  const state = viewModel.uiState();
  const onEvent = (event: E): void => viewModel.onEvent(event);

  const { space } = useFern();
  // the VM publishes the time range last, after everything else has loaded
  const loading = state.timeRange == null;

  const openModal = (budget: Budget | null): void =>
    onEvent(
      E.OnBudgetModalData({
        budgetModalData: BudgetModalData({
          budget,
          baseCurrency: state.baseCurrency,
          categories: state.categories,
          accounts: state.accounts,
          // Kotlin: editing doesn't pop the keyboard, creating does
          autoFocusKeyboard: budget == null,
        }),
      }),
    );

  const renderItem = ({ item }: { item: DisplayBudget }): ReactNode => (
    <BudgetCard
      data={item}
      baseCurrency={state.baseCurrency}
      categories={state.categories}
      onPress={() => openModal(item.budget)}
      style={{ marginBottom: space.s }}
    />
  );

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={t('budgets')}
          onBack={() => router.back()}
          actions={
            <IconButton
              icon={Icons.Reorder}
              label={t('reorder')}
              onPress={() => onEvent(E.OnReorderModalVisible({ visible: true }))}
              disabled={state.budgets.length === 0}
            />
          }
        />
      }
      fab={<Fab icon={Icons.Add} label={t('add_budget')} onPress={() => openModal(null)} extended />}
    >
      <FlatList
        data={loading ? [] : state.budgets}
        keyExtractor={(item) => item.budget.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: 120, flexGrow: 1 }}
        ListHeaderComponent={loading ? undefined : <BudgetHeader state={state} />}
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={3} variant="card" progress />
          ) : (
            <EmptyState
              icon={Icons.Budget}
              title={t('no_budgets')}
              message={t('no_budgets_text')}
              action={t('add_budget')}
              onAction={() => openModal(null)}
              style={{ flex: 1, justifyContent: 'center' }}
            />
          )
        }
      />

      <ReorderSheet
        visible={state.reorderModalVisible}
        onDismiss={() => onEvent(E.OnReorderModalVisible({ visible: false }))}
        title={t('reorder')}
        items={state.budgets}
        keyOf={(item) => item.budget.id}
        renderItem={(item) => (
          <ReorderItemLabel
            iconName={null}
            color={null}
            title={item.budget.name}
            subtitle={determineBudgetType(parseCategoryIds(item.budget).length)}
          />
        )}
        onReordered={(newOrder) => onEvent(E.OnReorder({ newOrder }))}
      />

      <BudgetEditSheet
        modal={state.budgetModalData}
        onDismiss={() => onEvent(E.OnBudgetModalData({ budgetModalData: null }))}
        onCreate={(budgetData) => onEvent(E.OnCreateBudget({ budgetData }))}
        onEdit={(budget) => onEvent(E.OnEditBudget({ budget }))}
        onDelete={(budget) => onEvent(E.OnDeleteBudget({ budget }))}
      />
    </Screen>
  );
});

// ---------------------------------------------------------------- header

/** Kotlin `Toolbar`: the month's range, category budgets vs app budget, the total remaining budget. */
function BudgetHeader({ state }: { state: BudgetScreenState }): ReactNode {
  const { space } = useFern();
  const currency = state.baseCurrency;
  const hasCategoryBudgets = state.categoryBudgetsTotal > 0;
  const hasAppBudget = state.appBudgetMax > 0;
  const range = state.timeRange != null ? toDisplay(state.timeRange, timeServices().formatter) : null;

  // Kotlin's "Budget info: …" line, kept as the tiles' accessibility text
  const categoryBudgetText = hasCategoryBudgets
    ? t('for_categories', format(state.categoryBudgetsTotal, currency), currency)
    : '';
  const appBudgetText = hasAppBudget ? t('app_budget', format(state.appBudgetMax, currency), currency) : '';
  const info =
    categoryBudgetText !== '' && appBudgetText !== ''
      ? t('budget_info_both', categoryBudgetText, appBudgetText)
      : t('budget_info', categoryBudgetText, appBudgetText);

  return (
    <View style={{ gap: space.m, marginBottom: space.xxl }}>
      {range != null && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <FText variant="label" color="textMuted">
            {range}
          </FText>
        </View>
      )}
      {(hasCategoryBudgets || hasAppBudget) && (
        <Card tone="soft" style={{ gap: space.l }} accessibilityLabel={info}>
          <View style={{ flexDirection: 'row', gap: space.l }}>
            {hasCategoryBudgets && (
              <View style={{ flex: 1, gap: space.xxs }}>
                <FText variant="overline" color="onPrimarySoft">
                  {t('categories')}
                </FText>
                <MoneyText amount={state.categoryBudgetsTotal} currency={currency} size="L" color="onPrimarySoft" />
              </View>
            )}
            {hasAppBudget && (
              <View style={{ flex: 1, gap: space.xxs }}>
                <FText variant="overline" color="onPrimarySoft">
                  {t('total_budget')}
                </FText>
                <MoneyText amount={state.appBudgetMax} currency={currency} size="L" color="onPrimarySoft" />
              </View>
            )}
          </View>
          {state.totalRemainingBudgetText != null && (
            <FText variant="label" color="onPrimarySoft">
              {state.totalRemainingBudgetText}
            </FText>
          )}
        </Card>
      )}
    </View>
  );
}
