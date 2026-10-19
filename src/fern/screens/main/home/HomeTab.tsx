/**
 * Fresh UI (Fern) for Kotlin `HomeTab()`: greeting / compact balance bar, balance + period + income / expenses
 * summary, customer journey prompts and the transaction history (upcoming / overdue sections included).
 * Logic: `HomeViewModel` (ported 1:1, contract in docs/porting/UI_CONTRACTS.md C4).
 */
import * as Effect from 'effect/Effect';
import { useState, type ReactNode } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import {
  AmountSheet,
  openAccountTransactions,
  openCategoryTransactions,
  openTransaction,
  PeriodChooser,
  TransactionHistoryList,
  timeServices,
} from '@ivy/fern/components';
import { Dialog, Screen, SkeletonRow, useFern } from '@ivy/fern/ui';
import { HomeEvent } from '@ivy/home/HomeEvent';
import { HomeViewModel } from '@ivy/home/HomeViewModel';
import { rootScreen, ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { toDisplayLong, toDisplayShort } from '@ivy/legacy/data/model/TimePeriod';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { PieChartStatisticScreen } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { CustomerJourneyCards } from './CustomerJourneyCards';
import { HomeSummary, HomeTopBar } from './HomeHeader';
import { HomeMoreSheet } from './HomeMoreSheet';

/** how far the list scrolls before the bar swaps the greeting for the compact balance (Kotlin `expanded`) */
const COLLAPSE_AFTER_DP = 64;

function HistorySkeleton(): ReactNode {
  return (
    <View>
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
      <SkeletonRow />
    </View>
  );
}

export const HomeTab = composable(function HomeTab(): ReactNode {
  const viewModel = screenScopedViewModel(HomeViewModel);
  const state = viewModel.uiState();
  const onEvent = (event: HomeEvent): void => viewModel.onEvent(event);

  const ivyContext = ivyWalletCtx();
  const nav = navigation();
  const root = rootScreen();
  const { space } = useFern();
  const time = timeServices();

  const [periodSheetVisible, setPeriodSheetVisible] = useState(false);
  const [bufferSheetVisible, setBufferSheetVisible] = useState(false);
  const [skipAllDialogVisible, setSkipAllDialogVisible] = useState(false);
  // Kotlin: local state seeded from (and mirrored to) the context, so the menu survives leaving the screen
  const [moreMenuExpanded, setMoreMenuExpandedState] = useState(ivyContext.moreMenuExpanded);
  const setMoreMenuExpanded = (expanded: boolean): void => {
    setMoreMenuExpandedState(expanded);
    ivyContext.setMoreMenuExpanded(expanded);
  };

  const baseCurrency = state.baseData.baseCurrency;
  const loaded = baseCurrency !== '';
  const balance = state.balance.toDouble();
  const income = state.stats.income.toDouble();
  const expenses = Math.abs(state.stats.expense.toDouble());

  const onBalancePress = (): void => onEvent(state.hideBalance ? HomeEvent.HiddenBalanceClick : HomeEvent.BalanceClick);

  const periodShort = toDisplayShort(
    state.period,
    ivyContext.startDayOfMonth,
    time.converter,
    time.provider,
    time.formatter,
  );
  const periodLong = toDisplayLong(
    state.period,
    ivyContext.startDayOfMonth,
    time.provider,
    time.converter,
    time.formatter,
  );

  // the list starts at the top on every mount (no saved scroll position), so the bar starts expanded too
  LaunchedEffect([], () =>
    Effect.sync(() => {
      if (!state.expanded) onEvent(HomeEvent.SetExpanded({ expanded: true }));
    }),
  );

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const expanded = e.nativeEvent.contentOffset.y <= COLLAPSE_AFTER_DP;
    if (expanded !== state.expanded) onEvent(HomeEvent.SetExpanded({ expanded }));
  };

  const header = (
    <View>
      <HomeSummary
        balance={balance}
        currency={baseCurrency}
        hideBalance={state.hideBalance}
        hideIncome={state.hideIncome}
        income={income}
        expenses={expenses}
        periodLabel={periodShort}
        onBalancePress={onBalancePress}
        onIncomePress={() => {
          if (state.hideIncome) {
            onEvent(HomeEvent.HiddenIncomeClick);
          } else {
            nav.navigateTo(PieChartStatisticScreen({ type: TransactionType.INCOME }));
          }
        }}
        onExpensesPress={() => nav.navigateTo(PieChartStatisticScreen({ type: TransactionType.EXPENSE }))}
        onPreviousPeriod={() => onEvent(HomeEvent.SelectPreviousMonth)}
        onNextPeriod={() => onEvent(HomeEvent.SelectNextMonth)}
        onChoosePeriod={() => setPeriodSheetVisible(true)}
      />
      {state.customerJourneyCards.length > 0 && (
        <View style={{ paddingBottom: space.xl }}>
          <CustomerJourneyCards
            cards={state.customerJourneyCards}
            onAction={(card) => card.onAction(nav, ivyContext, root)}
            onDismiss={(card) => onEvent(HomeEvent.DismissCustomerJourneyCard({ card }))}
          />
        </View>
      )}
    </View>
  );

  return (
    <Screen
      padded={false}
      insetBottom={false}
      topBar={
        <HomeTopBar
          expanded={state.expanded}
          name={state.name}
          balance={balance}
          currency={baseCurrency}
          hideBalance={state.hideBalance}
          onBalancePress={onBalancePress}
          onOpenMoreMenu={() => setMoreMenuExpanded(true)}
        />
      }
    >
      <TransactionHistoryList
        history={state.history}
        upcoming={state.upcoming}
        overdue={state.overdue}
        baseCurrency={baseCurrency}
        accounts={state.baseData.accounts}
        categories={state.baseData.categories}
        showAccountColors={state.shouldShowAccountSpecificColorInTransactions}
        onTransactionPress={(t) => openTransaction(nav, t)}
        onPayOrGet={(transaction) => onEvent(HomeEvent.PayOrGetPlanned({ transaction }))}
        onSkip={(transaction) => onEvent(HomeEvent.SkipPlanned({ transaction }))}
        onSkipAll={() => setSkipAllDialogVisible(true)}
        onUpcomingExpandedChange={(expanded) => onEvent(HomeEvent.SetUpcomingExpanded({ expanded }))}
        onOverdueExpandedChange={(expanded) => onEvent(HomeEvent.SetOverdueExpanded({ expanded }))}
        onAccountPress={(account) => openAccountTransactions(nav, account.id)}
        onCategoryPress={(category) => openCategoryTransactions(nav, category.id.value)}
        ListHeaderComponent={header}
        emptyMessage={stringResource(R.string.no_transactions_description, periodLong)}
        bottomInset={space.xxl}
        flatListProps={{
          onScroll,
          scrollEventThrottle: 32,
          ...(loaded ? {} : { ListEmptyComponent: <HistorySkeleton /> }),
        }}
      />

      <HomeMoreSheet
        visible={moreMenuExpanded}
        onDismiss={() => setMoreMenuExpanded(false)}
        theme={state.theme}
        balance={balance}
        buffer={state.buffer.amount.toDouble()}
        currency={baseCurrency}
        hideBalance={state.hideBalance}
        onSwitchTheme={() => onEvent(HomeEvent.SwitchTheme)}
        onBufferClick={() => setBufferSheetVisible(true)}
      />

      <AmountSheet
        visible={bufferSheetVisible}
        onDismiss={() => setBufferSheetVisible(false)}
        currency={baseCurrency}
        initialAmount={state.buffer.amount.toDouble()}
        title={stringResource(R.string.edit_savings_goal)}
        requireValue={false}
        onConfirm={(buffer) => onEvent(HomeEvent.SetBuffer({ buffer }))}
      />

      <PeriodChooser
        visible={periodSheetVisible}
        onDismiss={() => setPeriodSheetVisible(false)}
        period={state.period}
        onSelect={(period) => onEvent(HomeEvent.SetPeriod({ period }))}
      />

      <Dialog
        visible={skipAllDialogVisible}
        onDismiss={() => setSkipAllDialogVisible(false)}
        title={stringResource(R.string.confirm_skip_all)}
        message={stringResource(R.string.confirm_skip_all_description)}
        confirmLabel={stringResource(R.string.skip_all)}
        destructive
        onConfirm={() => {
          onEvent(HomeEvent.SkipAllPlanned({ transactions: state.overdue.trns }));
          setSkipAllDialogVisible(false);
        }}
      />
    </Screen>
  );
});
