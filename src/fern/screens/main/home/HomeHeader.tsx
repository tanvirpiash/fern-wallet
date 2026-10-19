/**
 * Home header pieces (Kotlin `HomeHeader` + `CashFlowInfo`):
 * - `HomeTopBar`: fixed bar with the greeting (or the compact balance once the list scrolls, Kotlin `expanded`)
 *   and the more-menu button. Swiping down on it opens the more menu, like Kotlin.
 * - `HomeSummary`: list header with the balance, the period selector, the period's income / expenses and cashflow.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stringResource } from '@ivy/compose/resources';
import {
  Card,
  FText,
  Icon,
  IconButton,
  Icons,
  MoneyText,
  PeriodSelector,
  Tappable,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { Constants } from '@ivy/home/Constants';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';
import { useSwipeDown } from '../gestures';

export function HomeTopBar({
  expanded,
  name,
  balance,
  currency,
  hideBalance,
  onBalancePress,
  onOpenMoreMenu,
}: {
  expanded: boolean;
  name: string;
  balance: number;
  currency: string;
  hideBalance: boolean;
  onBalancePress: () => void;
  onOpenMoreMenu: () => void;
}): ReactNode {
  const { colors, space, motion } = useFern();
  const insets = useSafeAreaInsets();
  const swipeDown = useSwipeDown(Constants.SWIPE_DOWN_THRESHOLD_OPEN_MORE_MENU, onOpenMoreMenu);
  const greeting = name.trim() !== '' ? stringResource(R.string.hi_name, name) : stringResource(R.string.hi);
  return (
    <GestureDetector gesture={swipeDown}>
      <View
        collapsable={false}
        style={{
          paddingTop: insets.top,
          backgroundColor: colors.bg,
          borderBottomWidth: expanded ? 0 : 1,
          borderBottomColor: colors.border,
        }}
      >
        <View
          style={{
            height: 60,
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: space.gutter,
            paddingRight: space.s,
            gap: space.s,
          }}
        >
          <View style={{ flex: 1 }}>
            {expanded ? (
              <Animated.View key="greeting" entering={FadeIn.duration(motion.fast)}>
                <FText variant="h2" numberOfLines={1}>
                  {greeting}
                </FText>
              </Animated.View>
            ) : (
              <Animated.View key="balance" entering={FadeIn.duration(motion.fast)}>
                <Tappable
                  onPress={onBalancePress}
                  scale={false}
                  accessibilityLabel="Balance"
                  style={{ alignSelf: 'flex-start', paddingVertical: space.xs }}
                >
                  <MoneyText amount={balance} currency={currency} size="L" hidden={hideBalance} compact />
                </Tappable>
              </Animated.View>
            )}
          </View>
          <IconButton icon={Icons.ChevronDown} label="More" variant="tonal" size={40} onPress={onOpenMoreMenu} />
        </View>
      </View>
    </GestureDetector>
  );
}

function FlowCard({
  kind,
  icon,
  label,
  amount,
  currency,
  hidden,
  onPress,
}: {
  kind: 'income' | 'expense';
  icon: FernIcon;
  label: string;
  amount: number;
  currency: string;
  hidden: boolean;
  onPress: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Card onPress={onPress} accessibilityLabel={label} padding="m" style={{ flex: 1, gap: space.s }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: radius.xs,
            backgroundColor: kind === 'income' ? colors.incomeSoft : colors.expenseSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={icon} size={16} color={kind} strokeWidth={2.4} />
        </View>
        <FText variant="label" color="textMuted" numberOfLines={1} style={{ flex: 1 }}>
          {label}
        </FText>
      </View>
      <MoneyText amount={amount} currency={currency} kind={kind} size="M" showSign={false} hidden={hidden} compact />
    </Card>
  );
}

export function HomeSummary({
  balance,
  currency,
  hideBalance,
  hideIncome,
  income,
  expenses,
  periodLabel,
  onBalancePress,
  onIncomePress,
  onExpensesPress,
  onPreviousPeriod,
  onNextPeriod,
  onChoosePeriod,
}: {
  balance: number;
  currency: string;
  hideBalance: boolean;
  hideIncome: boolean;
  income: number;
  expenses: number;
  periodLabel: string;
  onBalancePress: () => void;
  onIncomePress: () => void;
  onExpensesPress: () => void;
  onPreviousPeriod: () => void;
  onNextPeriod: () => void;
  onChoosePeriod: () => void;
}): ReactNode {
  const { space } = useFern();
  const cashflow = income - expenses;
  return (
    <View style={{ gap: space.l, paddingTop: space.s, paddingBottom: space.xl }}>
      <Tappable
        onPress={onBalancePress}
        scale={false}
        accessibilityLabel={hideBalance ? 'Show balance' : 'Open balance'}
        style={{ alignItems: 'center', gap: space.xs, paddingVertical: space.s }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <FText variant="overline" color="textMuted">
            Balance
          </FText>
          {hideBalance && <Icon icon={Icons.Show} size={14} color="textMuted" />}
        </View>
        <MoneyText amount={balance} currency={currency} size="XL" hidden={hideBalance} align="center" compact />
      </Tappable>

      <PeriodSelector
        label={periodLabel}
        onPrevious={onPreviousPeriod}
        onNext={onNextPeriod}
        onPress={onChoosePeriod}
      />

      <View style={{ flexDirection: 'row', gap: space.s }}>
        <FlowCard
          kind="income"
          icon={Icons.Income}
          label={stringResource(R.string.income)}
          amount={income}
          currency={currency}
          hidden={hideIncome}
          onPress={onIncomePress}
        />
        <FlowCard
          kind="expense"
          icon={Icons.Expense}
          label={stringResource(R.string.expenses)}
          amount={expenses}
          currency={currency}
          hidden={false}
          onPress={onExpensesPress}
        />
      </View>

      {cashflow !== 0 && !hideBalance && !hideIncome && (
        <FText variant="label" color={cashflow < 0 ? 'textMuted' : 'income'} tabular align="center">
          {stringResource(R.string.cashflow, cashflow > 0 ? '+' : '', format(cashflow, currency), currency)}
        </FText>
      )}
    </View>
  );
}
