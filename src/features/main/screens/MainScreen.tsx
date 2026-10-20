/**
 * Fresh UI (Fern) for Kotlin `MainScreen(screen)`: the Home / Accounts tab host with the bottom navigation.
 * The center action is "+": on Home it opens the add menu (income / expense / transfer / planned payment), on
 * Accounts it opens the new-account sheet (Kotlin `showAddAccountModal`). On Home the "+" also takes Kotlin's drag
 * shortcuts: up → expense, up-left → income, up-right → transfer. State: `useMainScreen`.
 */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { t } from '@ivy/core/i18n';
import { AccountEditSheet } from '@ivy/fern/components';
import { BottomNav, Icons, useFern } from '@ivy/fern/ui';
import { Routes } from '@ivy/navigation/Screens';
import { AccountsTab } from '@ivy/features/accounts/screens/AccountsTab';
import { HomeTab } from '@ivy/features/home/screens/HomeTab';
import { useMainScreen } from '../hooks/useMainScreen';
import type { MainTab } from '../hooks/useMainTab';
import { AddTransactionSheet } from './AddTransactionSheet';
import { SWIPE_HORIZONTAL_THRESHOLD, useHorizontalSwipe } from './gestures';

const addTransaction = (type: TransactionType): void =>
  router.push(Routes.editTransaction.href({ initialTransactionId: null, type }));

export function MainScreen(): ReactNode {
  const s = useMainScreen();
  const { colors, motion } = useFern();
  const { tab } = s;

  // Kotlin: swiping either way on a tab switches to the other tab
  const tabSwipe = useHorizontalSwipe(SWIPE_HORIZONTAL_THRESHOLD, s.toggleTab);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <GestureDetector gesture={tabSwipe}>
        <View style={{ flex: 1 }} collapsable={false}>
          <Animated.View key={tab} entering={FadeIn.duration(motion.fast)} style={{ flex: 1 }}>
            {tab === 'home' ? <HomeTab /> : <AccountsTab onAddAccount={() => s.setAccountSheetVisible(true)} />}
          </Animated.View>
        </View>
      </GestureDetector>

      <BottomNav<MainTab>
        items={[
          { key: 'home', label: t('home'), icon: Icons.Home },
          { key: 'accounts', label: t('accounts'), icon: Icons.Accounts },
        ]}
        selected={tab}
        onSelect={s.selectTab}
        centerAction={{
          icon: Icons.Add,
          label: tab === 'home' ? 'Add transaction' : t('add_account'),
          onPress: () => (tab === 'home' ? s.setAddMenuVisible(true) : s.setAccountSheetVisible(true)),
          // Kotlin: dragging the Home FAB up adds an expense, up-left an income, up-right a transfer
          onSwipeUp: tab === 'home' ? () => addTransaction(TransactionType.EXPENSE) : undefined,
          onSwipeUpLeft: tab === 'home' ? () => addTransaction(TransactionType.INCOME) : undefined,
          onSwipeUpRight: tab === 'home' ? () => addTransaction(TransactionType.TRANSFER) : undefined,
        }}
      />

      <AddTransactionSheet
        visible={s.addMenuVisible}
        onDismiss={() => s.setAddMenuVisible(false)}
        onAddIncome={() => addTransaction(TransactionType.INCOME)}
        onAddExpense={() => addTransaction(TransactionType.EXPENSE)}
        onAddTransfer={() => addTransaction(TransactionType.TRANSFER)}
        onAddPlannedPayment={() =>
          router.push(Routes.editPlanned.href({ type: TransactionType.EXPENSE, plannedPaymentRuleId: null }))
        }
      />

      <AccountEditSheet
        visible={s.accountSheetVisible}
        onDismiss={() => s.setAccountSheetVisible(false)}
        account={null}
        baseCurrency={s.currency}
        balance={0}
        onCreate={s.createAccount}
      />
    </View>
  );
}
