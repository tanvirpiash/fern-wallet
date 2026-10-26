/**
 * Step 0 of deleting an account that has loans (user decision 2026-10-25): pick the account the loans move to. The
 * other accounts are listed in the deleted account's currency first; another currency can be picked, with a note that
 * the amounts aren't converted. Without another account there is nothing to pick and the flow can't go on.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '@fern/core/i18n';
import type { ValidAccount } from '@fern/features/accounts/logic/accounts';
import type { LoanMoveOptions } from '@fern/features/transactions/logic/transactionsActions';
import { AccountRow } from '@fern/fern/components';
import { Banner, Button, FText, Sheet, useFern } from '@fern/fern/ui';

export interface MoveLoansSheetProps {
  visible: boolean;
  onDismiss: () => void;
  options: LoanMoveOptions | null;
  selected: ValidAccount | null;
  onSelect: (account: ValidAccount) => void;
  /** the selected account has another currency */
  otherCurrency: boolean;
  /** on to the delete confirmation */
  onContinue: () => void;
}

export function MoveLoansSheet({
  visible,
  onDismiss,
  options,
  selected,
  onSelect,
  otherCurrency,
  onContinue,
}: MoveLoansSheetProps): ReactNode {
  const { space } = useFern();
  const count = options?.loanCount ?? 0;
  const accounts = options?.accounts ?? [];
  const currency = options?.currency ?? '';
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={count === 1 ? t('move_loan_to') : t('move_loans_to', count)}
      footer={<Button label={t('next')} size="l" fullWidth disabled={selected == null} onPress={onContinue} />}
    >
      <View style={{ gap: space.l }}>
        {accounts.length === 0 ? (
          <Banner
            tone="warning"
            title={t('move_loans_no_other_account_title')}
            message={t('move_loans_no_other_account')}
          />
        ) : (
          <>
            <FText variant="body" color="textMuted">
              {t('move_loans_description')}
            </FText>
            <View style={{ gap: space.xxs }}>
              {accounts.map((it) => (
                <AccountRow
                  key={it.id}
                  account={it}
                  baseCurrency={currency}
                  selected={it.id === selected?.id}
                  onPress={() => onSelect(it)}
                />
              ))}
            </View>
            {otherCurrency && selected != null && (
              <Banner
                tone="warning"
                title={t('move_loans_other_currency_title')}
                message={t('move_loans_other_currency', selected.currency, currency)}
              />
            )}
          </>
        )}
      </View>
    </Sheet>
  );
}
