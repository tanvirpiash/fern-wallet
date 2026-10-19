// UI: Fresh UI (Fern). Header of the account / category detail screen (Kotlin `Header`, `Item`, `BalanceRow`,
// `IncomeExpensesCards`, `PeriodSelector`) — same data and actions, new layout.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import {
  Button,
  Card,
  Chip,
  FText,
  Icon,
  Icons,
  ItemIcon,
  MoneyText,
  PeriodSelector,
  Tappable,
  useFern,
} from '@ivy/fern/ui';
import { Constants } from '@ivy/legacy/Constants';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { balancePrefix } from '@ivy/legacy/utils/WalletUtil';
import { R } from '@ivy/R';

export interface ItemHeaderProps {
  account: Account | null;
  category: Category | null;
  /** "Unspecified" category screen */
  unspecified: boolean;
  currency: string;
  baseCurrency: string;
  balance: number;
  balanceBaseCurrency: number | null;
  income: number;
  expenses: number;
  incomeCount: number;
  expenseCount: number;
  periodLabel: string;
  /** Kotlin ignored period changes when the screen was opened with a fixed transaction list (Reports) */
  periodLocked: boolean;
  onEditItem: () => void;
  onBalancePress?: () => void;
  onIncomePress?: () => void;
  onExpensePress?: () => void;
  onAddTransaction: (type: TransactionType) => void;
  onPreviousPeriod: () => void;
  onNextPeriod: () => void;
  onChoosePeriod: () => void;
}

export function ItemHeader(p: ItemHeaderProps): ReactNode {
  const { space, radius } = useFern();
  const { account, category } = p;

  const name = account?.name ?? category?.name?.value ?? (p.unspecified ? Constants.CATEGORY_UNSPECIFIED_NAME : '');
  const iconName = account?.icon ?? category?.icon?.id ?? null;
  const color = account?.color ?? category?.color?.value ?? null;

  // Kotlin `balancePrefix` is only used for categories.
  const prefix = category != null ? balancePrefix(p.income, p.expenses) : null;
  const balanceKind = prefix === '+' ? 'income' : prefix === '-' ? 'expense' : 'neutral';

  return (
    <View style={{ gap: space.l, paddingTop: space.xs, paddingBottom: space.s }}>
      <Card padding="xl" style={{ gap: space.l }}>
        <Tappable
          onPress={account != null || category != null ? p.onEditItem : undefined}
          disabled={account == null && category == null}
          scale={false}
          accessibilityLabel={name}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, borderRadius: radius.m }}
        >
          <ItemIcon
            iconName={iconName}
            color={color}
            size="l"
            fallback={account != null ? Icons.Wallet : Icons.Categories}
          />
          <View style={{ flex: 1, gap: space.xs }}>
            <FText variant="h2" numberOfLines={2}>
              {name}
            </FText>
            {account != null && !account.includeInBalance && (
              <FText variant="caption" color="textMuted">
                {stringResource(R.string.excluded)}
              </FText>
            )}
          </View>
        </Tappable>

        <Tappable
          onPress={p.onBalancePress}
          disabled={p.onBalancePress == null}
          scale={false}
          accessibilityLabel={account != null ? stringResource(R.string.adjust_balance) : undefined}
          style={{ gap: space.xs, borderRadius: radius.m }}
        >
          <MoneyText amount={p.balance} currency={p.currency} size="XL" kind={balanceKind} colored={false} />
          {p.currency !== p.baseCurrency && p.balanceBaseCurrency != null && (
            <MoneyText
              amount={p.balanceBaseCurrency}
              currency={p.baseCurrency}
              size="M"
              kind={balanceKind}
              colored={false}
              color="textMuted"
            />
          )}
        </Tappable>
      </Card>

      <View style={{ flexDirection: 'row', gap: space.m }}>
        <StatCard
          type={TransactionType.INCOME}
          title={stringResource(R.string.income_uppercase)}
          amount={p.income}
          count={p.incomeCount}
          currency={p.currency}
          addLabel={stringResource(R.string.add_income)}
          onPress={p.onIncomePress}
          onAdd={() => p.onAddTransaction(TransactionType.INCOME)}
        />
        <StatCard
          type={TransactionType.EXPENSE}
          title={stringResource(R.string.expenses_uppercase)}
          amount={p.expenses}
          count={p.expenseCount}
          currency={p.currency}
          addLabel={stringResource(R.string.add_expense)}
          onPress={p.onExpensePress}
          onAdd={() => p.onAddTransaction(TransactionType.EXPENSE)}
        />
      </View>

      {p.periodLocked ? (
        <Chip
          label={p.periodLabel}
          leading={<Icon icon={Icons.Calendar} size={16} color="textMuted" />}
          style={{ alignSelf: 'center' }}
        />
      ) : (
        <PeriodSelector
          label={p.periodLabel}
          onPrevious={p.onPreviousPeriod}
          onNext={p.onNextPeriod}
          onPress={p.onChoosePeriod}
        />
      )}
    </View>
  );
}

function StatCard({
  type,
  title,
  amount,
  count,
  currency,
  addLabel,
  onPress,
  onAdd,
}: {
  type: TransactionType;
  title: string;
  amount: number;
  count: number;
  currency: string;
  addLabel: string;
  onPress?: () => void;
  onAdd: () => void;
}): ReactNode {
  const { space, radius, colors } = useFern();
  const income = type === TransactionType.INCOME;
  return (
    <Card padding="l" onPress={onPress} style={{ flex: 1, gap: space.m }} accessibilityLabel={title}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: radius.s,
            backgroundColor: income ? colors.incomeSoft : colors.expenseSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={income ? Icons.Income : Icons.Expense} size={16} color={income ? 'income' : 'expense'} />
        </View>
        <FText variant="overline" color="textMuted" numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </FText>
      </View>
      <View style={{ gap: space.xxs }}>
        <MoneyText amount={amount} currency={currency} size="L" kind={income ? 'income' : 'expense'} showSign={false} />
        <FText variant="caption" color="textMuted">
          {`${count} ${stringResource(R.string.transactions)}`}
        </FText>
      </View>
      <Button label={addLabel} icon={Icons.Add} variant="tonal" size="s" onPress={onAdd} fullWidth />
    </Card>
  );
}
