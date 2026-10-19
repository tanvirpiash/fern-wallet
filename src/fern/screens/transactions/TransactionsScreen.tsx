// UI: Fresh UI (Fern). Account / category detail — logic and wiring follow the Kotlin `TransactionsScreen` 1:1
// (events, modals, navigation targets); the layout is the new design.
import * as Effect from 'effect/Effect';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import {
  AccountEditSheet,
  CategoryEditSheet,
  isTransaction,
  openAccountTransactions,
  openCategoryTransactions,
  openTransaction,
  PeriodChooser,
  periodChooserProps,
  timeServices,
  TransactionHistoryList,
} from '@ivy/fern/components';
import { Dialog, IconButton, Icons, Screen, SkeletonRow, TextField, TopBar, useFern } from '@ivy/fern/ui';
import { toDisplayLong, toDisplayShort } from '@ivy/legacy/data/model/TimePeriod';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import {
  EditTransactionScreen,
  PieChartStatisticScreen,
  type TransactionsScreen as TransactionsScreenArgs,
} from '@ivy/navigation/Screens';
import { persistentListOf } from '@ivy/kotlin/collections';
import { R } from '@ivy/R';
import { TransactionsEvent } from '@ivy/transactions/TransactionsEvent';
import { TransactionsViewModel } from '@ivy/transactions/TransactionsViewModel';
import { UUID } from '@ivy/kotlin/UUID';
import { screenKey } from './shared';
import { ItemHeader } from './TransactionsHeader';

/**
 * Account or category detail: header (icon, name, balance, period income/expenses with quick add), period selector,
 * and the period's history with upcoming / overdue planned payments.
 *
 * NOTE(port): Kotlin `BoxWithConstraintsScope.TransactionsScreen(screen)`. The status-bar colour reset on back
 * (`nav.onBackPressed[screen] = { setStatusBarDarkTextCompat(…) }`) is not needed: the Fern screen no longer paints
 * the item colour behind the status bar.
 */
export const TransactionsScreen = composable(function TransactionsScreen({
  screen,
}: {
  screen: TransactionsScreenArgs;
}): ReactNode {
  return <TransactionsScreenContent key={screenKey(screen)} screen={screen} />;
});

type AccountSheet = { readonly adjustBalance: boolean } | null;

