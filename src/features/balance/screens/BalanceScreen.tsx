/**
 * Balance: the wallet balance now, the planned payments of the chosen period, and the balance after them, laid out
 * as "now → planned → after". Period: ‹ › month steps or the `PeriodChooser` (`useBalanceScreen`).
 */
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '@fern/core/i18n';
import { MissingRatesBanner, PeriodChooser } from '@fern/fern/components';
import {
  Card,
  FText,
  Icons,
  IconTile,
  MoneyText,
  PeriodSelector,
  Screen,
  TopBar,
  useFern,
  type FernIcon,
  type IconTileTone,
} from '@fern/fern/ui';
import { toDisplayShort } from '@fern/core/time/period';
import { useBalanceScreen } from '../hooks/useBalanceScreen';

export function BalanceScreen(): ReactNode {
  const state = useBalanceScreen();
  const { space } = useFern();
  const [periodOpen, setPeriodOpen] = useState(false);
  const periodLabel = toDisplayShort(state.period, state.startDayOfMonth);
  const currency = state.baseCurrencyCode;
  const planned = state.plannedPaymentsAmount;

  return (
    <Screen scroll topBar={<TopBar title="Balance" onBack={() => router.back()} backIcon={Icons.Close} />}>
      {/* Kotlin `PeriodSelector`: the ‹ › month steps only exist for month periods */}
      <PeriodSelector
        label={periodLabel}
        showArrows={state.period.month != null}
        onPrevious={state.previousMonth}
        onNext={state.nextMonth}
        onPress={() => setPeriodOpen(true)}
        style={{ marginTop: space.s }}
      />

      <MissingRatesBanner currencies={state.missingCurrencies} style={{ marginTop: space.l }} />

      {/* now */}
      <View style={{ alignItems: 'center', gap: space.xs, paddingTop: space.xxxl, paddingBottom: space.xxl }}>
        <FText variant="overline" color="textMuted">
          {t('current_balance')}
        </FText>
        <MoneyText amount={state.currentBalance} currency={currency} size="XL" align="center" />
      </View>

      {/* now → planned → after */}
      <Card>
        <FlowStep icon={Icons.Wallet} tone="primary" label="Now" connector>
          <MoneyText amount={state.currentBalance} currency={currency} size="M" />
        </FlowStep>
        <FlowStep icon={Icons.Planned} tone="accent" label="Planned payments" caption={periodLabel} connector>
          <MoneyText
            amount={planned}
            currency={currency}
            size="M"
            kind={planned > 0 ? 'income' : planned < 0 ? 'expense' : 'neutral'}
          />
        </FlowStep>
        <FlowStep icon={Icons.ArrowRight} tone="accent" filled label={t('balance_after_payments')} emphasis>
          <MoneyText amount={state.balanceAfterPlannedPayments} currency={currency} size="L" />
        </FlowStep>
      </Card>

      <FText variant="caption" color="textMuted" align="center" style={{ marginTop: space.l }}>
        {planned === 0
          ? 'No planned payments in this period.'
          : planned > 0
            ? 'Planned income is larger than planned expenses.'
            : 'Planned expenses are larger than planned income.'}
      </FText>

      <PeriodChooser
        visible={periodOpen}
        onDismiss={() => setPeriodOpen(false)}
        period={state.period}
        onSelect={state.setPeriod}
      />
    </Screen>
  );
}

/** One step of the vertical "now → planned → after" timeline. */
function FlowStep({
  icon,
  tone,
  filled,
  label,
  caption,
  connector,
  emphasis,
  children,
}: {
  icon: FernIcon;
  tone: IconTileTone;
  /** solid tile (the result step) */
  filled?: boolean;
  label: string;
  caption?: string;
  /** draw the line down to the next step */
  connector?: boolean;
  emphasis?: boolean;
  children: ReactNode;
}): ReactNode {
  const { colors, space } = useFern();
  return (
    <View style={{ flexDirection: 'row', gap: space.m }}>
      <View style={{ alignItems: 'center' }}>
        <IconTile icon={icon} tone={tone} filled={filled} />
        {connector && <View style={{ flex: 1, width: 2, backgroundColor: colors.border, marginVertical: space.xs }} />}
      </View>
      <View style={{ flex: 1, gap: space.xxs, paddingBottom: connector ? space.xl : 0, paddingTop: space.xxs }}>
        <FText variant={emphasis ? 'label' : 'caption'} color={emphasis ? 'text' : 'textMuted'}>
          {label}
        </FText>
        {caption != null && (
          <FText variant="caption" color="textSubtle" numberOfLines={1}>
            {caption}
          </FText>
        )}
        {children}
      </View>
    </View>
  );
}
