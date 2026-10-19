// UI: Fresh UI (Fern). Functional reference: Kotlin `feature/reports` ReportScreen (the layout is new; VM, state and
// events are the 1:1 port in src/reports).
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Context } from '@ivy/android/content/Context';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import {
  isTransaction,
  openAccountTransactions,
  openCategoryTransactions,
  openTransaction,
  timeServices,
  TransactionHistoryList,
} from '@ivy/fern/components';
import {
  Card,
  Chip,
  EmptyState,
  Fab,
  FText,
  Icon,
  IconButton,
  Icons,
  MoneyText,
  Screen,
  SectionHeader,
  Spinner,
  Switch,
  Tappable,
  TopBar,
  useFern,
  withAlpha,
} from '@ivy/fern/ui';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { toImmutableList } from '@ivy/kotlin/collections';
import { toDisplayShort } from '@ivy/legacy/data/model/TimePeriod';
import { ivyWalletCtx, rootScreen } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { PieChartStatisticScreen } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { ReportScreenEvent } from '@ivy/reports/ReportScreenEvent';
import type { ReportScreenState } from '@ivy/reports/ReportScreenState';
import { ReportViewModel } from '@ivy/reports/ReportViewModel';
import { ReportFilterSheet } from './ReportFilterSheet';
import { useAllAccounts } from './shared';

export const ReportScreen = composable(function ReportScreen(): ReactNode {
  const viewModel = screenScopedViewModel(ReportViewModel);
  const state = viewModel.uiState();
  return <ReportUI state={state} onEvent={(e) => viewModel.onEvent(e)} />;
});

const ReportUI = composable(function ReportUI({
  state,
  onEvent,
}: {
  state: ReportScreenState;
  onEvent: (event: ReportScreenEvent) => void;
}): ReactNode {
  const nav = navigation();
  const { colors, space } = useFern();
  // NOTE(port): the VM's export casts its `context` to `RootScreen` (`shareCSVFile`); the app root provides it here.
  const root = rootScreen();
  const allAccounts = useAllAccounts();

  const setFilterVisible = (filterOverlayVisible: boolean): void =>
    onEvent(ReportScreenEvent.OnFilterOverlayVisible({ filterOverlayVisible }));

  const filter = state.filter;

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={stringResource(R.string.reports)}
          onBack={() => nav.back()}
          backIcon={Icons.Close}
          actions={
            <IconButton
              icon={Icons.Share}
              label={stringResource(R.string.export)}
              disabled={filter == null}
              onPress={() => onEvent(ReportScreenEvent.OnExport({ context: root as unknown as Context }))}
            />
          }
        />
      }
      fab={
        filter != null ? (
          <Fab icon={Icons.Filter} label={stringResource(R.string.filter)} onPress={() => setFilterVisible(true)} />
        ) : undefined
      }
    >
      {filter == null ? (
        <EmptyState
          icon={Icons.Filter}
          title={stringResource(R.string.no_filter)}
          message={stringResource(R.string.invalid_filter_warning)}
          action={stringResource(R.string.set_filter)}
          onAction={() => setFilterVisible(true)}
          style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.gutter }}
        />
      ) : (
        <TransactionHistoryList
          history={state.history}
          upcoming={{
            trns: state.upcomingTransactions,
            expanded: state.upcomingExpanded,
            income: state.upcomingIncome,
            expenses: state.upcomingExpenses,
          }}
          overdue={{
            trns: state.overdueTransactions,
            expanded: state.overdueExpanded,
            income: state.overdueIncome,
            expenses: state.overdueExpenses,
          }}
          baseCurrency={state.baseCurrency}
          accounts={state.accounts}
          categories={state.categories}
          showAccountColors={state.showAccountColorsInTransactions}
          onTransactionPress={(t) => openTransaction(nav, t)}
          // The state holds legacy transactions, so the (Kotlin-used) legacy events apply.
          onPayOrGet={(transaction) => onEvent(ReportScreenEvent.OnPayOrGetLegacy({ transaction }))}
          onSkip={(transaction) => onEvent(ReportScreenEvent.SkipTransactionLegacy({ transaction }))}
          onSkipAll={(transactions) => onEvent(ReportScreenEvent.SkipTransactionsLegacy({ transactions }))}
          onUpcomingExpandedChange={(upcomingExpanded) =>
            onEvent(ReportScreenEvent.OnUpcomingExpanded({ upcomingExpanded }))
          }
          onOverdueExpandedChange={(overdueExpanded) =>
            onEvent(ReportScreenEvent.OnOverdueExpanded({ overdueExpanded }))
          }
          onAccountPress={(a) => openAccountTransactions(nav, a.id)}
          onCategoryPress={(c) => openCategoryTransactions(nav, c.id.value)}
          ListHeaderComponent={
            <ReportSummary state={state} onEditFilter={() => setFilterVisible(true)} onEvent={onEvent} />
          }
          emptyTitle={stringResource(R.string.no_transactions)}
          emptyMessage={stringResource(R.string.no_transactions_for_your_filter)}
        />
      )}

      <ReportFilterSheet
        visible={state.filterOverlayVisible}
        onDismiss={() => setFilterVisible(false)}
        baseCurrency={state.baseCurrency}
        // NOTE: the VM replaces `state.accounts` with the filtered accounts once a filter is applied (Kotlin too); the
        // sheet offers every account so a filter can be widened again.
        accounts={allAccounts ?? state.accounts}
        categories={state.categories}
        allTags={state.allTags}
        filter={filter}
        onSetFilter={(f) => onEvent(ReportScreenEvent.OnFilter({ filter: f }))}
        onTagSearch={(data) => onEvent(ReportScreenEvent.OnTagSearch({ data }))}
      />

      {state.loading && (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: withAlpha(colors.bg, 0.86),
              alignItems: 'center',
              justifyContent: 'center',
              gap: space.l,
            },
          ]}
          // consume touches while the report is generated (Kotlin overlay)
          onStartShouldSetResponder={() => true}
          accessibilityLiveRegion="polite"
        >
          <Spinner />
          <FText variant="bodyStrong" color="textMuted">
            {stringResource(R.string.generating_report)}
          </FText>
        </View>
      )}
    </Screen>
  );
});

