// Fresh UI (Fern). Behaviour of Kotlin `BudgetScreen` (header with the current month range and budget totals, tap a
// budget → edit modal without keyboard focus, add → create modal, reorder modal); the layout is the new design.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { t } from '@fern/core/i18n';
import { runAction } from '@fern/core/failures';
import { MissingRatesBanner, ReorderItemLabel, ReorderSheet } from '@fern/fern/components';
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
} from '@fern/fern/ui';
import { useBudgetsScreen } from '../hooks/useBudgetsScreen';
import { determineBudgetType, parseCategoryIds } from '../logic/budgetIds';
import type { DisplayBudget } from '../logic/budgetTotals';
import type { BudgetsOverview } from '../logic/loadBudgets';
import { BudgetCard } from './BudgetCard';
import { BudgetEditSheet } from './BudgetEditSheet';
import { rangeToDisplay } from '@fern/core/time/period';
import { formatAmount } from '@fern/core/money/format';

export function BudgetsScreen(): ReactNode {
  const screen = useBudgetsScreen();
  const { space } = useFern();
  const loading = screen.overview == null;

  const renderItem = ({ item }: { item: DisplayBudget }): ReactNode => (
    <BudgetCard
      data={item}
      baseCurrency={screen.baseCurrency}
      categories={screen.categories}
      onPress={() => screen.openBudgetModal(item.budget)}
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
              onPress={() => screen.setReorderModalVisible(true)}
              disabled={screen.budgets.length === 0}
            />
          }
        />
      }
      fab={<Fab icon={Icons.Add} label={t('add_budget')} onPress={() => screen.openBudgetModal(null)} extended />}
    >
      <FlatList
        strictMode
        data={screen.budgets}
        keyExtractor={(item) => item.budget.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.fabClearance, flexGrow: 1 }}
        ListHeaderComponent={
          screen.overview != null ? (
            <BudgetHeader overview={screen.overview} totalRemainingBudgetText={screen.totalRemainingBudgetText} />
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={3} variant="card" progress />
          ) : (
            <EmptyState
              icon={Icons.Budget}
              title={t('no_budgets')}
              message={t('no_budgets_text')}
              action={t('add_budget')}
              onAction={() => screen.openBudgetModal(null)}
              fill
            />
          )
        }
      />

      <ReorderSheet
        visible={screen.reorderModalVisible}
        onDismiss={() => screen.setReorderModalVisible(false)}
        title={t('reorder')}
        items={screen.budgets}
        keyOf={(item) => item.budget.id}
        renderItem={(item) => (
          <ReorderItemLabel
            iconName={null}
            color={null}
            title={item.budget.name}
            subtitle={determineBudgetType(parseCategoryIds(item.budget).length)}
          />
        )}
        onReordered={(newOrder) => runAction('reorder budgets', screen.reorder(newOrder))}
      />

      <BudgetEditSheet
        modal={screen.budgetModal}
        onDismiss={screen.closeBudgetModal}
        onCreate={(data) => runAction('create budget', screen.createBudget(data))}
        onEdit={(budget) => runAction('edit budget', screen.editBudget(budget))}
        onDelete={(budget) => runAction('delete budget', screen.deleteBudget(budget))}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------- header

/** Kotlin `Toolbar`: the month's range, category budgets vs app budget, the total remaining budget. */
function BudgetHeader({
  overview,
  totalRemainingBudgetText,
}: {
  overview: BudgetsOverview;
  totalRemainingBudgetText: string | null;
}): ReactNode {
  const { space } = useFern();
  const currency = overview.baseCurrency;
  const hasCategoryBudgets = overview.categoryBudgetsTotal > 0;
  const hasAppBudget = overview.appBudgetMax > 0;
  const range = rangeToDisplay(overview.timeRange);

  // Kotlin's "Budget info: …" line, kept as the tiles' accessibility text
  const categoryBudgetText = hasCategoryBudgets
    ? t('for_categories', formatAmount(overview.categoryBudgetsTotal, currency), currency)
    : '';
  const appBudgetText = hasAppBudget ? t('app_budget', formatAmount(overview.appBudgetMax, currency), currency) : '';
  const info =
    categoryBudgetText !== '' && appBudgetText !== ''
      ? t('budget_info_both', categoryBudgetText, appBudgetText)
      : t('budget_info', categoryBudgetText, appBudgetText);

  return (
    <View style={{ gap: space.m, marginBottom: space.xxl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <FText variant="label" color="textMuted">
          {range}
        </FText>
      </View>
      {(hasCategoryBudgets || hasAppBudget) && (
        <Card tone="soft" style={{ gap: space.l }} accessibilityLabel={info}>
          <View style={{ flexDirection: 'row', gap: space.l }}>
            {hasCategoryBudgets && (
              <View style={{ flex: 1, gap: space.xxs }}>
                <FText variant="overline" color="onPrimarySoft">
                  {t('categories')}
                </FText>
                <MoneyText amount={overview.categoryBudgetsTotal} currency={currency} size="L" color="onPrimarySoft" />
              </View>
            )}
            {hasAppBudget && (
              <View style={{ flex: 1, gap: space.xxs }}>
                <FText variant="overline" color="onPrimarySoft">
                  {t('total_budget')}
                </FText>
                <MoneyText amount={overview.appBudgetMax} currency={currency} size="L" color="onPrimarySoft" />
              </View>
            )}
          </View>
          {totalRemainingBudgetText != null && (
            <FText variant="label" color="onPrimarySoft">
              {totalRemainingBudgetText}
            </FText>
          )}
        </Card>
      )}
      <MissingRatesBanner currencies={overview.missingCurrencies} />
    </View>
  );
}
