/**
 * Fresh UI (Fern) for Kotlin `HomeTab()`: greeting / compact balance bar, balance + period + income / expenses
 * summary, customer journey prompts and the transaction history (upcoming / overdue sections included).
 * State: `useHomeScreen`.
 */
import type { ReactNode } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { t } from '@ivy/core/i18n';
import {
  AmountSheet,
  openAccountTransactions,
  openCategoryTransactions,
  openTransaction,
  PeriodChooser,
  TransactionHistoryList,
  timeServices,
} from '@ivy/fern/components';
import { Dialog, Screen, useFern } from '@ivy/fern/ui';
import { Theme } from '@ivy/base/legacy/Theme';
import { toDisplayLong, toDisplayShort } from '@ivy/legacy/data/model/TimePeriod';
import { useHomeScreen } from '../hooks/useHomeScreen';
import { CustomerJourneyCards } from './CustomerJourneyCards';
import { HomeSummary, HomeTopBar } from './HomeHeader';
import { HomeMoreSheet } from './HomeMoreSheet';

/** how far the list scrolls before the bar swaps the greeting for the compact balance (Kotlin `expanded`) */
const COLLAPSE_AFTER_DP = 64;

export function HomeTab(): ReactNode {
  const s = useHomeScreen();
  const { data } = s;
  const { space } = useFern();
  const time = timeServices();

  const baseCurrency = data?.baseCurrency ?? '';
  const balance = data?.balance ?? 0;
  const buffer = data?.buffer ?? 0;
  const cards = data?.customerJourneyCards ?? [];

  const periodShort = toDisplayShort(s.period, s.startDayOfMonth, time.converter, time.provider, time.formatter);
  const periodLong = toDisplayLong(s.period, s.startDayOfMonth, time.provider, time.converter, time.formatter);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>): void => {
    const expanded = e.nativeEvent.contentOffset.y <= COLLAPSE_AFTER_DP;
    if (expanded !== s.expanded) s.setExpanded(expanded);
  };

  const header = (
    <View>
      <HomeSummary
        balance={balance}
        currency={baseCurrency}
        hideBalance={s.hideBalance}
        hideIncome={s.hideIncome}
        income={data?.income ?? 0}
        expenses={data?.expenses ?? 0}
        periodLabel={periodShort}
        onBalancePress={s.onBalanceClick}
        onIncomePress={s.onIncomeClick}
        onExpensesPress={s.onExpensesClick}
        onPreviousPeriod={s.previousMonth}
        onNextPeriod={s.nextMonth}
        onChoosePeriod={() => s.setPeriodChooserVisible(true)}
      />
      {cards.length > 0 && (
        <View style={{ paddingBottom: space.xl }}>
          <CustomerJourneyCards cards={cards} onAction={s.onCardAction} onDismiss={s.dismissCard} />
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
          expanded={s.expanded}
          name={data?.name ?? ''}
          balance={balance}
          currency={baseCurrency}
          hideBalance={s.hideBalance}
          onBalancePress={s.onBalanceClick}
          onOpenMoreMenu={() => s.setMoreMenuExpanded(true)}
        />
      }
    >
      <TransactionHistoryList
        history={data?.history ?? []}
        upcoming={{
          trns: data?.upcoming.trns ?? [],
          expanded: s.upcomingExpanded,
          income: data?.upcoming.income ?? 0,
          expenses: data?.upcoming.expenses ?? 0,
        }}
        overdue={{
          trns: data?.overdue.trns ?? [],
          expanded: s.overdueExpanded,
          income: data?.overdue.income ?? 0,
          expenses: data?.overdue.expenses ?? 0,
        }}
        baseCurrency={baseCurrency}
        accounts={data?.accounts ?? []}
        categories={data?.categories ?? []}
        showAccountColors={s.showAccountColors}
        onTransactionPress={(trn) => openTransaction(trn)}
        onPayOrGet={s.payOrGet}
        onSkip={s.skip}
        onSkipAll={() => s.setSkipAllVisible(true)}
        onUpcomingExpandedChange={s.setUpcomingExpanded}
        onOverdueExpandedChange={s.setOverdueExpanded}
        onAccountPress={(account) => openAccountTransactions(account.id)}
        onCategoryPress={(category) => openCategoryTransactions(category.id.value)}
        ListHeaderComponent={header}
        emptyMessage={t('no_transactions_description', periodLong)}
        bottomInset={space.xxl}
        loading={s.loading}
        flatListProps={{ onScroll, scrollEventThrottle: 32 }}
      />

      <HomeMoreSheet
        visible={s.moreMenuExpanded}
        onDismiss={() => s.setMoreMenuExpanded(false)}
        theme={data?.theme ?? Theme.AUTO}
        balance={balance}
        buffer={buffer}
        currency={baseCurrency}
        hideBalance={s.hideBalance}
        onSwitchTheme={s.switchTheme}
        onBufferClick={() => s.setBufferSheetVisible(true)}
      />

      <AmountSheet
        visible={s.bufferSheetVisible}
        onDismiss={() => s.setBufferSheetVisible(false)}
        currency={baseCurrency}
        initialAmount={buffer}
        title={t('edit_savings_goal')}
        requireValue={false}
        onConfirm={s.setBuffer}
      />

      <PeriodChooser
        visible={s.periodChooserVisible}
        onDismiss={() => s.setPeriodChooserVisible(false)}
        period={s.period}
        onSelect={s.setPeriod}
      />

      <Dialog
        visible={s.skipAllVisible}
        onDismiss={() => s.setSkipAllVisible(false)}
        title={t('confirm_skip_all')}
        message={t('confirm_skip_all_description')}
        confirmLabel={t('skip_all')}
        destructive
        onConfirm={s.skipAll}
      />
    </Screen>
  );
}