function ReportSummary({
  state,
  onEditFilter,
  onEvent,
}: {
  state: ReportScreenState;
  onEditFilter: () => void;
  onEvent: (event: ReportScreenEvent) => void;
}): ReactNode {
  const nav = navigation();
  const { space } = useFern();
  const ivyContext = ivyWalletCtx();
  const { converter, provider, formatter } = timeServices();
  const filter = state.filter;

  const trns = state.history.filter(isTransaction);
  const incomeCount = trns.filter((t) => t.type === TransactionType.INCOME).length;
  const expenseCount = trns.filter((t) => t.type === TransactionType.EXPENSE).length;

  // Kotlin IncomeExpensesCards header click: the pie chart of the report's transactions (only when there are any)
  const openPieChart = (type: TransactionType): void => {
    if (state.transactions.length === 0) return;
    nav.navigateTo(
      PieChartStatisticScreen({
        type,
        transactions: toImmutableList(state.transactions),
        accountList: state.accountIdFilters,
        treatTransfersAsIncomeExpense: state.treatTransfersAsIncExp,
      }),
    );
  };

  const typeNames: string[] = [];
  if (filter?.trnTypes.includes(TransactionType.INCOME)) typeNames.push(stringResource(R.string.incomes));
  if (filter?.trnTypes.includes(TransactionType.EXPENSE)) typeNames.push(stringResource(R.string.expenses));
  if (filter?.trnTypes.includes(TransactionType.TRANSFER)) typeNames.push(stringResource(R.string.account_transfers));

  return (
    <View style={{ gap: space.l, paddingTop: space.s, paddingBottom: space.s }}>
      {/* Active filter at a glance; tapping a chip opens the filter */}
      {filter != null && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {filter.period != null && (
            <Chip
              label={toDisplayShort(filter.period, ivyContext.startDayOfMonth, converter, provider, formatter)}
              icon={Icons.Calendar}
              onPress={onEditFilter}
            />
          )}
          <Chip label={typeNames.join(' · ')} icon={Icons.Layers} onPress={onEditFilter} />
          <Chip
            label={stringResource(R.string.accounts_number, filter.accounts.length)}
            icon={Icons.Accounts}
            onPress={onEditFilter}
          />
          <Chip
            label={stringResource(R.string.categories_number, filter.categories.length)}
            icon={Icons.Categories}
            onPress={onEditFilter}
          />
        </View>
      )}

      <View style={{ gap: space.xs }}>
        <FText variant="overline" color="textMuted">
          Balance
        </FText>
        <MoneyText
          amount={state.balance}
          currency={state.baseCurrency}
          size="XL"
          // Kotlin `balanceAmountPrefix`: "+" for a positive balance
          kind={state.balance > 0 ? 'income' : 'neutral'}
          colored={false}
        />
      </View>

      <View style={{ flexDirection: 'row', gap: space.s }}>
        <StatCard
          label={stringResource(R.string.income)}
          amount={state.income}
          count={incomeCount}
          currency={state.baseCurrency}
          kind="income"
          onPress={state.transactions.length > 0 ? () => openPieChart(TransactionType.INCOME) : undefined}
        />
        <StatCard
          label={stringResource(R.string.expenses)}
          amount={state.expenses}
          count={expenseCount}
          currency={state.baseCurrency}
          kind="expense"
          onPress={state.transactions.length > 0 ? () => openPieChart(TransactionType.EXPENSE) : undefined}
        />
      </View>

      {state.showTransfersAsIncExpCheckbox && (
        <Card padding="m">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <Icon icon={Icons.Transfer} size={20} color="transfer" />
            <FText variant="body" style={{ flex: 1 }}>
              {stringResource(R.string.transfers_as_income_expense)}
            </FText>
            <Switch
              value={state.treatTransfersAsIncExp}
              onChange={(transfersAsIncomeExpense) =>
                onEvent(ReportScreenEvent.OnTreatTransfersAsIncomeExpense({ transfersAsIncomeExpense }))
              }
              label={stringResource(R.string.transfers_as_income_expense)}
            />
          </View>
        </Card>
      )}

      <SectionHeader title={stringResource(R.string.transactions)} style={{ paddingBottom: 0 }} />
    </View>
  );
}

