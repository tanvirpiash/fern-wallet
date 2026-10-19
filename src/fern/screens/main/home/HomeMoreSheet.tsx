/**
 * The Home "more" menu (Kotlin `HomeMoreMenu`'s swipe-down panel) as a Fern sheet: transaction search, quick access
 * shortcuts (settings, categories, theme switch, planned payments, budgets, loans, reports, exchange rates, share),
 * the savings goal ("buffer") with its left-to-spend bar, and the open-source link.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Theme } from '@ivy/base/legacy/Theme';
import { stringResource } from '@ivy/compose/resources';
import {
  Card,
  FText,
  Icon,
  Icons,
  ListRow,
  MoneyText,
  ProgressBar,
  SectionHeader,
  Sheet,
  Tappable,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { Constants as LegacyConstants } from '@ivy/legacy/Constants';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { navigation } from '@ivy/navigation/NavigationRoot';
import {
  BudgetScreen,
  CategoriesScreen,
  ExchangeRatesScreen,
  LoansScreen,
  PlannedPaymentsScreen,
  ReportScreen,
  SearchScreen,
  SettingsScreen,
} from '@ivy/navigation/Screens';
import { R } from '@ivy/R';

function themeLabel(theme: Theme): string {
  switch (theme) {
    case Theme.LIGHT:
      return stringResource(R.string.light_mode);
    case Theme.DARK:
      return stringResource(R.string.dark_mode);
    case Theme.AMOLED_DARK:
      return stringResource(R.string.amoled_mode);
    case Theme.AUTO:
      return stringResource(R.string.auto_mode);
  }
}

function themeIcon(theme: Theme): FernIcon {
  switch (theme) {
    case Theme.LIGHT:
      return Icons.Sun;
    case Theme.DARK:
    case Theme.AMOLED_DARK:
      return Icons.Moon;
    case Theme.AUTO:
      return Icons.Palette;
  }
}

function QuickTile({
  icon,
  label,
  onPress,
  highlighted,
}: {
  icon: FernIcon;
  label: string;
  onPress: () => void;
  highlighted?: boolean;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      style={{ width: '33.333%', alignItems: 'center', gap: space.s, paddingVertical: space.s, borderRadius: radius.m }}
    >
      <View
        style={{
          width: 52,
          height: 52,
          borderRadius: radius.m,
          backgroundColor: highlighted ? colors.primarySoft : colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon icon={icon} size={22} color={highlighted ? 'onPrimarySoft' : 'text'} />
      </View>
      <FText variant="caption" align="center" numberOfLines={2} style={{ paddingHorizontal: space.xs }}>
        {label}
      </FText>
    </Tappable>
  );
}

/**
 * Kotlin `BufferBattery`: the fill is `buffer / balance` (1 when the balance is 0); over 25/50/75 % it shifts from
 * green to ochre to red. The text is "left to spend" (balance − buffer) or "buffer exceeded by".
 */
function SavingsGoalCard({
  buffer,
  balance,
  currency,
  hideBalance,
  onPress,
}: {
  buffer: number;
  balance: number;
  currency: string;
  hideBalance: boolean;
  onPress: () => void;
}): ReactNode {
  const { space } = useFern();
  const exceeded = balance < buffer;
  const leftToSpend = balance - buffer;
  const usedPercent = balance !== 0 ? (balance - leftToSpend) / balance : 1;
  const tone = usedPercent <= 0.5 ? 'primary' : usedPercent <= 0.75 ? 'accent' : 'expense';
  return (
    <Card onPress={onPress} accessibilityLabel={stringResource(R.string.edit_savings_goal)} style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Icon icon={Icons.Savings} size={20} color="textMuted" />
        <FText variant="bodyStrong" style={{ flex: 1 }}>
          {stringResource(R.string.savings_goal)}
        </FText>
        <MoneyText amount={buffer} currency={currency} size="M" align="right" />
        <Icon icon={Icons.Edit} size={16} color="textSubtle" />
      </View>
      <ProgressBar progress={Math.min(1, Math.max(0, usedPercent))} tone={tone} height={10} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <Icon icon={exceeded ? Icons.Warning : Icons.Success} size={16} color={exceeded ? 'expense' : 'income'} />
        <FText variant="label" color="textMuted" style={{ flex: 1 }}>
          {exceeded ? stringResource(R.string.buffer_exceeded_by) : stringResource(R.string.left_to_spend)}
        </FText>
        <MoneyText
          amount={Math.abs(leftToSpend)}
          currency={currency}
          size="S"
          kind={exceeded ? 'expense' : 'neutral'}
          showSign={false}
          hidden={hideBalance}
          align="right"
        />
      </View>
    </Card>
  );
}

