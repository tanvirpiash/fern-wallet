/**
 * Loans: `LoanCard` — icon/name/type (borrowed/lent), what is left to pay, "paid / total (n%)" and paid progress.
 *
 * Functional reference: Kotlin `LoansScreen.LoanItem` (`LoanHeader` + `LoanInfo`).
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { LoanType } from '@ivy/data/model/LoanType';
import { Card, ColorDot, FText, ItemIcon, MoneyText, ProgressBar, useFern } from '@ivy/fern/ui';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { humanReadableType } from '@ivy/legacy/LoanExt';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import type { DisplayLoan } from '@ivy/loans/loan/data/DisplayLoan';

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
  const { colors, radius, space } = useFern();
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
        <View
          style={{
            paddingHorizontal: space.s,
            paddingVertical: space.xxs,
            borderRadius: radius.pill,
            backgroundColor: borrowed ? colors.expenseSoft : colors.incomeSoft,
          }}
        >
          <FText variant="overline" color={borrowed ? 'expense' : 'income'}>
            {humanReadableType(loan)}
          </FText>
        </View>
      </View>
      <MoneyText amount={leftToPay} currency={currency} size="L" />
      <ProgressBar progress={Math.min(1, data.percentPaid)} tone="income" />
      <FText variant="amountS" color="textMuted" numberOfLines={1}>
        {data.formattedDisplayText}
      </FText>
    </Card>
  );
}
