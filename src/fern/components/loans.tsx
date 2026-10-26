/**
 * Loans: `LoanCard` — icon/name/type (borrowed/lent), what is left to pay, "paid / total (n%)" and paid progress.
 *
 * Functional reference: Kotlin `LoansScreen.LoanItem` (`LoanHeader` + `LoanInfo`).
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { LoanType } from '@fern/features/loans/data/loans';
import { Badge, Card, ColorDot, FText, ItemIcon, MoneyText, ProgressBar, useFern } from '@fern/fern/ui';
import type { Account } from '@fern/features/accounts/data/accounts';
import { loanRemaining, type DisplayLoan } from '@fern/features/loans/logic/loanList';
import { displaysAsZero, formatAmount } from '@fern/core/money/format';
import { t } from '@fern/core/i18n';
import { defaultFiatCurrencyCode } from '@fern/core/money/currency';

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
  const currency = data.currencyCode ?? defaultFiatCurrencyCode();
  // never "−20.00 left": an overpaid loan shows 0 left and how much it was overpaid
  const { left: leftToPay, overpaid } = loanRemaining(data.loanTotalAmount, data.amountPaid);
  return (
    <Card onPress={onPress} onLongPress={onLongPress} accessibilityLabel={loan.name} style={[{ gap: space.m }, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon iconName={loan.icon ?? 'loan'} color={loan.color} />
        <View style={{ flex: 1, gap: space.xxs }}>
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
        <Badge
          label={borrowed ? t('borrowed_uppercase') : t('lent_uppercase')}
          tone={borrowed ? 'expense' : 'income'}
          size="s"
        />
      </View>
      <MoneyText amount={leftToPay} currency={currency} size="L" />
      {!displaysAsZero(overpaid, currency) && (
        <FText variant="caption" color="accent" numberOfLines={1}>
          {t('overpaid_by', formatAmount(overpaid, currency), currency)}
        </FText>
      )}
      <ProgressBar progress={Math.min(1, data.percentPaid)} tone="income" />
      <FText variant="amountS" color="textMuted" numberOfLines={1}>
        {data.formattedDisplayText}
      </FText>
    </Card>
  );
}
