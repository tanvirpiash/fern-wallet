/**
 * The Home tab's "+" menu (Kotlin `MainBottomBar.TransactionButtons`): add income, expense or transfer
 * (`EditTransactionScreen`) or a planned payment (`EditPlannedScreen`).
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Card, FText, Icons, IconTile, ListGroup, ListRow, Sheet, useFern, type FernIcon } from '@fern/fern/ui';
import { t } from '@fern/core/i18n';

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
  const { space } = useFern();
  return (
    <Card
      tone={kind}
      padding="m"
      onPress={onPress}
      accessibilityLabel={label}
      style={{ flex: 1, minHeight: 112, alignItems: 'center', justifyContent: 'center', gap: space.s }}
    >
      <IconTile icon={icon} tone={kind} size="l" round filled />
      <FText variant="label" align="center" numberOfLines={2}>
        {label}
      </FText>
    </Card>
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
  const { space } = useFern();
  const pick = (action: () => void) => () => {
    onDismiss();
    action();
  };
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title="New transaction" scroll={false}>
      <View style={{ gap: space.l }}>
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <TypeTile kind="income" icon={Icons.Income} label={t('add_income')} onPress={pick(onAddIncome)} />
          <TypeTile kind="expense" icon={Icons.Expense} label={t('add_expense')} onPress={pick(onAddExpense)} />
          <TypeTile kind="transfer" icon={Icons.Transfer} label={t('transfer')} onPress={pick(onAddTransfer)} />
        </View>
        <ListGroup>
          <ListRow
            leading={<IconTile icon={Icons.Planned} tone="accent" />}
            title={t('add_planned_payment')}
            subtitle="Recurring or one-time, paid later"
            chevron
            onPress={pick(onAddPlannedPayment)}
          />
        </ListGroup>
      </View>
    </Sheet>
  );
}
