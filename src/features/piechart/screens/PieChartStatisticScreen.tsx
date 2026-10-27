// UI: Fresh UI (Fern). Functional reference: Kotlin `feature/piechart` PieChartStatisticScreen + PieChart (the
// layout is new; the state and actions come from `usePieChartScreen`).
import { router } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { t } from '@fern/core/i18n';
import { MissingRatesBanner, openTransaction, PeriodChooser, TransactionRow } from '@fern/fern/components';
import {
  argbToHex,
  Button,
  Donut,
  EmptyState,
  Fab,
  FText,
  groupPosition,
  Icon,
  Icons,
  ItemIcon,
  MoneyText,
  percentOf,
  PeriodSelector,
  ProgressBar,
  Screen,
  SectionHeader,
  Skeleton,
  SkeletonList,
  Tappable,
  TopBar,
  useFern,
  type DonutSegment,
  type GroupPosition,
  type MoneyKind,
} from '@fern/fern/ui';
import { toDisplayShort } from '@fern/core/time/period';
import { Routes, type PieChartStatisticScreen as PieChartStatisticScreenData } from '@fern/navigation/Screens';
import { usePieChartScreen } from '../hooks/usePieChartScreen';
import type { CategoryAmount } from '../logic/pieChart';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';

const UNSPECIFIED_KEY = '__unspecified__';

/** Donut/list key of a category amount (the Unspecified bucket has no category). */
function keyOf(ca: CategoryAmount): string {
  return ca.category?.id ?? UNSPECIFIED_KEY;
}

function moneyKindOf(type: TransactionType): MoneyKind {
  switch (type) {
    case TransactionType.INCOME:
      return 'income';
    case TransactionType.EXPENSE:
      return 'expense';
    case TransactionType.TRANSFER:
      return 'transfer';
  }
}

type Item =
  | { readonly kind: 'category'; readonly key: string; readonly ca: CategoryAmount }
  | { readonly kind: 'trn'; readonly key: string; readonly trn: TransactionItem; readonly pos: GroupPosition };

export function PieChartStatisticScreen({ screen }: { screen: PieChartStatisticScreenData }): ReactNode {
  const state = usePieChartScreen(screen);
  const { colors, space, radius } = useFern();

  const isExpense = state.transactionType === TransactionType.EXPENSE;
  const typeLabel = isExpense ? t('expenses') : t('income');
  const loading = state.loading;
  const colorOf = (ca: CategoryAmount): string =>
    ca.category != null ? argbToHex(ca.category.color).slice(0, 7) : colors.textSubtle;

  const visible = state.categoryAmounts.filter((ca) => ca.amount !== 0);
  const selected = state.selectedCategory;
  const selectedKey = selected != null ? selected.id : null;
  const selectedAmount = selectedKey != null ? (visible.find((ca) => keyOf(ca) === selectedKey) ?? null) : null;

  const segments: DonutSegment[] = visible.map((ca) => ({
    key: keyOf(ca),
    value: ca.amount,
    color: colorOf(ca),
    label: ca.category?.name ?? t('unspecified'),
  }));

  // Kotlin PieChartView: a tap on a zone sends its category (null for Unspecified); the VM toggles the selection.
  const onSegment = (key: string | null): void => {
    if (key == null) {
      state.clickCategory(null);
      return;
    }
    const ca = visible.find((it) => keyOf(it) === key);
    state.clickCategory(ca?.category ?? null);
  };

  // Kotlin CategoryAmountCard click
  const openCategory = (ca: CategoryAmount): void =>
    router.push(
      Routes.transactions.href({
        categoryId: ca.category?.id ?? null,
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
      trns.forEach((trn, i) =>
        items.push({ kind: 'trn', key: `t:${trn.id}`, trn, pos: groupPosition(i, trns.length) }),
      );
    }
  }

  const header = (
    <View style={{ gap: space.l, paddingTop: space.s }}>
      {!state.showCloseButtonOnly && !loading && (
        <PeriodSelector
          label={toDisplayShort(state.period, state.startDayOfMonth)}
          onPrevious={state.previousMonth}
          onNext={state.nextMonth}
          onPress={() => state.showPeriodModal(state.period)}
        />
      )}

      <MissingRatesBanner currencies={state.missingCurrencies} />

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
            <View style={{ alignItems: 'center', gap: space.xxs }}>
              <FText variant="label" color="textMuted" numberOfLines={1} align="center">
                {selectedAmount.category?.name ?? t('unspecified')}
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
                borderRadius: radius.pill,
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

      {visible.length > 0 && <SectionHeader title={t('categories')} />}
    </View>
  );

  const accountsById = new Map(state.accounts.map((a) => [a.id, a]));
  const renderItem = ({ item }: { item: Item }): ReactElement => {
    if (item.kind === 'trn') {
      const trn = item.trn;
      return (
        <TransactionRow
          transaction={trn}
          account={accountsById.get(trn.accountId) ?? null}
          toAccount={trn.toAccountId != null ? (accountsById.get(trn.toAccountId) ?? null) : null}
          // the selected category's transactions: its name in the meta line
          category={selected != null && trn.categoryId === selected.id ? selected : null}
          baseCurrency={state.baseCurrency}
          onPress={(t) => openTransaction(t)}
          groupPosition={item.pos}
          // the expanded group ends with the list gap before the next category card
          style={{
            marginLeft: space.xl,
            marginBottom: item.pos === 'last' || item.pos === 'single' ? space.s : 0,
          }}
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
        onLongPress={() => state.clickCategory(ca.category)}
        scale={false}
        accessibilityLabel={`${ca.category?.name ?? t('unspecified')}, ${percentOf(ca.amount, state.totalAmount)}`}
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
        {ca.category != null ? (
          <ItemIcon iconName={ca.category.icon ?? 'category'} color={ca.category.color} />
        ) : (
          <ItemIcon iconName={null} color={null} neutral tint="textMuted" />
        )}
        <View style={{ flex: 1, gap: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <FText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
              {ca.category?.name ?? t('unspecified')}
            </FText>
            <MoneyText amount={ca.amount} currency={state.baseCurrency} size="M" align="right" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <ProgressBar progress={share} color={color} height={6} style={{ flex: 1 }} />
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
    <SkeletonList count={3} variant="card" progress />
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
      topBar={<TopBar title={typeLabel} onBack={() => router.back()} backIcon={Icons.Close} />}
      fab={
        state.showCloseButtonOnly ? undefined : (
          <Fab
            icon={Icons.Add}
            extended
            label={isExpense ? t('add_expense') : t('add_income')}
            onPress={() =>
              router.push(Routes.editTransaction.href({ initialTransactionId: null, type: state.transactionType }))
            }
          />
        )
      }
    >
      <FlatList
        strictMode
        data={items}
        keyExtractor={(it) => it.key}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.fabClearance }}
      />

      <PeriodChooser
        visible={state.periodModal != null}
        period={state.periodModal}
        onDismiss={() => state.showPeriodModal(null)}
        onSelect={state.setPeriod}
      />
    </Screen>
  );
}
