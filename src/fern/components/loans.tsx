/**
 * Loans: `LoanCard` — icon/name/type (borrowed/lent), what is left to pay, "paid / total (n%)" and paid progress.
 *
 * Functional reference: Kotlin `LoansScreen.LoanItem` (`LoanHeader` + `LoanInfo`).
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { LoanType } from '@ivy/features/loans/data/loans';
import { Badge, Card, ColorDot, FText, ItemIcon, MoneyText, ProgressBar, useFern } from '@ivy/fern/ui';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { humanReadableType } from '@ivy/legacy/LoanExt';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import type { DisplayLoan } from '@ivy/features/loans/logic/loanList';

export interface LoanCardProps {
  /** one item of `LoanScreenState.pendingLoans` / `completedLoans` */
  data: DisplayLoan;
  /** the loan's associated account (`loan.accountId`), shown under the name */
  account?: Account | null;
  /** Kotlin: tap → `LoanDetailsScreen({ loanId })` */
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function LoanCard({ data, account, onPress, onLongPress, style }: LoanCardProps): ReactNode {
  const { space } = useFern();
  const loan = data.loan;
  const borrowed = loan.type === LoanType.BORROW;
  const currency = data.currencyCode ?? getDefaultFIATCurrency().currencyCode;
  const leftToPay = data.loanTotalAmount - data.amountPaid;
  return (
    <Card onPress={onPress} onLongPress={onLongPress} accessibilityLabel={loan.name} style={[{ gap: space.m }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon iconName={loan.icon ?? 'loan'} color={loan.color} />
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="h3" numberOfLines={1}>
            {loan.name}
          </FText>
          {account != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <ColorDot color={account.color} size={8} />
              <FText variant="caption" color="textMuted" numberOfLines={1}>
                {account.name}
              </FText>
            </View>
          )}
        </View>
        <Badge label={humanReadableType(loan)} tone={borrowed ? 'expense' : 'income'} size="s" />
      </View>
      <MoneyText amount={leftToPay} currency={currency} size="L" />
      <ProgressBar progress={Math.min(1, data.percentPaid)} tone="income" />
      <FText variant="amountS" color="textMuted" numberOfLines={1}>
        {data.formattedDisplayText}
      </FText>
    </Card>
  );
}
