/**
 * Loans: what you owe / are owed, pending vs completed loans (segmented tabs), reorder, and "Add loan"
 * (`LoanEditSheet`). Tapping a loan opens `LoanDetailsScreen` (`useLoansScreen`).
 */
import { router } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { LoanCard, MissingRatesBanner, ReorderItemLabel, ReorderSheet } from '@fern/fern/components';
import {
  Card,
  EmptyState,
  Fab,
  FText,
  IconButton,
  Icons,
  Screen,
  Segmented,
  SkeletonList,
  TopBar,
  useFern,
} from '@fern/fern/ui';
import { t } from '@fern/core/i18n';
import type { Account } from '@fern/features/accounts/data/accounts';
import { Routes } from '@fern/navigation/Screens';
import { LoanTab, useLoansScreen } from '../hooks/useLoansScreen';
import type { DisplayLoan } from '../logic/loanList';
import { LoanEditSheet } from './LoanEditSheet';
import { loanTypeLabel } from './shared';

const TAB_OPTIONS = [
  { value: LoanTab.PENDING, label: 'Pending', icon: Icons.Clock },
  { value: LoanTab.COMPLETED, label: 'Completed', icon: Icons.Success },
] as const;

export function LoansScreen(): ReactNode {
  const state = useLoansScreen();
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
      <MissingRatesBanner currencies={state.missingCurrencies} />
      <Segmented options={TAB_OPTIONS} value={state.selectedTab} onChange={state.setTab} />
    </View>
  );

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={t('loans')}
          onBack={() => router.back()}
          actions={
            <>
              {!pending && (
                <IconButton
                  icon={state.paidOffLoanVisibility ? Icons.Hide : Icons.Show}
                  label={state.paidOffLoanVisibility ? 'Hide paid-off loans' : 'Show paid-off loans'}
                  onPress={state.togglePaidOffLoanVisibility}
                />
              )}
              <IconButton
                icon={Icons.Sort}
                label={t('reorder')}
                disabled={tabLoans.length < 2}
                onPress={() => state.showReorderModal(true)}
              />
            </>
          }
        />
      }
      fab={<Fab icon={Icons.Add} label={t('add_loan')} extended onPress={state.addLoan} />}
    >
      <FlatList
        strictMode
        data={loans}
        keyExtractor={(it) => it.loan.id}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.fabClearance, flexGrow: 1 }}
        ItemSeparatorComponent={() => <View style={{ height: space.s }} />}
        renderItem={({ item }) => (
          <LoanCard
            data={item}
            account={item.loan.accountId != null ? (accountsById.get(item.loan.accountId) ?? null) : null}
            onPress={() => router.push(Routes.loanDetails.href({ loanId: item.loan.id }))}
          />
        )}
        ListEmptyComponent={
          state.loading ? (
            <SkeletonList count={3} variant="card" progress />
          ) : paidOffHidden ? (
            <EmptyState
              icon={Icons.Hide}
              title="Paid-off loans are hidden"
              message={`${tabLoans.length} completed ${tabLoans.length === 1 ? 'loan' : 'loans'}`}
              action="Show"
              onAction={state.togglePaidOffLoanVisibility}
              fill
            />
          ) : (
            <EmptyState icon={Icons.Loans} title={t('no_loans')} message={t('no_loans_description')} fill />
          )
        }
      />

      <ReorderSheet
        visible={state.reorderModalVisible}
        onDismiss={() => state.showReorderModal(false)}
        items={tabLoans}
        keyOf={(it) => it.loan.id}
        renderItem={(it) => (
          <ReorderItemLabel
            iconName={it.loan.icon ?? 'loan'}
            color={it.loan.color}
            title={it.loan.name}
            subtitle={loanTypeLabel(it.loan)}
          />
        )}
        onReordered={state.reorder}
      />

      <LoanEditSheet
        modal={state.loanModalData}
        dateTime={state.dateTime}
        accounts={state.accounts}
        onSetDate={state.changeDate}
        onSetTime={state.changeTime}
        onCreateLoan={state.createLoan}
        onCreateAccount={state.createAccount}
        onDismiss={state.dismissLoanModal}
      />
    </Screen>
  );
}

/** "You owe" / "You're owed" tiles. Amounts are the VM's preformatted strings; `''` hides a tile. */
function OweSummary({ owe, owed }: { owe: string; owed: string }): ReactNode {
  const { space } = useFern();
  if (owe === '' && owed === '') return null;
  return (
    <View style={{ flexDirection: 'row', gap: space.s }}>
      {owe !== '' && <OweTile label="You owe" value={owe} tone="expense" a11y={t('you_owe', owe)} />}
      {owed !== '' && <OweTile label="You're owed" value={owed} tone="income" a11y={t('you_are_owed', owed)} />}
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
  const { space } = useFern();
  return (
    <Card tone={tone} accessible accessibilityLabel={a11y} style={{ flex: 1, gap: space.xs }}>
      <FText variant="overline" color={tone}>
        {label}
      </FText>
      <FText variant="amountM" numberOfLines={1}>
        {value}
      </FText>
    </Card>
  );
}