const TransactionsScreenContent = composable(function TransactionsScreenContent({
  screen,
}: {
  screen: TransactionsScreenArgs;
}): ReactNode {
  const viewModel = screenScopedViewModel(TransactionsViewModel);
  const state = viewModel.uiState();
  const nav = navigation();
  const ivyContext = ivyWalletCtx();
  const { space } = useFern();

  LaunchedEffect([], () =>
    Effect.sync(() => {
      viewModel.start(screen);
    }),
  );

  const onEvent = (event: TransactionsEvent): void => viewModel.onEvent(event);

  // Kotlin kept the edit modals' data in local `remember { mutableStateOf<…ModalData?>(null) }`.
  const [accountSheet, setAccountSheet] = useState<AccountSheet>(null);
  const [categorySheetVisible, setCategorySheetVisible] = useState(false);
  // Kotlin `deleteModal3Visible` (the "type the name" confirmation), local too.
  const [confirmNameVisible, setConfirmNameVisible] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [confirmError, setConfirmError] = useState(false);

  const { account, category } = state;
  const time = timeServices();
  const periodLabel = toDisplayShort(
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

  // Kotlin `hideEditAndDeleteButtonForAccountTransfer` (the temp "Account Transfers" category from Reports), plus
  // nothing to edit/delete for "Unspecified".
  const canEditOrDelete =
    !screen.transactions.some((it) => it.type === TransactionType.TRANSFER) && (account != null || category != null);
  // The temp "Account Transfers" category has a random id: don't prefill it into a new transaction.
  const tempTransfersCategory = screen.unspecifiedCategory === true && screen.transactions.length > 0;
  const loading = account == null && category == null && screen.unspecifiedCategory !== true;

  const showEdit = (): void => {
    if (account != null) {
      setAccountSheet({ adjustBalance: false });
    } else if (category != null) {
      setCategorySheetVisible(true);
    }
  };

  const onAddTransaction = (type: TransactionType): void => {
    nav.navigateTo(
      EditTransactionScreen({
        initialTransactionId: null,
        type,
        accountId: account?.id ?? null,
        categoryId: tempTransfersCategory ? null : (category?.id?.value ?? null),
      }),
    );
  };

  const openPieChart = (type: TransactionType): void => {
    if (account != null) {
      nav.navigateTo(
        PieChartStatisticScreen({
          type,
          accountList: persistentListOf<UUID>(account.id),
          filterExcluded: false,
          treatTransfersAsIncomeExpense: state.treatTransfersAsIncomeExpense,
        }),
      );
    }
  };

  const closeNameConfirmation = (): void => {
    onEvent(TransactionsEvent.UpdateAccountDeletionState({ confirmationText: '' }));
    setConfirmNameVisible(false);
    setConfirmText('');
    setConfirmError(false);
    onEvent(TransactionsEvent.OnDeleteModal1Visible({ delete: false }));
  };

  const header = (
    <ItemHeader
      account={account}
      category={category}
      unspecified={screen.unspecifiedCategory === true}
      currency={state.currency}
      baseCurrency={state.baseCurrency}
      balance={state.balance}
      balanceBaseCurrency={state.balanceBaseCurrency}
      income={state.income}
      expenses={state.expenses}
      incomeCount={countOf(state.history, TransactionType.INCOME)}
      expenseCount={countOf(state.history, TransactionType.EXPENSE)}
      periodLabel={periodLabel}
      periodLocked={state.initWithTransactions}
      onEditItem={showEdit}
      onBalancePress={account != null ? () => setAccountSheet({ adjustBalance: true }) : undefined}
      onIncomePress={account != null ? () => openPieChart(TransactionType.INCOME) : undefined}
      onExpensePress={account != null ? () => openPieChart(TransactionType.EXPENSE) : undefined}
      onAddTransaction={onAddTransaction}
      onPreviousPeriod={() => onEvent(TransactionsEvent.PreviousMonth({ screen }))}
      onNextPeriod={() => onEvent(TransactionsEvent.NextMonth({ screen }))}
      onChoosePeriod={() =>
        onEvent(TransactionsEvent.OnChoosePeriodModalData({ data: { id: UUID.randomUUID(), period: state.period } }))
      }
    />
  );

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          onBack={() => nav.back()}
          actions={
            canEditOrDelete ? (
              <>
                <IconButton icon={Icons.Edit} label={stringResource(R.string.edit)} onPress={showEdit} />
                <IconButton
                  icon={Icons.Delete}
                  label={stringResource(R.string.delete)}
                  onPress={() => onEvent(TransactionsEvent.OnDeleteModal1Visible({ delete: true }))}
                />
              </>
            ) : undefined
          }
        />
      }
    >
      <TransactionHistoryList
        history={state.history}
        upcoming={{
          trns: state.upcoming,
          expanded: state.upcomingExpanded,
          income: state.upcomingIncome,
          expenses: state.upcomingExpenses,
        }}
        overdue={{
          trns: state.overdue,
          expanded: state.overdueExpanded,
          income: state.overdueIncome,
          expenses: state.overdueExpenses,
        }}
        baseCurrency={state.baseCurrency}
        accounts={state.accounts}
        categories={state.categories}
        showAccountColors={state.showAccountColorsInTransactions}
        onTransactionPress={(t) => openTransaction(nav, t)}
        onPayOrGet={(transaction) => onEvent(TransactionsEvent.PayOrGet({ screen, transaction }))}
        onSkip={(transaction) => onEvent(TransactionsEvent.SkipTransaction({ screen, transaction }))}
        onSkipAll={() => onEvent(TransactionsEvent.SetSkipAllModalVisible({ visible: true }))}
        onUpcomingExpandedChange={(expanded) => onEvent(TransactionsEvent.SetUpcomingExpanded({ expanded }))}
        onOverdueExpandedChange={(expanded) => onEvent(TransactionsEvent.SetOverdueExpanded({ expanded }))}
        onAccountPress={(a) => openAccountTransactions(nav, a.id)}
        onCategoryPress={(c) => openCategoryTransactions(nav, c.id.value)}
        ListHeaderComponent={header}
        emptyTitle={stringResource(R.string.no_transactions)}
        emptyMessage={stringResource(R.string.no_transactions_for_period, periodLong)}
        flatListProps={
          loading
            ? {
                ListEmptyComponent: (
                  <View style={{ gap: space.xs, paddingTop: space.l }}>
                    <SkeletonRow />
                    <SkeletonRow />
                    <SkeletonRow />
                  </View>
                ),
              }
            : undefined
        }
      />

      {/* Delete: step 1 (Kotlin DeleteModal) */}
      <Dialog
        visible={state.deleteModal1Visible && !confirmNameVisible}
        onDismiss={() => onEvent(TransactionsEvent.OnDeleteModal1Visible({ delete: false }))}
        title={stringResource(R.string.confirm_deletion)}
        message={
          account != null
            ? stringResource(R.string.account_confirm_deletion_description)
            : stringResource(R.string.category_confirm_deletion_description)
        }
        confirmLabel={stringResource(R.string.delete)}
        destructive
        onConfirm={() => setConfirmNameVisible(true)}
      />

      {/* Delete: step 2 (Kotlin DeleteConfirmationModal — type the name) */}
      <Dialog
        visible={confirmNameVisible}
        onDismiss={closeNameConfirmation}
        title={stringResource(R.string.confirm_deletion)}
        message={
          account != null
            ? stringResource(R.string.account_confirm_deletion_type_account_name, account.name)
            : stringResource(R.string.please_type_category_name, category?.name?.value ?? '')
        }
        confirmLabel={stringResource(R.string.delete)}
        destructive
        onConfirm={() => {
          // NOTE: `Dialog` has no disabled confirm; Kotlin disabled the button until the name matched.
          if (!state.enableDeletionButton) {
            setConfirmError(true);
            return;
          }
          onEvent(TransactionsEvent.Delete({ screen }));
          closeNameConfirmation();
        }}
      >
        <TextField
          value={confirmText}
          onChangeText={(text) => {
            setConfirmText(text);
            setConfirmError(false);
            onEvent(TransactionsEvent.UpdateAccountDeletionState({ confirmationText: text }));
          }}
          label={account != null ? stringResource(R.string.account_name) : stringResource(R.string.category_name)}
          error={confirmError ? 'The name does not match' : null}
          autoCapitalize="none"
          autoFocus
        />
      </Dialog>

      {/* Skip all overdue */}
      <Dialog
        visible={state.skipAllModalVisible}
        onDismiss={() => onEvent(TransactionsEvent.SetSkipAllModalVisible({ visible: false }))}
        title={stringResource(R.string.confirm_skip_all)}
        message={stringResource(R.string.confirm_skip_all_description)}
        confirmLabel={stringResource(R.string.skip_all)}
        destructive
        onConfirm={() => {
          onEvent(TransactionsEvent.SkipTransactions({ screen, transactions: state.overdue }));
          onEvent(TransactionsEvent.SetSkipAllModalVisible({ visible: false }));
        }}
      />

      <AccountEditSheet
        visible={accountSheet != null && account != null}
        onDismiss={() => setAccountSheet(null)}
        account={account}
        baseCurrency={state.currency}
        balance={state.balance}
        adjustBalanceMode={accountSheet?.adjustBalance ?? false}
        autoFocus={false}
        onCreate={() => undefined}
        onEdit={(acc, newBalance) => onEvent(TransactionsEvent.EditAccount({ screen, account: acc, newBalance }))}
      />

      <CategoryEditSheet
        visible={categorySheetVisible && category != null}
        onDismiss={() => setCategorySheetVisible(false)}
        category={category}
        autoFocus={false}
        onCreate={() => undefined}
        onEdit={(updatedCategory) => onEvent(TransactionsEvent.EditCategory({ updatedCategory }))}
      />

      <PeriodChooser
        {...periodChooserProps(state.choosePeriodModal)}
        onDismiss={() => onEvent(TransactionsEvent.OnChoosePeriodModalData({ data: null }))}
        onSelect={(period) => onEvent(TransactionsEvent.SetPeriod({ screen, period }))}
      />
    </Screen>
  );
});

/** Kotlin `IncomeExpensesCards`: `history.filterIsInstance<Transaction>().count { it.type == type }`. */
function countOf(history: readonly { readonly _tag: string }[], type: TransactionType): number {
  let n = 0;
  for (const it of history) {
    if (isTransaction(it) && (it as Transaction).type === type) n++;
  }
  return n;
}
