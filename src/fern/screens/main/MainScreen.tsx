/**
 * Fresh UI (Fern) for Kotlin `MainScreen(screen)`: the Home / Accounts tab host with the bottom navigation.
 * The center action is "+": on Home it opens the add menu (income / expense / transfer / planned payment), on
 * Accounts it opens the new-account sheet (Kotlin `showAddAccountModal`). On Home the "+" also takes Kotlin's drag
 * shortcuts: up → expense, up-left → income, up-right → transfer. Logic: `MainViewModel` (ported 1:1).
 */
import * as Effect from 'effect/Effect';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { screenScopedViewModel } from '@ivy/compose/viewmodel';
import { AccountEditSheet } from '@ivy/fern/components';
import { BottomNav, Icons, useFern } from '@ivy/fern/ui';
import { Constants } from '@ivy/home/Constants';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { MainTab } from '@ivy/legacy/data/model/MainTab';
import { MainViewModel } from '@ivy/main/MainViewModel';
import { useBackHandler } from '@ivy/navigation/routing';
import { Routes } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { AccountsTab } from './accounts/AccountsTab';
import { AddTransactionSheet } from './AddTransactionSheet';
import { useHorizontalSwipe } from './gestures';
import { HomeTab } from './home/HomeTab';

export const MainScreenView = composable(function MainScreenView(): ReactNode {
  const viewModel = screenScopedViewModel(MainViewModel);
  const ivyContext = ivyWalletCtx();
  const { colors, motion } = useFern();

  LaunchedEffect([], () => Effect.sync(() => viewModel.start()));
  useBackHandler(() => viewModel.onBackPressed());

  const currency = viewModel.currency.value ?? '';
  const tab = ivyContext.mainTab;

  const [addMenuVisible, setAddMenuVisible] = useState(false);
  const [accountSheetVisible, setAccountSheetVisible] = useState(false);

  const addTransaction = (type: TransactionType): void =>
    router.push(Routes.editTransaction.href({ initialTransactionId: null, type }));

  // Kotlin: swiping either way on a tab switches to the other tab
  const tabSwipe = useHorizontalSwipe(Constants.SWIPE_HORIZONTAL_THRESHOLD, () =>
    viewModel.selectTab(ivyContext.mainTab === MainTab.HOME ? MainTab.ACCOUNTS : MainTab.HOME),
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <GestureDetector gesture={tabSwipe}>
        <View style={{ flex: 1 }} collapsable={false}>
          <Animated.View key={tab} entering={FadeIn.duration(motion.fast)} style={{ flex: 1 }}>
            {tab === MainTab.HOME ? <HomeTab /> : <AccountsTab onAddAccount={() => setAccountSheetVisible(true)} />}
          </Animated.View>
        </View>
      </GestureDetector>

      <BottomNav<MainTab>
        items={[
          { key: MainTab.HOME, label: stringResource(R.string.home), icon: Icons.Home },
          { key: MainTab.ACCOUNTS, label: stringResource(R.string.accounts), icon: Icons.Accounts },
        ]}
        selected={tab}
        onSelect={(t) => viewModel.selectTab(t)}
        centerAction={{
          icon: Icons.Add,
          label: tab === MainTab.HOME ? 'Add transaction' : stringResource(R.string.add_account),
          onPress: () => (tab === MainTab.HOME ? setAddMenuVisible(true) : setAccountSheetVisible(true)),
          // Kotlin: dragging the Home FAB up adds an expense, up-left an income, up-right a transfer
          onSwipeUp: tab === MainTab.HOME ? () => addTransaction(TransactionType.EXPENSE) : undefined,
          onSwipeUpLeft: tab === MainTab.HOME ? () => addTransaction(TransactionType.INCOME) : undefined,
          onSwipeUpRight: tab === MainTab.HOME ? () => addTransaction(TransactionType.TRANSFER) : undefined,
        }}
      />

      <AddTransactionSheet
        visible={addMenuVisible}
        onDismiss={() => setAddMenuVisible(false)}
        onAddIncome={() => addTransaction(TransactionType.INCOME)}
        onAddExpense={() => addTransaction(TransactionType.EXPENSE)}
        onAddTransfer={() => addTransaction(TransactionType.TRANSFER)}
        onAddPlannedPayment={() =>
          router.push(Routes.editPlanned.href({ type: TransactionType.EXPENSE, plannedPaymentRuleId: null }))
        }
      />

      <AccountEditSheet
        visible={accountSheetVisible}
        onDismiss={() => setAccountSheetVisible(false)}
        account={null}
        baseCurrency={currency}
        balance={0}
        onCreate={(data) => viewModel.createAccount(data)}
      />
    </View>
  );
});
