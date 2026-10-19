// UI: Fresh UI (Fern). Functional reference: Kotlin `feature/piechart` PieChartStatisticScreen + PieChart (the
// layout is new; VM, state and events are the 1:1 port in src/piechart).
import * as Effect from 'effect/Effect';
import type { ReactElement, ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import type { Category } from '@ivy/data/model/Category';
import {
  openTransaction,
  PeriodChooser,
  periodChooserProps,
  timeServices,
  TransactionRow,
  type GroupPosition,
} from '@ivy/fern/components';
import {
  argbToHex,
  Button,
  Card,
  Donut,
  EmptyState,
  Fab,
  FText,
  Icon,
  Icons,
  ItemIcon,
  MoneyText,
  PeriodSelector,
  Screen,
  SectionHeader,
  Skeleton,
  Tappable,
  TopBar,
  useFern,
  type DonutSegment,
} from '@ivy/fern/ui';
import { Unit } from '@ivy/kotlin/Kotlin';
import { toDisplayShort } from '@ivy/legacy/data/model/TimePeriod';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import {
  EditTransactionScreen,
  TransactionsScreen,
  type PieChartStatisticScreen as PieChartStatisticScreenData,
} from '@ivy/navigation/Screens';
import type { CategoryAmount } from '@ivy/piechart/CategoryAmount';
import { PieChartStatisticEvent } from '@ivy/piechart/PieChartStatisticEvent';
import type { PieChartStatisticState } from '@ivy/piechart/PieChartStatisticState';
import { PieChartStatisticViewModel } from '@ivy/piechart/PieChartStatisticViewModel';
import { R } from '@ivy/R';
import { hexToArgb, moneyKindOf, percentOf, useAllAccounts } from './shared';

const UNSPECIFIED_KEY = '__unspecified__';

/** Donut/list key of a category amount (the Unspecified bucket has no category). */
function keyOf(ca: CategoryAmount): string {
  return ca.category?.id.value ?? UNSPECIFIED_KEY;
}

type Item =
  | { readonly kind: 'category'; readonly key: string; readonly ca: CategoryAmount }
  | { readonly kind: 'trn'; readonly key: string; readonly trn: Transaction; readonly pos: GroupPosition };

function groupPos(count: number, i: number): GroupPosition {
  if (count === 1) return 'single';
  if (i === 0) return 'first';
  return i === count - 1 ? 'last' : 'middle';
}

export const PieChartStatisticScreen = composable(function PieChartStatisticScreen({
  screen,
}: {
  screen: PieChartStatisticScreenData;
}): ReactNode {
  const viewModel = screenScopedViewModel(PieChartStatisticViewModel);
  const state = viewModel.uiState();

  LaunchedEffect([Unit], () =>
    Effect.sync(() => {
      viewModel.onEvent(PieChartStatisticEvent.OnStart({ screen }));
    }),
  );

  return <PieChartUI state={state} onEvent={(e) => viewModel.onEvent(e)} />;
});

const PieChartUI = composable(function PieChartUI({
  state,
  onEvent,
}: {
  state: PieChartStatisticState;
  onEvent: (event: PieChartStatisticEvent) => void;
}): ReactNode {
  const nav = navigation();
  const { colors, space, radius } = useFern();
  const ivyContext = ivyWalletCtx();
  const { converter, provider, formatter } = timeServices();
  const accounts = useAllAccounts();

  const isExpense = state.transactionType === TransactionType.EXPENSE;
  const typeLabel = isExpense ? stringResource(R.string.expenses) : stringResource(R.string.income);
  const loading = state.baseCurrency === '';
  const unspecifiedArgb = hexToArgb(colors.textSubtle);
  const colorOf = (ca: CategoryAmount): string =>
    ca.category != null ? argbToHex(ca.category.color.value).slice(0, 7) : colors.textSubtle;

  const visible = state.categoryAmounts.filter((ca) => ca.amount !== 0);
  const selected = state.selectedCategory;
  const selectedKey = selected != null ? selected.category.id.value : null;
  const selectedAmount = selectedKey != null ? (visible.find((ca) => keyOf(ca) === selectedKey) ?? null) : null;

  const segments: DonutSegment[] = visible.map((ca) => ({
    key: keyOf(ca),
    value: ca.amount,
    color: colorOf(ca),
    label: ca.category?.name.value ?? stringResource(R.string.unspecified),
  }));

  // Kotlin PieChartView: a tap on a zone sends its category (null for Unspecified); the VM toggles the selection.
  const onSegment = (key: string | null): void => {
    if (key == null) {
      onEvent(PieChartStatisticEvent.OnCategoryClicked({ category: null }));
      return;
    }
    const ca = visible.find((it) => keyOf(it) === key);
    onEvent(PieChartStatisticEvent.OnCategoryClicked({ category: ca?.category ?? null }));
  };

  // Kotlin CategoryAmountCard click
  const openCategory = (ca: CategoryAmount): void =>
    nav.navigateTo(
      TransactionsScreen({
        categoryId: ca.category?.id.value ?? null,
        unspecifiedCategory: ca.isCategoryUnspecified,
        accountIdFilterList: state.accountIdFilterList,
        transactions: ca.associatedTransactions,
      }),
    );

  const items: Item[] = [];
  for (const ca of visible) {
    items.push({ kind: 'category', key: `c:${keyOf(ca)}`, ca });
    if (selectedKey != null && keyOf(ca) === selectedKey) {
      const trns = ca.associatedTransactions;
      trns.forEach((trn, i) => items.push({ kind: 'trn', key: `t:${trn.id}`, trn, pos: groupPos(trns.length, i) }));
    }
  }

  const header = (
    <View style={{ gap: space.l, paddingTop: space.s }}>
      {!state.showCloseButtonOnly && !loading && (
        <PeriodSelector
          label={toDisplayShort(state.period, ivyContext.startDayOfMonth, converter, provider, formatter)}
          onPrevious={() => onEvent(PieChartStatisticEvent.OnSelectPreviousMonth)}
          onNext={() => onEvent(PieChartStatisticEvent.OnSelectNextMonth)}
          onPress={() => onEvent(PieChartStatisticEvent.OnShowMonthModal({ timePeriod: state.period }))}
        />
      )}

      <View style={{ alignItems: 'center', gap: space.xs }}>
        <FText variant="overline" color="textMuted">
          {typeLabel}
        </FText>
        {loading ? (
          <Skeleton width={180} height={40} />
        ) : (
          <MoneyText
            amount={state.totalAmount}
            currency={state.baseCurrency}
            kind={moneyKindOf(state.transactionType)}
            showSign={false}
            size="XL"
            align="center"
          />
        )}
      </View>

      <View style={{ alignItems: 'center' }}>
        <Donut segments={segments} size={256} thickness={32} selectedKey={selectedKey} onSelect={onSegment}>
          {selectedAmount != null ? (
            <View style={{ alignItems: 'center', gap: 2 }}>
              <FText variant="label" color="textMuted" numberOfLines={1} align="center">
                {selectedAmount.category?.name.value ?? stringResource(R.string.unspecified)}
              </FText>
              <MoneyText amount={selectedAmount.amount} currency={state.baseCurrency} size="M" align="center" />
              <FText variant="caption" color="textMuted">
                {percentOf(selectedAmount.amount, state.totalAmount)}
              </FText>
            </View>
          ) : (
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: isExpense ? colors.expenseSoft : colors.incomeSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon
                icon={isExpense ? Icons.Expense : Icons.Income}
                size={30}
                color={isExpense ? 'expense' : 'income'}
              />
            </View>
          )}
        </Donut>
        {segments.length > 0 && (
          <FText variant="caption" color="textSubtle" align="center" style={{ marginTop: space.s }}>
            {selectedKey != null ? 'Tap the slice again to clear' : 'Tap a slice to highlight a category'}
          </FText>
        )}
      </View>

      {selectedAmount != null && (
        <Button
          label="See all transactions"
          variant="tonal"
          size="s"
          icon={Icons.List}
          onPress={() => openCategory(selectedAmount)}
          style={{ alignSelf: 'center' }}
        />
      )}

      {visible.length > 0 && <SectionHeader title={stringResource(R.string.categories)} />}
    </View>
  );

  const renderItem = ({ item }: { item: Item }): ReactElement => {
    if (item.kind === 'trn') {
      const category: Category[] = selected != null ? [selected.category] : [];
      return (
        <TransactionRow
          transaction={item.trn}
          accounts={accounts ?? []}
          categories={category}
          baseCurrency={state.baseCurrency}
          onPress={(t) => openTransaction(nav, t)}
          groupPosition={item.pos}
          style={{ marginLeft: space.xl }}
        />
      );
    }
    const ca = item.ca;
    const isSelected = keyOf(ca) === selectedKey;
    const color = colorOf(ca);
    const share = state.totalAmount !== 0 ? Math.max(0, Math.min(1, ca.amount / state.totalAmount)) : 0;
    return (
      <Tappable
        onPress={() => openCategory(ca)}
        onLongPress={() => onEvent(PieChartStatisticEvent.OnCategoryClicked({ category: ca.category }))}
        scale={false}
        accessibilityLabel={`${ca.category?.name.value ?? stringResource(R.string.unspecified)}, ${percentOf(ca.amount, state.totalAmount)}`}
        accessibilityState={{ selected: isSelected }}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.m,
          padding: space.l,
          marginBottom: space.s,
          borderRadius: radius.l,
          backgroundColor: isSelected ? colors.surfaceAlt : colors.surface,
          borderWidth: isSelected ? 2 : 1,
          borderColor: isSelected ? color : colors.border,
        }}
      >
        <ItemIcon
          iconName={ca.category?.icon?.id ?? (ca.category == null ? null : 'category')}
          color={ca.category?.color.value ?? unspecifiedArgb}
        />
        <View style={{ flex: 1, gap: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <FText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
              {ca.category?.name.value ?? stringResource(R.string.unspecified)}
            </FText>
            <MoneyText amount={ca.amount} currency={state.baseCurrency} size="M" align="right" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <View
              style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}
            >
              <View style={{ width: `${share * 100}%`, height: 6, borderRadius: 3, backgroundColor: color }} />
            </View>
            <FText variant="amountS" color="textMuted" style={{ minWidth: 56, textAlign: 'right' }}>
              {percentOf(ca.amount, state.totalAmount)}
            </FText>
          </View>
        </View>
        <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />
      </Tappable>
    );
  };

  const empty = loading ? (
    <View style={{ gap: space.s }}>
      {[0, 1, 2].map((i) => (
        <Card key={i} padding="l">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <Skeleton width={44} height={44} radius={radius.m} />
            <View style={{ flex: 1, gap: space.s }}>
              <Skeleton width="60%" height={14} />
              <Skeleton width="100%" height={6} />
            </View>
          </View>
        </Card>
      ))}
    </View>
  ) : (
    <EmptyState
      icon={Icons.PieChart}
      title={isExpense ? 'No expenses' : 'No income'}
      message={
        state.showCloseButtonOnly
          ? 'There is nothing to break down for these transactions.'
          : 'Nothing was recorded in this period. Try another period.'
      }
    />
  );

  return (
    <Screen
      padded={false}
      topBar={<TopBar title={typeLabel} onBack={() => nav.back()} backIcon={Icons.Close} />}
      fab={
        state.showCloseButtonOnly ? undefined : (
          <Fab
            icon={Icons.Add}
            extended
            label={isExpense ? stringResource(R.string.add_expense) : stringResource(R.string.add_income)}
            onPress={() =>
              nav.navigateTo(EditTransactionScreen({ initialTransactionId: null, type: state.transactionType }))
            }
          />
        )
      }
    >
      <FlatList
        data={items}
        keyExtractor={(it) => it.key}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: 120 }}
      />

      <PeriodChooser
        {...periodChooserProps(state.choosePeriodModal)}
        onDismiss={() => onEvent(PieChartStatisticEvent.OnShowMonthModal({ timePeriod: null }))}
        onSelect={(timePeriod) => onEvent(PieChartStatisticEvent.OnSetPeriod({ timePeriod }))}
      />
    </Screen>
  );
});
