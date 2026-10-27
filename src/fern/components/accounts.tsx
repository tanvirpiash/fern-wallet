/**
 * Accounts: `AccountCard` (Accounts tab: balance, base-currency balance, this month's income/expenses) and
 * `AccountRow` (compact row for lists and pickers).
 *
 * Functional reference: Kotlin `AccountsTab.AccountCard`.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Card, FText, Icon, Icons, ItemIcon, ListRow, MoneyText, moneySpoken, useFern } from '@fern/fern/ui';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { AccountTabItem } from '@fern/features/accounts/logic/accountsTab';
import { t } from '@fern/core/i18n';

// ---------------------------------------------------------------- AccountCard

export interface AccountCardProps {
  /** one account of the Accounts tab */
  data: AccountTabItem;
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
  const currency = account.currency;
  const name = account.name;
  return (
    <Card onPress={onPress} onLongPress={onLongPress} style={[{ gap: space.m }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon iconName={account.icon ?? 'account'} color={account.color} />
        <View style={{ flex: 1 }}>
          <FText variant="h3" numberOfLines={1}>
            {name}
          </FText>
          {!account.includeInBalance && (
            <FText variant="caption" color="textMuted">
              {t('excluded')}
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
            {t('month_income')}
          </FText>
          <MoneyText amount={data.monthlyIncome} currency={currency} kind="income" size="S" hidden={hideBalance} />
        </View>
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="overline" color="textMuted" numberOfLines={1}>
            {t('month_expenses')}
          </FText>
          <MoneyText amount={data.monthlyExpenses} currency={currency} kind="expense" size="S" hidden={hideBalance} />
        </View>
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------- AccountRow

export interface AccountRowProps {
  account: Account;
  /** balance in the account's currency; omit for no amount */
  balance?: number | null;
  /** the balance in the base currency (shown under it when the currencies differ) */
  balanceBaseCurrency?: number | null;
  /** fallback currency for accounts without one, and the base for `balanceBaseCurrency` */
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
  const currency = account.currency ?? baseCurrency;
  const sub = subtitle !== undefined ? subtitle : account.includeInBalance ? currency : `${currency} ${t('excluded')}`;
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
      title={account.name}
      subtitle={sub}
      leading={<ItemIcon iconName={account.icon ?? 'account'} color={account.color} />}
      trailing={right}
      // the balance is read with the row (Compose can't merge the amount views into it)
      trailingLabel={
        trailing == null && balance != null
          ? [
              moneySpoken(balance, currency, { hidden: hideBalance }),
              ...(currency !== baseCurrency && balanceBaseCurrency != null
                ? [moneySpoken(balanceBaseCurrency, baseCurrency, { hidden: hideBalance })]
                : []),
            ].join(', ')
          : undefined
      }
      selected={selected}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      style={style}
    />
  );
}
