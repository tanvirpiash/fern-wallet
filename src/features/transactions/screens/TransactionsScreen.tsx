/**
 * Account or category detail: header (icon, name, balance, period income/expenses with quick add), period selector,
 * and the period's history with upcoming / overdue planned payments (`useTransactionsScreen`). Events, dialogs and
 * navigation targets follow the Kotlin `TransactionsScreen`; the layout is the Fern design.
 *
 * NOTE(port): the Kotlin status-bar colour reset on back is not needed: the Fern screen doesn't paint the item colour
 * behind the status bar.
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { t } from '@ivy/core/i18n';
import {
  AccountEditSheet,
  CategoryEditSheet,
  isTransaction,
  openAccountTransactions,
  openCategoryTransactions,
  openTransaction,
  PeriodChooser,
  timeServices,
  TransactionHistoryList,
} from '@ivy/fern/components';
import { Dialog, IconButton, Icons, Screen, TextField, TopBar } from '@ivy/fern/ui';
import { persistentListOf } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { toDisplayLong, toDisplayShort } from '@ivy/legacy/data/model/TimePeriod';
import { Routes, type TransactionsScreen as TransactionsScreenArgs } from '@ivy/navigation/Screens';
import { useTransactionsScreen } from '../hooks/useTransactionsScreen';
import { ItemHeader } from './TransactionsHeader';

type AccountSheet = { readonly adjustBalance: boolean } | null;

export function TransactionsScreen({ screen }: { screen: TransactionsScreenArgs }): ReactNode {
  const s = useTransactionsScreen(screen);
  const { account, category, data } = s;

  // the edit sheets (Kotlin kept their data in local `remember { mutableStateOf<…ModalData?>(null) }`)
  const [accountSheet, setAccountSheet] = useState<AccountSheet>(null);
  const [categorySheetVisible, setCategorySheetVisible] = useState(false);

  const time = timeServices();
  const periodLabel = toDisplayShort(s.period, s.startDayOfMonth, time.converter, time.provider, time.formatter);
  const periodLong = toDisplayLong(s.period, s.startDayOfMonth, time.provider, time.converter, time.formatter);

  // Kotlin `hideEditAndDeleteButtonForAccountTransfer` (the temp "Account Transfers" category from Reports), plus
  // nothing to edit/delete for "Unspecified".
  const canEditOrDelete =
    !screen.transactions.some((it) => it.type === TransactionType.TRANSFER) && (account != null || category != null);
  // The temp "Account Transfers" category has a random id: don't prefill it into a new transaction.
  const tempTransfersCategory = screen.unspecifiedCategory === true && screen.transactions.length > 0;
  const currency = data?.currency ?? '';
  const baseCurrency = data?.baseCurrency ?? '';
  const history = data?.history ?? [];

  const showEdit = (): void => {
    if (account != null) {
      setAccountSheet({ adjustBalance: false });
    } else if (category != null) {
      setCategorySheetVisible(true);
    }
  };

  const onAddTransaction = (type: TransactionType): void => {
    router.push(
      Routes.editTransaction.href({
        initialTransactionId: null,
        type,
        accountId: account?.id ?? null,
        categoryId: tempTransfersCategory ? null : (category?.id?.value ?? null),
      }),
    );
  };

  const openPieChart = (type: TransactionType): void => {
    if (account != null) {
      router.push(
        Routes.pieChart.href({
          type,
          accountList: persistentListOf<UUID>(account.id),
          filterExcluded: false,
          treatTransfersAsIncomeExpense: data?.treatTransfersAsIncomeExpense ?? false,
        }),
      );
    }
  };

  const header = (
    <ItemHeader
      account={account}
      category={category}
      unspecified={screen.unspecifiedCategory === true}
      currency={currency}
      baseCurrency={baseCurrency}
      balance={data?.balance ?? 0}
      balanceBaseCurrency={data?.balanceBaseCurrency ?? null}
      income={data?.income ?? 0}
      expenses={data?.expenses ?? 0}
      incomeCount={countOf(history, TransactionType.INCOME)}
      expenseCount={countOf(history, TransactionType.EXPENSE)}
      periodLabel={periodLabel}
      periodLocked={data?.initWithTransactions ?? false}
      onEditItem={showEdit}
      onBalancePress={account != null ? () => setAccountSheet({ adjustBalance: true }) : undefined}
      onIncomePress={account != null ? () => openPieChart(TransactionType.INCOME) : undefined}
      onExpensePress={account != null ? () => openPieChart(TransactionType.EXPENSE) : undefined}
      onAddTransaction={onAddTransaction}
      onPreviousPeriod={s.previousMonth}
      onNextPeriod={s.nextMonth}
      onChoosePeriod={() => s.setPeriodChooserVisible(true)}
    />
  );

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          onBack={() => router.back()}
          actions={
            canEditOrDelete ? (
              <>
                <IconButton icon={Icons.Edit} label={t('edit')} onPress={showEdit} />
                <IconButton icon={Icons.Delete} label={t('delete')} onPress={s.showDelete} />
              </>
            ) : undefined
          }
        />
      }
    >
      <TransactionHistoryList
        history={history}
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
        onPayOrGet={(trn) => void s.payOrGet(trn)}
        onSkip={(trn) => void s.skip(trn)}
        onSkipAll={() => s.setSkipAllVisible(true)}
        onUpcomingExpandedChange={s.setUpcomingExpanded}
        onOverdueExpandedChange={s.setOverdueExpanded}
        onAccountPress={(a) => openAccountTransactions(a.id)}
        onCategoryPress={(c) => openCategoryTransactions(c.id.value)}
        ListHeaderComponent={header}
        emptyTitle={t('no_transactions')}
        emptyMessage={t('no_transactions_for_period', periodLong)}
        loading={s.loading}
      />

      {/* Delete: step 1 (Kotlin DeleteModal) */}
      <Dialog
        visible={s.deleteVisible && !s.confirmNameVisible}
        onDismiss={s.closeDelete}
        title={t('confirm_deletion')}
        message={
          account != null ? t('account_confirm_deletion_description') : t('category_confirm_deletion_description')
        }
        confirmLabel={t('delete')}
        destructive
        onConfirm={s.showConfirmName}
      />

      {/* Delete: step 2 (Kotlin DeleteConfirmationModal — type the name) */}
      <Dialog
        visible={s.confirmNameVisible}
        onDismiss={s.closeDelete}
        title={t('confirm_deletion')}
        message={
          account != null
            ? t('account_confirm_deletion_type_account_name', account.name)
            : t('please_type_category_name', category?.name?.value ?? '')
        }
        confirmLabel={t('delete')}
        destructive
        // Kotlin: the button stays disabled until the typed name matches
        confirmDisabled={!s.deleteEnabled}
        onConfirm={() => void s.delete()}
      >
        <TextField
          value={s.confirmText}
          onChangeText={s.setConfirmText}
          label={account != null ? t('account_name') : t('category_name')}
          autoCapitalize="none"
          autoFocus
        />
      </Dialog>

      {/* Skip all overdue */}
      <Dialog
        visible={s.skipAllVisible}
        onDismiss={() => s.setSkipAllVisible(false)}
        title={t('confirm_skip_all')}
        message={t('confirm_skip_all_description')}
        confirmLabel={t('skip_all')}
        destructive
        onConfirm={() => void s.skipAll()}
      />

      <AccountEditSheet
        visible={accountSheet != null && account != null}
        onDismiss={() => setAccountSheet(null)}
        account={account}
        baseCurrency={currency}
        balance={data?.balance ?? 0}
        adjustBalanceMode={accountSheet?.adjustBalance ?? false}
        autoFocus={false}
        onCreate={() => undefined}
        onEdit={(acc, newBalance) => void s.editAccount(acc, newBalance)}
      />

      <CategoryEditSheet
        visible={categorySheetVisible && category != null}
        onDismiss={() => setCategorySheetVisible(false)}
        category={category}
        autoFocus={false}
        onCreate={() => undefined}
        onEdit={(updatedCategory) => void s.editCategory(updatedCategory)}
      />

      <PeriodChooser
        visible={s.periodChooserVisible}
        period={s.period}
        onDismiss={() => s.setPeriodChooserVisible(false)}
        onSelect={s.setPeriod}
      />
    </Screen>
  );
}

/** Kotlin `IncomeExpensesCards`: `history.filterIsInstance<Transaction>().count { it.type == type }`. */
function countOf(history: readonly TransactionHistoryItem[], type: TransactionType): number {
  let n = 0;
  for (const it of history) {
    if (isTransaction(it) && (it as Transaction).type === type) n++;
  }
  return n;
}