export function HomeMoreSheet({
  visible,
  onDismiss,
  theme,
  balance,
  buffer,
  currency,
  hideBalance,
  onSwitchTheme,
  onBufferClick,
}: {
  visible: boolean;
  onDismiss: () => void;
  theme: Theme;
  balance: number;
  buffer: number;
  currency: string;
  hideBalance: boolean;
  onSwitchTheme: () => void;
  onBufferClick: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const nav = navigation();
  const root = rootScreen();

  return (
    <Sheet visible={visible} onDismiss={onDismiss}>
      <View style={{ gap: space.xl }}>
        <Tappable
          onPress={() => nav.navigateTo(SearchScreen)}
          scale={false}
          accessibilityLabel={stringResource(R.string.search_transactions)}
          style={{
            height: 48,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceAlt,
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.m,
            paddingHorizontal: space.l,
          }}
        >
          <Icon icon={Icons.Search} size={20} color="textMuted" />
          <FText variant="body" color="textMuted">
            {stringResource(R.string.search_transactions)}
          </FText>
        </Tappable>

        <View>
          <SectionHeader title={stringResource(R.string.quick_access)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.s }}>
            <QuickTile
              icon={Icons.Settings}
              label={stringResource(R.string.settings)}
              onPress={() => nav.navigateTo(SettingsScreen)}
            />
            <QuickTile
              icon={Icons.Categories}
              label={stringResource(R.string.categories)}
              onPress={() => nav.navigateTo(CategoriesScreen)}
            />
            <QuickTile icon={themeIcon(theme)} label={themeLabel(theme)} onPress={onSwitchTheme} highlighted />
            <QuickTile
              icon={Icons.Planned}
              label={stringResource(R.string.planned_payments)}
              onPress={() => nav.navigateTo(PlannedPaymentsScreen)}
            />
            <QuickTile
              icon={Icons.Budget}
              label={stringResource(R.string.budgets)}
              onPress={() => nav.navigateTo(BudgetScreen)}
            />
            <QuickTile
              icon={Icons.Loans}
              label={stringResource(R.string.loans)}
              onPress={() => nav.navigateTo(LoansScreen)}
            />
            <QuickTile
              icon={Icons.BarChart}
              label={stringResource(R.string.reports)}
              onPress={() => nav.navigateTo(ReportScreen)}
            />
            <QuickTile
              icon={Icons.Coins}
              label={stringResource(R.string.exchange_rates)}
              onPress={() => nav.navigateTo(ExchangeRatesScreen)}
            />
            <QuickTile
              icon={Icons.Share}
              label={stringResource(R.string.share_ivy)}
              onPress={() => root.shareIvyWallet()}
            />
          </View>
        </View>

        <SavingsGoalCard
          buffer={buffer}
          balance={balance}
          currency={currency}
          hideBalance={hideBalance}
          onPress={onBufferClick}
        />

        <Card padding={0} style={{ overflow: 'hidden' }}>
          <ListRow
            icon={Icons.Code}
            title={stringResource(R.string.ivy_wallet_open_source)}
            subtitle={LegacyConstants.URL_IVY_WALLET_REPO}
            trailing={<Icon icon={Icons.ExternalLink} size={18} color="textSubtle" />}
            onPress={() => root.openUrlInBrowser(LegacyConstants.URL_IVY_WALLET_REPO)}
          />
        </Card>
      </View>
    </Sheet>
  );
}
