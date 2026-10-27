/**
 * Fresh UI (Fern) for Kotlin `AccountsTab()`: total balance (without / with excluded accounts), the account cards
 * (or compact rows when `compactAccountsModeEnabled`) and the reorder sheet. Tapping an account opens its
 * transactions. State: `useAccountsTab`.
 */
import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { t } from '@fern/core/i18n';
import {
  AccountCard,
  AccountRow,
  MissingRatesBanner,
  openAccountTransactions,
  ReorderItemLabel,
  ReorderSheet,
} from '@fern/fern/components';
import {
  Card,
  Divider,
  EmptyState,
  FText,
  groupPosition,
  GroupedRow,
  IconButton,
  Icons,
  MoneyText,
  Screen,
  SkeletonList,
  TopBar,
  useFern,
} from '@fern/fern/ui';
import type { AccountTabItem } from '../logic/accountsTab';
import { useAccountsTab } from '../hooks/useAccountsTab';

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
          {t('total_balance')}
        </FText>
        <MoneyText amount={total} currency={currency} size="L" color="onPrimarySoft" />
      </View>
      <Divider />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <FText variant="label" color="onPrimarySoft" style={{ flex: 1 }} numberOfLines={1}>
          {t('total_balance_excluded')}
        </FText>
        <MoneyText amount={totalWithExcluded} currency={currency} size="S" color="onPrimarySoft" align="right" />
      </View>
    </Card>
  );
}

export function AccountsTab({
  onAddAccount,
}: {
  /** opens the new-account sheet (owned by the main screen, like Kotlin) */
  onAddAccount: () => void;
}): ReactNode {
  const state = useAccountsTab();

  const { space } = useFern();

  const loaded = state.data != null;
  const hasAccounts = state.accountsData.length > 0;
  const missingCurrencies = state.data?.missingCurrencies ?? [];
  const openReorder = (): void => state.setReorderVisible(true);

  const renderItem = ({ item, index }: { item: AccountTabItem; index: number }): ReactNode => {
    const open = (): void => openAccountTransactions(item.account.id);
    return state.compactAccountsModeEnabled ? (
      <GroupedRow position={groupPosition(index, state.accountsData.length)} dividerInset={space.l + 44 + space.m}>
        <AccountRow
          account={item.account}
          balance={item.balance}
          balanceBaseCurrency={item.balanceBaseCurrency}
          baseCurrency={state.baseCurrency}
          onPress={open}
          onLongPress={openReorder}
        />
      </GroupedRow>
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
          title={t('accounts')}
          actions={hasAccounts ? <IconButton icon={Icons.Sort} label={t('reorder')} onPress={openReorder} /> : null}
        />
      }
    >
      <FlatList
        strictMode
        data={state.accountsData}
        keyExtractor={(d) => d.account.id}
        renderItem={renderItem}
        // compact rows form one card group; account cards stack with the list gap
        ItemSeparatorComponent={
          state.compactAccountsModeEnabled ? undefined : () => <View style={{ height: space.s }} />
        }
        ListHeaderComponent={
          loaded && hasAccounts && (!state.hideTotalBalance || missingCurrencies.length > 0) ? (
            <View style={{ paddingBottom: space.xxl, gap: space.l }}>
              {!state.hideTotalBalance && (
                <TotalBalanceCard
                  currency={state.baseCurrency}
                  total={state.data?.totalBalanceWithoutExcluded ?? 0}
                  totalWithExcluded={state.data?.totalBalanceWithExcluded ?? 0}
                />
              )}
              <MissingRatesBanner currencies={missingCurrencies} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          loaded ? (
            <EmptyState
              icon={Icons.Accounts}
              title="No accounts yet"
              message="Add your bank accounts, cards and cash to track where your money is."
              action={t('add_account')}
              onAction={onAddAccount}
              fill
            />
          ) : (
            <SkeletonList
              count={3}
              variant={state.compactAccountsModeEnabled ? 'row' : 'card'}
              grouped={state.compactAccountsModeEnabled}
              stats={!state.compactAccountsModeEnabled}
              trailing={state.compactAccountsModeEnabled ? 'amount' : 'none'}
            />
          )
        }
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxl, flexGrow: 1 }}
      />

      <ReorderSheet
        visible={state.reorderVisible}
        onDismiss={() => state.setReorderVisible(false)}
        items={state.accountsData}
        keyOf={(d) => d.account.id}
        renderItem={(d) => (
          <ReorderItemLabel
            iconName={d.account.icon ?? 'account'}
            color={d.account.color}
            title={d.account.name}
            subtitle={d.account.currency}
          />
        )}
        onReordered={state.reorder}
      />
    </Screen>
  );
}
