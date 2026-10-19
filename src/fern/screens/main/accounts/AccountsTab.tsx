/**
 * Fresh UI (Fern) for Kotlin `AccountsTab()`: total balance (without / with excluded accounts), the account cards
 * (or compact rows when `compactAccountsModeEnabled`) and the reorder sheet. Tapping an account opens its
 * transactions. Logic: `AccountsViewModel` (ported 1:1).
 */
import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { AccountCard, AccountRow, openAccountTransactions, ReorderItemLabel, ReorderSheet } from '@ivy/fern/components';
import {
  Card,
  Divider,
  EmptyState,
  FText,
  IconButton,
  Icons,
  MoneyText,
  Screen,
  SkeletonList,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { AccountsEvent } from '@ivy/accounts/AccountsEvent';
import { AccountsViewModel } from '@ivy/accounts/AccountsViewModel';
import type { AccountData } from '@ivy/legacy/data/model/AccountData';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';

/** Kotlin `toDoubleOrNull() ?: 0.00` */
function toDoubleOrZero(s: string): number {
  const v = s.trim() === '' ? NaN : Number(s);
  return Number.isFinite(v) ? v : 0;
}

function TotalBalanceCard({
  currency,
  total,
  totalWithExcluded,
}: {
  currency: string;
  total: number;
  totalWithExcluded: number;
}): ReactNode {
  const { space } = useFern();
  return (
    <Card tone="soft" style={{ gap: space.m }}>
      <View style={{ gap: space.xs }}>
        <FText variant="overline" color="onPrimarySoft">
          {stringResource(R.string.total_balance)}
        </FText>
        <MoneyText amount={total} currency={currency} size="L" color="onPrimarySoft" />
      </View>
      <Divider />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <FText variant="label" color="onPrimarySoft" style={{ flex: 1 }} numberOfLines={1}>
          {stringResource(R.string.total_balance_excluded)}
        </FText>
        <MoneyText amount={totalWithExcluded} currency={currency} size="S" color="onPrimarySoft" align="right" />
      </View>
    </Card>
  );
}

export const AccountsTab = composable(function AccountsTab({
  onAddAccount,
}: {
  /** opens the new-account sheet (owned by the main screen, like Kotlin) */
  onAddAccount: () => void;
}): ReactNode {
  const viewModel = screenScopedViewModel(AccountsViewModel);
  const state = viewModel.uiState();
  const onEvent = (event: AccountsEvent): void => viewModel.onEvent(event);

  const nav = navigation();
  const { space } = useFern();

  const loaded = state.baseCurrency !== '';
  const hasAccounts = state.accountsData.length > 0;
  const openReorder = (): void => onEvent(AccountsEvent.OnReorderModalVisible({ reorderVisible: true }));

  const renderItem = ({ item }: { item: AccountData }): ReactNode => {
    const open = (): void => openAccountTransactions(nav, item.account.id.value);
    return state.compactAccountsModeEnabled ? (
      <Card padding={0} style={{ overflow: 'hidden' }}>
        <AccountRow
          account={item.account}
          balance={item.balance}
          balanceBaseCurrency={item.balanceBaseCurrency}
          baseCurrency={state.baseCurrency}
          onPress={open}
          onLongPress={openReorder}
        />
      </Card>
    ) : (
      <AccountCard data={item} baseCurrency={state.baseCurrency} onPress={open} onLongPress={openReorder} />
    );
  };

  return (
    <Screen
      padded={false}
      insetBottom={false}
      topBar={
        <TopBar
          large
          title={stringResource(R.string.accounts)}
          actions={
            hasAccounts ? (
              <IconButton icon={Icons.Sort} label={stringResource(R.string.reorder)} onPress={openReorder} />
            ) : null
          }
        />
      }
    >
      <FlatList
        data={state.accountsData}
        keyExtractor={(d) => d.account.id.value}
        renderItem={renderItem}
        ItemSeparatorComponent={() => <View style={{ height: state.compactAccountsModeEnabled ? space.s : space.m }} />}
        ListHeaderComponent={
          loaded && hasAccounts && !state.hideTotalBalance ? (
            <View style={{ paddingBottom: space.xxl }}>
              <TotalBalanceCard
                currency={state.baseCurrency}
                total={toDoubleOrZero(state.totalBalanceWithoutExcluded)}
                totalWithExcluded={toDoubleOrZero(state.totalBalanceWithExcluded)}
              />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              icon={Icons.Accounts}
              title="No accounts yet"
              message="Add your bank accounts, cards and cash to track where your money is."
              action={stringResource(R.string.add_account)}
              onAction={onAddAccount}
            />
          ) : (
            <SkeletonList
              count={3}
              variant="card"
              stats={!state.compactAccountsModeEnabled}
              trailing={state.compactAccountsModeEnabled ? 'amount' : 'none'}
            />
          )
        }
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl }}
      />

      <ReorderSheet
        visible={state.reorderVisible}
        onDismiss={() => onEvent(AccountsEvent.OnReorderModalVisible({ reorderVisible: false }))}
        items={state.accountsData}
        keyOf={(d) => d.account.id.value}
        renderItem={(d) => (
          <ReorderItemLabel
            iconName={d.account.icon?.id ?? 'account'}
            color={d.account.color.value}
            title={d.account.name.value}
            subtitle={d.account.asset.code}
          />
        )}
        onReordered={(reorderedList) => onEvent(AccountsEvent.OnReorder({ reorderedList }))}
      />
    </Screen>
  );
});