function StatCard({
  label,
  amount,
  count,
  currency,
  kind,
  onPress,
}: {
  label: string;
  amount: number;
  count: number;
  currency: string;
  kind: 'income' | 'expense';
  onPress?: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const average = count > 0 ? amount / count : 0;
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: kind === 'income' ? colors.incomeSoft : colors.expenseSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={kind === 'income' ? Icons.Income : Icons.Expense} size={16} color={kind} />
        </View>
        <FText variant="label" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
          {label}
        </FText>
        {onPress && <Icon icon={Icons.PieChart} size={16} color="textSubtle" />}
      </View>
      <MoneyText amount={amount} currency={currency} kind={kind} showSign={false} size="L" />
      <FText variant="caption" color="textMuted" numberOfLines={1}>
        {count === 1 ? '1 transaction' : `${count} transactions`}
      </FText>
      {count > 0 && (
        <FText variant="caption" color="textSubtle" numberOfLines={1}>
          {`Avg ${format(average, currency)} ${currency}`}
        </FText>
      )}
    </>
  );
  const style = {
    flex: 1,
    padding: space.l,
    gap: space.xs,
    borderRadius: radius.l,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  } as const;
  return onPress ? (
    <Tappable onPress={onPress} accessibilityLabel={`${label} breakdown`} style={style}>
      {body}
    </Tappable>
  ) : (
    <View style={style}>{body}</View>
  );
}
