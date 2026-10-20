/**
 * `LoanEditSheet` — create or edit a loan in a sheet, driven by the screen's `LoanModalData | null`.
 *
 * Functional reference: Kotlin `LoanModal` (legacy). Produces exactly what it produced:
 * - create → `NewLoanData` (name trimmed, ARGB color, note trimmed or null when blank, account, the
 *   "create main transaction" flag, the picked date/time);
 * - edit → the copied `Loan` (ARGB color, `accountId`) + `createLoanTransaction`.
 * Saving needs a name, an amount > 0 and an account. Editing a loan onto an account in another currency asks for
 * confirmation first, then calls `onPerformCalculations` (the screen shows its wait overlay) before saving.
 * Date and time are picked by the screen hook (`onSetDate` / `onSetTime`); the shown value is `modal.loan.dateTime`
 * or, for a new loan, the hook's `dateTime`.
 */
import type { Instant, LocalDateTime } from '@js-joda/core';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  AccountEditSheet,
  AccountField,
  AccountPicker,
  AmountField,
  AmountSheet,
  ColorSwatches,
  DateTimeField,
  DEFAULT_ITEM_COLOR,
  FormLabel,
  IconNameField,
  IconPicker,
  timeServices,
  useStickyValue,
} from '@ivy/fern/components';
import { Button, Card, Dialog, Icons, Segmented, Sheet, TextField, useFern } from '@ivy/fern/ui';
import { t } from '@ivy/core/i18n';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { LoanType, type Loan } from '../data/loans';
import type { NewLoanData } from '../logic/loanWrites';
import type { LoanModalData } from '../logic/modals';
import { notBlankTrimmed, ToggleRow } from './shared';

export interface LoanEditSheetProps {
  /** the screen's `loanModalData`: null = closed, `loan == null` = create */
  modal: LoanModalData | null;
  /** the screen's `dateTime` (the date/time picked for a new loan) */
  dateTime: Instant;
  accounts: readonly Account[];
  onSetDate: () => void;
  onSetTime: () => void;
  onCreateLoan?: (data: NewLoanData) => void;
  onEditLoan?: (loan: Loan, createLoanTransaction: boolean) => void;
  onCreateAccount: (data: CreateAccountData) => void;
  /** edit only: called before saving a currency-changing account switch (Kotlin `onPerformCalculations`) */
  onPerformCalculations?: () => void;
  onDismiss: () => void;
}

export function LoanEditSheet(props: LoanEditSheetProps): ReactNode {
  const data = useStickyValue(props.modal);
  if (data == null) return null;
  return <LoanEditSheetBody key={data.id} {...props} data={data} visible={props.modal != null} />;
}

const LOAN_TYPES = [LoanType.BORROW, LoanType.LEND] as const;

