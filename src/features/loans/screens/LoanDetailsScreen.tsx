/**
 * Loan details: a header card (name, type, total, paid progress, interest, account), the records list with the
 * starting record, "Add record" (FAB), edit (`LoanEditSheet`), record add/edit (`LoanRecordSheet`), delete behind a
 * `Dialog`, and the blocking "recalculating" overlay (`useLoanDetailsScreen`).
 */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { openAccountTransactions, timeServices } from '@ivy/fern/components';
import {
  Badge,
  Card,
  ColorDot,
  Dialog,
  EmptyState,
  Fab,
  FText,
  Icon,
  IconButton,
  Icons,
  ItemIcon,
  MoneyText,
  ProgressBar,
  ProgressDialog,
  Screen,
  SectionHeader,
  Skeleton,
  Tappable,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { t } from '@ivy/core/i18n';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import type { LoanDetailsScreen as LoanDetailsScreenType } from '@ivy/navigation/Screens';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { LoanType, type Loan } from '../data/loans';
import { useLoanDetailsScreen } from '../hooks/useLoanDetailsScreen';
import type { DisplayLoanRecord } from '../logic/loanDetails';
import { LoanEditSheet } from './LoanEditSheet';
import { LoanRecordSheet } from './LoanRecordSheet';
import { initialRecordKind, loanTypeLabel, recordKind } from './shared';

export function LoanDetailsScreen({ screen }: { screen: LoanDetailsScreenType }): ReactNode {
  const state = useLoanDetailsScreen(screen.loanId);
  const { space } = useFern();
  const loan = state.loan;

  const header =
    loan != null ? (
      <View style={{ paddingBottom: space.s }}>
        <LoanHeaderCard
          loan={loan}
          currency={state.baseCurrency}
          loanTotalAmount={state.loanTotalAmount}
          amountPaid={state.amountPaid}
          interestPaid={state.loanAmountPaid}
          account={state.selectedLoanAccount}
          onAmountClick={state.onAmountClick}
          onAccountClick={(a) => openAccountTransactions(a.id)}
        />
        <SectionHeader title="Records" />
      </View>
    ) : (
      <View style={{ gap: space.m }}>
        <Skeleton height={260} radius={20} />
        <Skeleton height={88} radius={20} />
        <Skeleton height={88} radius={20} />
      </View>
    );

  const footer =
    loan != null ? (
      <View style={{ gap: space.s, paddingTop: state.displayLoanRecords.length > 0 ? space.s : 0 }}>
        {state.displayLoanRecords.length === 0 && (
          <EmptyState
            icon={Icons.Receipt}
            title={t('no_records')}
            message={t('no_records_for_the_loan')}
            style={{ paddingVertical: space.xxl }}
          />
        )}
        <InitialRecordRow loan={loan} currency={state.baseCurrency} />
      </View>
    ) : null;

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={loan?.name ?? ''}
          onBack={() => router.back()}
          actions={
            loan != null ? (
              <>
                <IconButton icon={Icons.Edit} label={t('edit_loan')} onPress={state.onEditLoanClick} />
                <IconButton icon={Icons.Delete} label={t('delete')} onPress={() => state.showDeleteModal(true)} />
              </>
            ) : undefined
          }
        />
      }
      fab={
        loan != null ? <Fab icon={Icons.Add} label={t('add_record')} extended onPress={state.onAddRecord} /> : undefined
      }
    >
      <FlatList
        data={loan != null ? state.displayLoanRecords : []}
        keyExtractor={(it) => it.loanRecord.id}
        ListHeaderComponent={header}
        ListFooterComponent={footer ?? undefined}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.s, paddingBottom: 120 }}
        ItemSeparatorComponent={() => <View style={{ height: space.s }} />}
        renderItem={({ item }) =>
          loan != null ? (
            <LoanRecordRow
              loan={loan}
              record={item}
              onPress={() => state.onClickLoanRecord(item)}
              onAccountClick={(a) => openAccountTransactions(a.id)}
            />
          ) : null
        }
      />

      <LoanEditSheet
        modal={state.loanModalData}
        dateTime={state.dateTime}
        accounts={state.accounts}
        onSetDate={state.changeLoanDate}
        onSetTime={state.changeLoanTime}
        onEditLoan={state.editLoan}
        onCreateAccount={state.createAccount}
        onPerformCalculations={state.performCalculation}
        onDismiss={state.dismissLoanModal}
      />

      <LoanRecordSheet
        modal={state.loanRecordModalData}
        dateTime={state.dateTime}
        accounts={state.accounts}
        onSetDate={state.changeRecordDate}
        onSetTime={state.changeRecordTime}
        onCreate={state.createLoanRecord}
        onEdit={state.editLoanRecord}
        onDelete={state.deleteLoanRecord}
        onCreateAccount={state.createAccount}
        onDismiss={state.dismissLoanRecordModal}
      />

      <Dialog
        visible={state.isDeleteModalVisible}
        onDismiss={() => state.showDeleteModal(false)}
        title={t('confirm_deletion')}
        message={t('loan_confirm_deletion_description')}
        confirmLabel={t('delete')}
        destructive
        onConfirm={state.deleteLoan}
      />

      <ProgressDialog
        visible={state.waitModalVisible}
        title={t('confirm_account_change')}
        message={t('confirm_account_loan_change')}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------- header

