/**
 * Accounts: `AccountCard` (Accounts tab: balance, base-currency balance, this month's income/expenses) and
 * `AccountRow` (compact row for lists and pickers; takes the legacy or the domain `Account`).
 *
 * Functional reference: Kotlin `AccountsTab.AccountCard`.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { Card, FText, Icon, Icons, ItemIcon, ListRow, MoneyText, useFern } from '@ivy/fern/ui';
import type { AccountData } from '@ivy/legacy/data/model/AccountData';
import { R } from '@ivy/R';
import { accountInfo, type AnyAccount } from './internal';

// ---------------------------------------------------------------- AccountCard

export interface AccountCardProps {
  /** one item of `AccountsState.accountsData` */
  data: AccountData;
  baseCurrency: string;
  /** hide amounts (`hideTotalBalance` / hide-balance setting) */
  hideBalance?: boolean;
  /** Kotlin: tap → `TransactionsScreen(accountId)` */
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Big account card: icon tile in the account color, name (+ "excluded" when not in the total), balance in the
 * account's currency, the base-currency equivalent when it differs, and this month's income / expenses.
 */
export function AccountCard({
  data,
  baseCurrency,
  hideBalance,
  onPress,
  onLongPress,
  style,
}: AccountCardProps): ReactNode {
  const { space } = useFern();
  const account = data.account;
  const currency = account.asset.code;
  const name = account.name.value;
  return (
    <Card onPress={onPress} onLongPress={onLongPress} accessibilityLabel={name} style={[{ gap: space.m }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon iconName={account.icon?.id ?? 'account'} color={account.color.value} />
        <View style={{ flex: 1 }}>
          <FText variant="h3" numberOfLines={1}>
            {name}
          </FText>
          {!account.includeInBalance && (
            <FText variant="caption" color="textMuted">
              {stringResource(R.string.excluded)}
            </FText>
          )}
        </View>
        {onPress && <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />}
      </View>
      <View style={{ gap: space.xxs }}>
        <MoneyText amount={data.balance} currency={currency} size="L" hidden={hideBalance} />
        {currency !== baseCurrency && data.balanceBaseCurrency != null && (
          <MoneyText
            amount={data.balanceBaseCurrency}
            currency={baseCurrency}
            size="S"
            color="textMuted"
            hidden={hideBalance}
          />
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: space.l }}>
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="overline" color="textMuted" numberOfLines={1}>
            {stringResource(R.string.month_income)}
          </FText>
          <MoneyText amount={data.monthlyIncome} currency={currency} kind="income" size="S" hidden={hideBalance} />
        </View>
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="overline" color="textMuted" numberOfLines={1}>
            {stringResource(R.string.month_expenses)}
          </FText>
          <MoneyText amount={data.monthlyExpenses} currency={currency} kind="expense" size="S" hidden={hideBalance} />
        </View>
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------- AccountRow

export interface AccountRowProps {
  /** legacy `Account` (pickers, transactions, loans) or domain `Account` (`AccountData.account`) */
  account: AnyAccount;
  /** balance in the account's currency; omit for no amount */
  balance?: number | null;
  /** the balance in the base currency (shown under it when the currencies differ) */
  balanceBaseCurrency?: number | null;
  /** fallback currency for legacy accounts without one, and the base for `balanceBaseCurrency` */
  baseCurrency: string;
  hideBalance?: boolean;
  /** picker state: tinted background + check */
  selected?: boolean;
  /** default: the currency code (+ "excluded") */
  subtitle?: string | null;
  /** replaces the amount on the right */
  trailing?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Compact account row: icon tile, name, currency, balance (accounts compact mode, pickers, onboarding). */
export function AccountRow({
  account,
  balance,
  balanceBaseCurrency,
  baseCurrency,
  hideBalance,
  selected,
  subtitle,
  trailing,
  onPress,
  onLongPress,
  disabled,
  style,
}: AccountRowProps): ReactNode {
  const { colors, radius } = useFern();
  const info = accountInfo(account);
  const currency = info.currency ?? baseCurrency;
  const sub =
    subtitle !== undefined
      ? subtitle
      : info.includeInBalance
        ? currency
        : `${currency} ${stringResource(R.string.excluded)}`;
  const right =
    trailing ??
    (balance != null ? (
      <View style={{ alignItems: 'flex-end' }}>
        <MoneyText amount={balance} currency={currency} size="M" align="right" hidden={hideBalance} />
        {currency !== baseCurrency && balanceBaseCurrency != null && (
          <MoneyText
            amount={balanceBaseCurrency}
            currency={baseCurrency}
            size="S"
            color="textMuted"
            align="right"
            hidden={hideBalance}
          />
        )}
      </View>
    ) : null);
  return (
    <ListRow
      title={info.name}
      subtitle={sub}
      leading={<ItemIcon iconName={info.icon ?? 'account'} color={info.color} />}
      trailing={
        <>
          {right}
          {selected && <Icon icon={Icons.Check} size={20} color="primary" />}
        </>
      }
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      style={[selected ? { backgroundColor: colors.primarySoft, borderRadius: radius.l } : null, style]}
    />
  );
}
