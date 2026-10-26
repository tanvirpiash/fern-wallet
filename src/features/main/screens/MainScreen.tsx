/**
 * Fresh UI (Fern) for Kotlin `MainScreen(screen)`: the Home / Accounts tab host with the bottom navigation.
 * The center action is "+": on Home it opens the add menu (income / expense / transfer / planned payment), on
 * Accounts it opens the new-account sheet (Kotlin `showAddAccountModal`). On Home the "+" also takes Kotlin's drag
 * shortcuts: up → expense, up-left → income, up-right → transfer. State: `useMainScreen`.
 */
import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ShownContext } from '@fern/core/screenQuery';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { t } from '@fern/core/i18n';
import { AccountEditSheet } from '@fern/fern/components';
import { BottomNav, Icons, useFern } from '@fern/fern/ui';
import { Routes } from '@fern/navigation/Screens';
import { AccountsTab } from '@fern/features/accounts/screens/AccountsTab';
import { HomeTab } from '@fern/features/home/screens/HomeTab';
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
          <TabPane shown={tab === 'home'} duration={motion.fast}>
            <HomeTab />
          </TabPane>
          <TabPane shown={tab === 'accounts'} duration={motion.fast}>
            <AccountsTab onAddAccount={() => s.setAccountSheetVisible(true)} />
          </TabPane>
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

/**
 * One tab, kept mounted while the other is shown (switching rebuilt the whole tab each time): hidden with
 * `display: none`, its queries wait until it shows again (`ShownContext`), and it fades in when shown.
 */
function TabPane({ shown, duration, children }: { shown: boolean; duration: number; children: ReactNode }): ReactNode {
  const opacity = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    opacity.set(shown ? withTiming(1, { duration }) : 0);
  }, [shown, duration, opacity]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <ShownContext value={shown}>
      <Animated.View style={[{ flex: 1 }, !shown && { display: 'none' }, fade]}>{children}</Animated.View>
    </ShownContext>
  );
}
