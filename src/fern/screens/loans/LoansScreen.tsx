// UI: Fresh UI (Fern). Logic/contract from Kotlin `LoansScreen` (ported 1:1 in `@ivy/loans/loan`); layout is new.
/**
 * Loans: what you owe / are owed, pending vs completed loans (segmented tabs), reorder, and "Add loan"
 * (`LoanEditSheet`). Tapping a loan opens `LoanDetailsScreen`.
 */
import { useMemo, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { LoanCard, ReorderItemLabel, ReorderSheet } from '@ivy/fern/components';
import { EmptyState, Fab, FText, IconButton, Icons, Screen, Segmented, TopBar, useFern } from '@ivy/fern/ui';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { humanReadableType } from '@ivy/legacy/LoanExt';
import type { DisplayLoan } from '@ivy/loans/loan/data/DisplayLoan';
import { LoanScreenEvent } from '@ivy/loans/loan/LoanScreenEvent';
import { LoanTab } from '@ivy/loans/loan/LoanTab';
import { LoanViewModel } from '@ivy/loans/loan/LoanViewModel';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { LoanDetailsScreen, type LoansScreen as LoansScreenType } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { LoanEditSheet } from './LoanEditSheet';

const TAB_OPTIONS = [
  { value: LoanTab.PENDING, label: 'Pending', icon: Icons.Clock },
  { value: LoanTab.COMPLETED, label: 'Completed', icon: Icons.Success },
] as const;

export const LoansScreen = composable(function LoansScreen(_props: { screen: LoansScreenType }): ReactNode {
  const viewModel = screenScopedViewModel(LoanViewModel);
  const state = viewModel.uiState();
  const onEvent = (e: LoanScreenEvent): void => viewModel.onEvent(e);
  const nav = navigation();
  const { space } = useFern();

  const pending = state.selectedTab === LoanTab.PENDING;
  const tabLoans = pending ? state.pendingLoans : state.completedLoans;
  const paidOffHidden = !pending && !state.paidOffLoanVisibility;
  const loans: readonly DisplayLoan[] = paidOffHidden ? [] : tabLoans;

  const accountsById = useMemo(() => {
    const m = new Map<string, Account>();
    for (const a of state.accounts) m.set(a.id, a);
    return m;
  }, [state.accounts]);

  const header = (
    <View style={{ gap: space.l, paddingBottom: space.l }}>
      <OweSummary owe={state.totalOweAmount} owed={state.totalOwedAmount} />
      <Segmented
        options={TAB_OPTIONS}
        value={state.selectedTab}
        onChange={(tab) => onEvent(LoanScreenEvent.OnTabChanged({ tab }))}
      />
    </View>
  );

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={stringResource(R.string.loans)}
          onBack={() => nav.back()}
          actions={
            <>
              {!pending && (
                <IconButton
                  icon={state.paidOffLoanVisibility ? Icons.Hide : Icons.Show}
                  label={state.paidOffLoanVisibility ? 'Hide paid-off loans' : 'Show paid-off loans'}
                  onPress={() => onEvent(LoanScreenEvent.OnTogglePaidOffLoanVisibility)}
                />
              )}
              <IconButton
                icon={Icons.Sort}
                label={stringResource(R.string.reorder)}
                disabled={tabLoans.length < 2}
                onPress={() => onEvent(LoanScreenEvent.OnReOrderModalShow({ show: true }))}
              />
            </>
          }
        />
      }
      fab={
        <Fab
          icon={Icons.Add}
          label={stringResource(R.string.add_loan)}
          extended
          onPress={() => onEvent(LoanScreenEvent.OnAddLoan)}
        />
      }
    >
      <FlatList
        data={loans}
        keyExtractor={(it) => it.loan.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: 120, flexGrow: 1 }}
        ItemSeparatorComponent={() => <View style={{ height: space.s }} />}
        renderItem={({ item }) => (
          <LoanCard
            data={item}
            account={item.loan.accountId != null ? (accountsById.get(item.loan.accountId) ?? null) : null}
            onPress={() => nav.navigateTo(LoanDetailsScreen({ loanId: item.loan.id }))}
          />
        )}
        ListEmptyComponent={
          paidOffHidden ? (
            <EmptyState
              icon={Icons.Hide}
              title="Paid-off loans are hidden"
              message={`${tabLoans.length} completed ${tabLoans.length === 1 ? 'loan' : 'loans'}`}
              action="Show"
              onAction={() => onEvent(LoanScreenEvent.OnTogglePaidOffLoanVisibility)}
            />
          ) : (
            <EmptyState
              icon={Icons.Loans}
              title={stringResource(R.string.no_loans)}
              message={stringResource(R.string.no_loans_description)}
            />
          )
        }
      />

      <ReorderSheet
        visible={state.reorderModalVisible}
        onDismiss={() => onEvent(LoanScreenEvent.OnReOrderModalShow({ show: false }))}
        items={tabLoans}
        keyOf={(it) => it.loan.id}
        renderItem={(it) => (
          <ReorderItemLabel
            iconName={it.loan.icon ?? 'loan'}
            color={it.loan.color}
            title={it.loan.name}
            subtitle={humanReadableType(it.loan)}
          />
        )}
        onReordered={(reorderedList) => onEvent(LoanScreenEvent.OnReordered({ reorderedList }))}
      />

      <LoanEditSheet
        modal={state.loanModalData}
        dateTime={state.dateTime}
        accounts={state.accounts}
        onSetDate={() => onEvent(LoanScreenEvent.OnChangeDate)}
        onSetTime={() => onEvent(LoanScreenEvent.OnChangeTime)}
        onCreateLoan={(createLoanData) => onEvent(LoanScreenEvent.OnLoanCreate({ createLoanData }))}
        onCreateAccount={(accountData) => onEvent(LoanScreenEvent.OnCreateAccount({ accountData }))}
        onDismiss={() => onEvent(LoanScreenEvent.OnLoanModalDismiss)}
      />
    </Screen>
  );
});

/** "You owe" / "You're owed" tiles. Amounts are the VM's preformatted strings; `''` hides a tile. */
function OweSummary({ owe, owed }: { owe: string; owed: string }): ReactNode {
  const { space } = useFern();
  if (owe === '' && owed === '') return null;
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      {owe !== '' && (
        <OweTile label="You owe" value={owe} tone="expense" a11y={stringResource(R.string.you_owe, owe)} />
      )}
      {owed !== '' && (
        <OweTile label="You're owed" value={owed} tone="income" a11y={stringResource(R.string.you_are_owed, owed)} />
      )}
    </View>
  );
}

function OweTile({
  label,
  value,
  tone,
  a11y,
}: {
  label: string;
  value: string;
  tone: 'income' | 'expense';
  a11y: string;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <View
      accessible
      accessibilityLabel={a11y}
      style={{
        flex: 1,
        borderRadius: radius.l,
        padding: space.l,
        gap: space.xs,
        backgroundColor: tone === 'expense' ? colors.expenseSoft : colors.incomeSoft,
      }}
    >
      <FText variant="overline" color={tone}>
        {label}
      </FText>
      <FText variant="amountM" numberOfLines={1}>
        {value}
      </FText>
    </View>
  );
}