function LoanEditSheetBody({
  data,
  visible,
  dateTime: dateTimeParam,
  accounts,
  onSetDate,
  onSetTime,
  onCreateLoan,
  onEditLoan,
  onCreateAccount,
  onPerformCalculations,
  onDismiss,
}: LoanEditSheetProps & { data: LoanModalData; visible: boolean }): ReactNode {
  const { space } = useFern();
  const loan = data.loan;
  const { converter } = timeServices();

  const [name, setName] = useState(loan?.name ?? '');
  const [type, setType] = useState<LoanType>(loan?.type ?? LoanType.BORROW);
  const [amount, setAmount] = useState(loan?.amount ?? 0.0);
  const [color, setColor] = useState(loan?.color ?? DEFAULT_ITEM_COLOR);
  const [icon, setIcon] = useState<string | null>(loan?.icon ?? null);
  const [note, setNote] = useState(loan?.note ?? '');
  const [currencyCode, setCurrencyCode] = useState(data.baseCurrency);
  const [selectedAcc, setSelectedAcc] = useState<Account | null>(data.selectedAccount);
  const [createLoanTrans, setCreateLoanTrans] = useState(data.createLoanTransaction);

  const [amountOpen, setAmountOpen] = useState(data.autoOpenAmountModal);
  const [iconOpen, setIconOpen] = useState(false);
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [newAccountOpen, setNewAccountOpen] = useState(false);
  const [accountChangeOpen, setAccountChangeOpen] = useState(false);

  // Kotlin: `modal?.loan?.dateTime ?: dateTime.toLocalDateTime()` (re-read on every render: the VM updates it)
  const dateTime: LocalDateTime = data.loan?.dateTime ?? converter.toLocalDateTime(dateTimeParam);

  const enabled = name.trim() !== '' && amount > 0 && selectedAcc != null;

  const save = (): void => {
    const noteValue = notBlankTrimmed(note);
    if (loan != null) {
      onEditLoan?.(
        {
          ...loan,
          name: name.trim(),
          dateTime,
          note: noteValue,
          type,
          amount,
          color: color | 0, // `Color.toArgb()`
          icon,
          accountId: selectedAcc?.id ?? null,
        },
        createLoanTrans,
      );
    } else {
      onCreateLoan?.({
        name: name.trim(),
        type,
        amount,
        color,
        icon,
        account: selectedAcc,
        createLoanTransaction: createLoanTrans,
        dateTime,
        note: noteValue,
      });
    }
    onDismiss();
  };

  const onSavePress = (): void => {
    const original = data.selectedAccount;
    const accountChange = loan != null && original != null && currencyCode !== (original.currency ?? data.baseCurrency);
    if (accountChange) {
      setAccountChangeOpen(true);
    } else {
      save();
    }
  };

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title={loan != null ? t('edit_loan') : t('new_loan')}
        footer={
          <Button label={loan != null ? t('save') : t('add')} onPress={onSavePress} disabled={!enabled} fullWidth />
        }
      >
        <IconNameField
          icon={icon}
          defaultIcon="loan"
          color={color}
          name={name}
          onName={setName}
          placeholder={t('loan_name')}
          autoFocus={data.autoFocusKeyboard && !data.autoOpenAmountModal}
          onPickIcon={() => setIconOpen(true)}
        />

        <FormLabel>{t('loan_type')}</FormLabel>
        <Segmented
          options={LOAN_TYPES.map((type) => ({
            value: type,
            label: type === LoanType.BORROW ? t('borrow_money') : t('lend_money'),
            icon: type === LoanType.BORROW ? Icons.Income : Icons.Expense,
          }))}
          value={type}
          onChange={setType}
        />

        <FormLabel>{t('enter_loan_amount_uppercase')}</FormLabel>
        <AmountField
          amount={amount}
          currency={currencyCode}
          label={t('enter_loan_amount_uppercase')}
          onPress={() => setAmountOpen(true)}
        />

        <FormLabel>{t('associated_account')}</FormLabel>
        <AccountField account={selectedAcc} onPress={() => setAccountPickerOpen(true)} />

        <Card padding={0} style={{ marginTop: space.m }}>
          <ToggleRow
            icon={Icons.Receipt}
            title={t('create_main_transaction')}
            value={createLoanTrans}
            onChange={setCreateLoanTrans}
          />
        </Card>

        <FormLabel>Date</FormLabel>
        <DateTimeField dateTime={dateTime} onSetDate={onSetDate} onSetTime={onSetTime} />

        <FormLabel>{t('choose_color')}</FormLabel>
        <ColorSwatches selected={color} onSelect={setColor} />

        <FormLabel>{t('note')}</FormLabel>
        <View>
          <TextField
            value={note}
            onChangeText={setNote}
            placeholder={t('description_text_field_hint')}
            multiline
            autoCapitalize="sentences"
          />
        </View>
      </Sheet>

      <AmountSheet
        visible={visible && amountOpen}
        onDismiss={() => setAmountOpen(false)}
        title={t('enter_loan_amount_uppercase')}
        currency={currencyCode}
        initialAmount={amount}
        onConfirm={setAmount}
      />

      <IconPicker
        visible={visible && iconOpen}
        onDismiss={() => setIconOpen(false)}
        selected={icon ?? 'loan'}
        color={color}
        onSelect={setIcon}
      />

      <AccountPicker
        visible={visible && accountPickerOpen}
        onDismiss={() => setAccountPickerOpen(false)}
        accounts={accounts}
        baseCurrency={data.baseCurrency}
        selectedId={selectedAcc?.id ?? null}
        onSelect={(it) => {
          setSelectedAcc(it);
          setCurrencyCode(it.currency ?? getDefaultFIATCurrency().currencyCode);
        }}
        onAddNew={() => setNewAccountOpen(true)}
      />

      <AccountEditSheet
        visible={visible && newAccountOpen}
        onDismiss={() => setNewAccountOpen(false)}
        account={null}
        baseCurrency={selectedAcc?.currency ?? 'USD'}
        balance={0}
        onCreate={onCreateAccount}
      />

      <Dialog
        visible={visible && accountChangeOpen}
        onDismiss={() => {
          // Kotlin: revert to the loan's account. NOTE: the currency is reverted with it (Kotlin kept the new one).
          if (data.selectedAccount != null) {
            setSelectedAcc(data.selectedAccount);
            setCurrencyCode(data.baseCurrency);
          }
          setAccountChangeOpen(false);
        }}
        title={t('confirm_account_change')}
        message={t('confirm_account_change_warning')}
        confirmLabel={t('confirm')}
        onConfirm={() => {
          onPerformCalculations?.();
          save();
          setAccountChangeOpen(false);
        }}
      />
    </>
  );
}
