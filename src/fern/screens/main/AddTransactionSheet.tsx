/**
 * The Home tab's "+" menu (Kotlin `MainBottomBar.TransactionButtons`): add income, expense or transfer
 * (`EditTransactionScreen`) or a planned payment (`EditPlannedScreen`).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { Card, FText, Icon, Icons, ListRow, onColor, Sheet, Tappable, useFern, type FernIcon } from '@ivy/fern/ui';
import { R } from '@ivy/R';

type Kind = 'income' | 'expense' | 'transfer';

function TypeTile({
  kind,
  icon,
  label,
  onPress,
}: {
  kind: Kind;
  icon: FernIcon;
  label: string;
  onPress: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const soft = kind === 'income' ? colors.incomeSoft : kind === 'expense' ? colors.expenseSoft : colors.transferSoft;
  return (
    <Tappable
      onPress={onPress}
      accessibilityLabel={label}
      style={{
        flex: 1,
        minHeight: 112,
        borderRadius: radius.l,
        backgroundColor: soft,
        padding: space.m,
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.s,
      }}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors[kind],
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon icon={icon} size={24} color={onColor(colors[kind])} strokeWidth={2.4} />
      </View>
      <FText variant="label" align="center" numberOfLines={2}>
        {label}
      </FText>
    </Tappable>
  );
}

export function AddTransactionSheet({
  visible,
  onDismiss,
  onAddIncome,
  onAddExpense,
  onAddTransfer,
  onAddPlannedPayment,
}: {
  visible: boolean;
  onDismiss: () => void;
  onAddIncome: () => void;
  onAddExpense: () => void;
  onAddTransfer: () => void;
  onAddPlannedPayment: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const pick = (action: () => void) => () => {
    onDismiss();
    action();
  };
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title="New transaction" scroll={false}>
      <View style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <TypeTile
            kind="income"
            icon={Icons.Income}
            label={stringResource(R.string.add_income)}
            onPress={pick(onAddIncome)}
          />
          <TypeTile
            kind="expense"
            icon={Icons.Expense}
            label={stringResource(R.string.add_expense)}
            onPress={pick(onAddExpense)}
          />
          <TypeTile
            kind="transfer"
            icon={Icons.Transfer}
            label={stringResource(R.string.transfer)}
            onPress={pick(onAddTransfer)}
          />
        </View>
        <Card padding={0} style={{ overflow: 'hidden' }}>
          <ListRow
            leading={
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.s,
                  backgroundColor: colors.accentSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon icon={Icons.Planned} size={20} color="onAccentSoft" />
              </View>
            }
            title={stringResource(R.string.add_planned_payment)}
            subtitle="Recurring or one-time, paid later"
            chevron
            onPress={pick(onAddPlannedPayment)}
          />
        </Card>
      </View>
    </Sheet>
  );
}
