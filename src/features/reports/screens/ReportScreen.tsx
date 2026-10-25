// UI: Fresh UI (Fern). Functional reference: Kotlin `feature/reports` ReportScreen (the layout is new; the state and
// actions come from `useReportScreen`).
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { TransactionType } from '@ivy/features/transactions/data/transactions';
import { t } from '@ivy/core/i18n';
import { isTransaction } from '@ivy/features/transactions/logic/transactionItem';
import {
  openAccountTransactions,
  openCategoryTransactions,
  openTransaction,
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
  ProgressDialog,
  Screen,
  SectionHeader,
  Switch,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { toDisplayShort } from '@ivy/core/time/period';
import { Routes } from '@ivy/navigation/Screens';
import { useReportScreen } from '../hooks/useReportScreen';
import { ReportFilterSheet } from './ReportFilterSheet';
import { formatAmount } from '@ivy/core/money/format';

type ReportState = ReturnType<typeof useReportScreen>;

export function ReportScreen(): ReactNode {
  const state = useReportScreen();
  const { space } = useFern();
  const filter = state.filter;

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={t('reports')}
          onBack={() => router.back()}
          backIcon={Icons.Close}
          actions={
            <IconButton
              icon={Icons.Share}
              label={t('export')}
              disabled={filter == null}
              onPress={() => void state.exportReport()}
            />
          }
        />
      }
      fab={
        filter != null ? (
          <Fab icon={Icons.Filter} label={t('filter')} onPress={() => state.setFilterVisible(true)} />
        ) : undefined
      }
    >
      {filter == null ? (
        <EmptyState
          icon={Icons.Filter}
          title={t('no_filter')}
          message={t('invalid_filter_warning')}
          action={t('set_filter')}
          onAction={() => state.setFilterVisible(true)}
          style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.gutter }}
        />
      ) : (
        <TransactionHistoryList
          history={state.history}
          upcoming={state.upcoming}
          overdue={state.overdue}
          baseCurrency={state.baseCurrency}
          accounts={state.accounts}
          categories={state.categories}
          showAccountColors={state.showAccountColors}
          onTransactionPress={(t) => openTransaction(t)}
          // the report holds legacy transactions, so the (Kotlin-used) legacy pay/skip apply
          onPayOrGet={state.payOrGet}
          onSkip={state.skip}
          onSkipAll={state.skipAll}
          onUpcomingExpandedChange={state.setUpcomingExpanded}
          onOverdueExpandedChange={state.setOverdueExpanded}
          onAccountPress={(a) => openAccountTransactions(a.id)}
          onCategoryPress={(c) => openCategoryTransactions(c.id)}
          ListHeaderComponent={<ReportSummary state={state} onEditFilter={() => state.setFilterVisible(true)} />}
          emptyTitle={t('no_transactions')}
          emptyMessage={t('no_transactions_for_your_filter')}
        />
      )}

      <ReportFilterSheet
        visible={state.filterVisible}
        onDismiss={() => state.setFilterVisible(false)}
        baseCurrency={state.baseCurrency}
        // Kotlin replaces the screen's accounts with the filtered ones once a filter is applied; the sheet offers
        // every account so a filter can be widened again.
        accounts={state.allAccounts}
        categories={state.categories}
        allTags={state.allTags}
        filter={filter}
        onSetFilter={state.applyFilter}
        onTagSearch={state.searchTags}
      />

      {/* Kotlin's blocking "generating report" overlay; back still leaves the screen like it did there */}
      <ProgressDialog visible={state.loading} title={t('generating_report')} onRequestClose={() => router.back()} />
    </Screen>
  );
}

function ReportSummary({ state, onEditFilter }: { state: ReportState; onEditFilter: () => void }): ReactNode {
  const { colors, radius, space } = useFern();
  const filter = state.filter;

  const trns = state.history.filter(isTransaction);
  const incomeCount = trns.filter((t) => t.type === TransactionType.INCOME).length;
  const expenseCount = trns.filter((t) => t.type === TransactionType.EXPENSE).length;

  // Kotlin IncomeExpensesCards header click: the pie chart of the report's transactions (only when there are any)
  const openPieChart = (type: TransactionType): void => {
    if (state.transactions.length === 0) return;
    router.push(
      Routes.pieChart.href({
        type,
        transactions: [...state.transactions],
        accountList: [...state.accountIdFilters],
        treatTransfersAsIncomeExpense: state.transfersAsIncExp,
      }),
    );
  };

  const typeNames: string[] = [];
  if (filter?.trnTypes.includes(TransactionType.INCOME)) typeNames.push(t('incomes'));
  if (filter?.trnTypes.includes(TransactionType.EXPENSE)) typeNames.push(t('expenses'));
  if (filter?.trnTypes.includes(TransactionType.TRANSFER)) typeNames.push(t('account_transfers'));

  return (
    <View style={{ gap: space.l, paddingTop: space.s, paddingBottom: space.s }}>
      {/* Active filter at a glance; tapping a chip opens the filter */}
      {filter != null && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {filter.period != null && (
            <Chip
              label={toDisplayShort(filter.period, state.startDayOfMonth)}
              icon={Icons.Calendar}
              onPress={onEditFilter}
            />
          )}
          <Chip label={typeNames.join(' · ')} icon={Icons.Layers} onPress={onEditFilter} />
          <Chip label={t('accounts_number', filter.accounts.length)} icon={Icons.Accounts} onPress={onEditFilter} />
          <Chip
            label={t('categories_number', filter.categories.length)}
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
          label={t('income')}
          amount={state.income}
          count={incomeCount}
          currency={state.baseCurrency}
          kind="income"
          onPress={state.transactions.length > 0 ? () => openPieChart(TransactionType.INCOME) : undefined}
        />
        <StatCard
          label={t('expenses')}
          amount={state.expenses}
          count={expenseCount}
          currency={state.baseCurrency}
          kind="expense"
          onPress={state.transactions.length > 0 ? () => openPieChart(TransactionType.EXPENSE) : undefined}
        />
      </View>

      {state.showTransfersAsIncExpSwitch && (
        // laid out like the app's other switch rows (ListRow metrics); the title may wrap
        <Card padding={0}>
          <View
            style={{
              minHeight: 60,
              paddingHorizontal: space.l,
              paddingVertical: space.m,
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.m,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: radius.s,
                backgroundColor: colors.transferSoft,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon icon={Icons.Transfer} size={20} color="transfer" />
            </View>
            <FText variant="bodyStrong" style={{ flex: 1 }}>
              {t('transfers_as_income_expense')}
            </FText>
            <Switch
              value={state.transfersAsIncExp}
              onChange={state.setTransfersAsIncExp}
              label={t('transfers_as_income_expense')}
            />
          </View>
        </Card>
      )}

      <SectionHeader title={t('transactions')} style={{ paddingBottom: 0 }} />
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
  return (
    <Card onPress={onPress} accessibilityLabel={`${label} breakdown`} style={{ flex: 1, gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: radius.s,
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
          {`Avg ${formatAmount(average, currency)} ${currency}`}
        </FText>
      )}
    </Card>
  );
}