function percentOf(part: number, total: number): number {
  const p = part / total;
  return Number.isFinite(p) ? p : 0;
}

function LoanHeaderCard({
  loan,
  currency,
  loanTotalAmount,
  amountPaid,
  interestPaid,
  account,
  onAmountClick,
  onAccountClick,
}: {
  loan: Loan;
  currency: string;
  loanTotalAmount: number;
  amountPaid: number;
  interestPaid: number;
  account: Account | null;
  onAmountClick: () => void;
  onAccountClick: (account: Account) => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const { formatter } = timeServices();
  const borrowed = loan.type === LoanType.BORROW;
  const percentPaid = percentOf(amountPaid, loanTotalAmount);
  const interestPercent = percentOf(interestPaid, loanTotalAmount);
  const leftToPay = loanTotalAmount - amountPaid;
  const currencyName = IvyCurrency.fromCode(currency)?.name ?? '';

  return (
    <Card padding="xl" style={{ gap: space.l }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon iconName={loan.icon ?? 'loan'} color={loan.color} size="l" />
        <View style={{ flex: 1, gap: space.xs }}>
          <FText variant="h2" numberOfLines={2}>
            {loan.name}
          </FText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s, flexWrap: 'wrap' }}>
            <Badge label={loanTypeLabel(loan)} tone={borrowed ? 'expense' : 'income'} size="s" />
            {loan.dateTime != null && (
              <FText variant="caption" color="textMuted">
                {formatter.format(loan.dateTime, TimeFormatter.Style.DateOnly({ includeWeekDay: false }))}
              </FText>
            )}
          </View>
        </View>
      </View>

      <Tappable
        onPress={onAmountClick}
        scale={false}
        accessibilityLabel={`Loan amount ${format(loanTotalAmount, currency)} ${currency}`}
        style={{ borderRadius: radius.m, gap: space.xxs, alignSelf: 'flex-start' }}
      >
        <FText variant="overline" color="textMuted">
          Total
        </FText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <MoneyText amount={loanTotalAmount} currency={currency} size="XL" />
          <Icon icon={Icons.Edit} size={16} color="textSubtle" />
        </View>
        {currencyName !== '' && (
          <FText variant="caption" color="textMuted">
            {currencyName}
          </FText>
        )}
      </Tappable>

      <View style={{ gap: space.s }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <FText variant="label" color="textMuted">
            {t('paid')}
          </FText>
          <FText variant="amountS" color="textMuted">
            {`${format(amountPaid, currency)} / ${format(loanTotalAmount, currency)}`}
          </FText>
        </View>
        <ProgressBar progress={Math.min(1, percentPaid)} tone="income" height={10} />
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s }}>
          <FText variant="amountM">{`${format(percentPaid * 100, 2)}%`}</FText>
          <FText variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
            {t('left_to_pay', format(leftToPay, currency), currency)}
          </FText>
        </View>
      </View>

      {interestPaid !== 0 && (
        <View style={{ gap: space.s, paddingTop: space.l, borderTopWidth: 1, borderTopColor: colors.border }}>
          <FText variant="label" color="textMuted">
            {t('loan_interest')}
          </FText>
          <ProgressBar progress={Math.min(1, interestPercent)} tone="accent" height={10} />
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s }}>
            <FText variant="amountM">{`${format(interestPercent * 100, 2)}%`}</FText>
            <FText variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
              {t('interest_paid', format(interestPaid, currency), currency)}
            </FText>
          </View>
        </View>
      )}

      {account != null && (
        <Tappable
          onPress={() => onAccountClick(account)}
          accessibilityLabel={`${t('account')} ${account.name}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.m,
            minHeight: 52,
            paddingHorizontal: space.m,
            borderRadius: radius.m,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <ItemIcon iconName={account.icon ?? 'account'} color={account.color} size="s" />
          <View style={{ flex: 1 }}>
            <FText variant="caption" color="textMuted">
              {t('associated_account')}
            </FText>
            <FText variant="bodyStrong" numberOfLines={1}>
              {account.name}
            </FText>
          </View>
          <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />
        </Tappable>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- records

function KindTile({ kind }: { kind: 'income' | 'expense' | 'transfer' | 'neutral' }): ReactNode {
  const { colors, radius } = useFern();
  const income = kind === 'income';
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: radius.s,
        backgroundColor: income ? colors.incomeSoft : colors.expenseSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon icon={income ? Icons.Income : Icons.Expense} size={20} color={income ? 'income' : 'expense'} />
    </View>
  );
}

function LoanRecordRow({
  loan,
  record,
  onPress,
  onAccountClick,
}: {
  loan: Loan;
  record: DisplayLoanRecord;
  onPress: () => void;
  onAccountClick: (account: Account) => void;
}): ReactNode {
  const { space } = useFern();
  const { formatter } = timeServices();
  const r = record.loanRecord;
  const kind = recordKind(loan, r);
  const account = record.account;
  const note = r.note != null && r.note.trim() !== '' ? r.note : null;
  return (
    <Card onPress={onPress} accessibilityLabel={note ?? 'Loan record'} style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <KindTile kind={kind} />
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="bodyStrong" numberOfLines={2}>
            {note ?? (kind === 'income' ? 'Money in' : 'Money out')}
          </FText>
          <FText variant="caption" color="textMuted" numberOfLines={1}>
            {formatter.formatLocal(r.dateTime, TimeFormatter.Style.DateAndTime({ includeWeekDay: true }))}
          </FText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <MoneyText amount={r.amount} currency={record.loanRecordCurrencyCode} kind={kind} align="right" />
          {r.convertedAmount != null && (
            <FText variant="amountS" color="textMuted">
              {`${format(r.convertedAmount, record.loanRecordCurrencyCode)} ${record.loanCurrencyCode}`}
            </FText>
          )}
        </View>
      </View>
      {(account != null || r.interest) && (
        <View style={{ flexDirection: 'row', gap: space.s, flexWrap: 'wrap' }}>
          {account != null && (
            <Badge
              label={account.name}
              leading={<ColorDot color={account.color} size={8} />}
              onPress={() => onAccountClick(account)}
            />
          )}
          {r.interest && <Badge label={t('interest')} tone="accent" icon={Icons.Percent} />}
        </View>
      )}
    </Card>
  );
}

/** The loan itself as the first ("starting") record (Kotlin `InitialRecordItem`); not tappable. */
function InitialRecordRow({ loan, currency }: { loan: Loan; currency: string }): ReactNode {
  const { space } = useFern();
  const { formatter } = timeServices();
  const kind = initialRecordKind(loan);
  const note = loan.note != null && loan.note.trim() !== '' ? loan.note : null;
  return (
    <Card tone="alt" style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <ItemIcon iconName={loan.icon ?? 'loan'} color={loan.color} size="s" style={{ margin: 4 }} />
        <View style={{ flex: 1, gap: 2 }}>
          <FText variant="overline" color="textMuted">
            {t('initial_loan_record')}
          </FText>
          {note != null && (
            <FText variant="bodyStrong" numberOfLines={3}>
              {note}
            </FText>
          )}
          {loan.dateTime != null && (
            <FText variant="caption" color="textMuted" numberOfLines={1}>
              {formatter.format(loan.dateTime, TimeFormatter.Style.DateAndTime({ includeWeekDay: true }))}
            </FText>
          )}
        </View>
        <MoneyText amount={loan.amount} currency={currency} kind={kind} align="right" />
      </View>
    </Card>
  );
}
