/**
 * `LoanRecordSheet` — add or edit a loan record (a payment, or an increase of the loan) in a sheet, driven by the
 * screen's `LoanRecordModalData | null`.
 *
 * Functional reference: Kotlin `LoanRecordModal` (legacy). Same output and rules:
 * - create → `NewLoanRecordData`; edit → `LoanRecordEdit` (copied record + original, the "create
 *   transaction" flag and "recalculate with today's rates");
 * - saving needs an amount > 0 and an account; a new record opens the amount keypad straight away;
 * - "Increase" records can't be interest (switching to Increase clears the flag);
 * - "recalculate" is offered when the record's currency differs from the loan's account currency;
 * - editing onto an account in another currency asks for confirmation; delete is behind a `Dialog`.
 * Date and time are picked by the screen hook (`onSetDate` / `onSetTime`).
 */
import type { Instant } from '@js-joda/core';
import { useState, type ReactNode } from 'react';
import {
  AccountEditSheet,
  AccountField,
  AccountPicker,
  AmountField,
  AmountSheet,
  DateTimeField,
  FormLabel,
  timeServices,
  useStickyValue,
} from '@ivy/fern/components';
import { Button, Card, Dialog, Divider, IconButton, Icons, Segmented, Sheet, TextField, useFern } from '@ivy/fern/ui';
import { t } from '@ivy/core/i18n';
import type { Account } from '@ivy/features/accounts/data/accounts';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import type { LoanRecordEdit, NewLoanRecordData } from '../logic/loanWrites';
import type { LoanRecordModalData } from '../logic/modals';
import { notBlankTrimmed, ToggleRow } from './shared';

export interface LoanRecordSheetProps {
  /** the screen's `loanRecordModalData`: null = closed, `loanRecord == null` = create */
  modal: LoanRecordModalData | null;
  /** the screen's `dateTime` (the date/time picked for a new record) */
  dateTime: Instant;
  accounts: readonly Account[];
  onSetDate: () => void;
  onSetTime: () => void;
  onCreate: (data: NewLoanRecordData) => void;
  onEdit: (data: LoanRecordEdit) => void;
  onDelete: (record: LoanRecord) => void;
  onCreateAccount: (data: CreateAccountData) => void;
  onDismiss: () => void;
}

export function LoanRecordSheet(props: LoanRecordSheetProps): ReactNode {
  const data = useStickyValue(props.modal);
  if (data == null) return null;
  return <LoanRecordSheetBody key={data.id} {...props} data={data} visible={props.modal != null} />;
}

const RECORD_TYPES = [LoanRecordType.DECREASE, LoanRecordType.INCREASE] as const;

function LoanRecordSheetBody({
  data,
  visible,
  dateTime: dateTimeParam,
  accounts,
  onSetDate,
  onSetTime,
  onCreate,
  onEdit,
  onDelete,
  onCreateAccount,
  onDismiss,
}: LoanRecordSheetProps & { data: LoanRecordModalData; visible: boolean }): ReactNode {
  const { space } = useFern();
  const { converter } = timeServices();
  const initialRecord = data.loanRecord;

  const [note, setNote] = useState(initialRecord?.note ?? '');
  const [currencyCode, setCurrencyCode] = useState(data.baseCurrency);
  const [amount, setAmount] = useState(initialRecord?.amount ?? 0.0);
  const [selectedAcc, setSelectedAcc] = useState<Account | null>(data.selectedAccount);
  const [createTrans, setCreateTrans] = useState(data.createLoanRecordTransaction);
  const [loanInterest, setLoanInterest] = useState(data.isLoanInterest);
  const [reCalculate, setReCalculate] = useState(false);
  const [reCalculateVisible, setReCalculateVisible] = useState(
    data.loanAccountCurrencyCode != null && data.loanAccountCurrencyCode !== data.baseCurrency,
  );
  const [recordType, setRecordType] = useState<LoanRecordType>(
    initialRecord?.loanRecordType ?? LoanRecordType.DECREASE,
  );

  // Kotlin `onScreenStart { if (modal?.loanRecord == null) amountModalVisible = true }`
  const [amountOpen, setAmountOpen] = useState(initialRecord == null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accountPickerOpen, setAccountPickerOpen] = useState(false);
  const [newAccountOpen, setNewAccountOpen] = useState(false);
  const [accountChangeOpen, setAccountChangeOpen] = useState(false);

  // Kotlin: `modal?.loanRecord?.dateTime ?: dateTime` (re-read on every render: the VM updates it)
  const dateTime: Instant = data.loanRecord?.dateTime ?? dateTimeParam;

  const enabled = amount > 0 && selectedAcc != null;

  const save = (): void => {
    const noteValue = notBlankTrimmed(note);
    if (initialRecord != null) {
      onEdit({
        newLoanRecord: {
          ...initialRecord,
          note: noteValue,
          amount,
          dateTime,
          interest: loanInterest,
          accountId: selectedAcc?.id ?? null,
          loanRecordType: recordType,
        },
        originalLoanRecord: initialRecord,
        createLoanRecordTransaction: createTrans,
        reCalculateLoanAmount: reCalculate,
      });
    } else {
      onCreate({
        note: noteValue,
        amount,
        dateTime,
        interest: loanInterest,
        account: selectedAcc,
        createLoanRecordTransaction: createTrans,
        convertedAmount: null,
        loanRecordType: recordType,
      });
    }
    onDismiss();
  };

  const onSavePress = (): void => {
    const accountChange =
      initialRecord != null &&
      data.selectedAccount != null &&
      data.baseCurrency !== currencyCode &&
      currencyCode !== data.loanAccountCurrencyCode;
    if (accountChange) {
      setAccountChangeOpen(true);
    } else {
      save();
    }
  };

  const onAccountSelected = (it: Account): void => {
    const newCurrency = it.currency ?? getDefaultFIATCurrency().currencyCode;
    // Kotlin order: `selectedAcc` is still the previous account here
    const visibleNow =
      initialRecord?.convertedAmount != null && selectedAcc != null && newCurrency === data.baseCurrency;
    setCurrencyCode(newCurrency);
    setReCalculateVisible(visibleNow);
    // Unchecks the Recalculate Option if Recalculate Checkbox is not visible
    setReCalculate(!visibleNow);
    setSelectedAcc(it);
  };

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title={initialRecord != null ? t('edit_record') : t('new_record')}
        headerAction={
          initialRecord != null ? (
            <IconButton icon={Icons.Delete} label={t('delete')} variant="tonal" onPress={() => setDeleteOpen(true)} />
          ) : undefined
        }
        footer={
          <Button
            label={initialRecord != null ? t('save') : t('add')}
            onPress={onSavePress}
            disabled={!enabled}
            fullWidth
          />
        }
      >
        <Segmented
          options={RECORD_TYPES.map((type) => ({
            value: type,
            label: type === LoanRecordType.DECREASE ? t('decrease_loan') : t('increase_loan'),
            icon: type === LoanRecordType.DECREASE ? Icons.Minus : Icons.Add,
          }))}
          value={recordType}
          onChange={(t) => {
            if (t === LoanRecordType.INCREASE) setLoanInterest(false);
            setRecordType(t);
          }}
        />

        <FormLabel>{t('enter_record_amount_uppercase')}</FormLabel>
        <AmountField
          amount={amount}
          currency={currencyCode}
          label={t('enter_record_amount_uppercase')}
          onPress={() => setAmountOpen(true)}
        />

        <FormLabel>{t('associated_account')}</FormLabel>
        <AccountField account={selectedAcc} onPress={() => setAccountPickerOpen(true)} />

        <Card padding={0} style={{ marginTop: space.m }}>
          <ToggleRow
            icon={Icons.Receipt}
            title={t('create_main_transaction')}
            value={createTrans}
            onChange={setCreateTrans}
          />
          {recordType === LoanRecordType.DECREASE && (
            <>
              <Divider inset={space.l} />
              <ToggleRow
                icon={Icons.Percent}
                title={t('mark_as_interest')}
                value={loanInterest}
                onChange={setLoanInterest}
              />
            </>
          )}
          {reCalculateVisible && (
            <>
              <Divider inset={space.l} />
              <ToggleRow
                icon={Icons.Refresh}
                title={t('recalculate_amount_with_today_exchange_rates')}
                value={reCalculate}
                onChange={setReCalculate}
              />
            </>
          )}
        </Card>

        <FormLabel>Date</FormLabel>
        <DateTimeField dateTime={converter.toLocalDateTime(dateTime)} onSetDate={onSetDate} onSetTime={onSetTime} />

        <FormLabel>{t('note')}</FormLabel>
        <TextField value={note} onChangeText={setNote} placeholder={t('note')} multiline autoCapitalize="sentences" />
      </Sheet>

      <AmountSheet
        visible={visible && amountOpen}
        onDismiss={() => setAmountOpen(false)}
        title={t('enter_record_amount_uppercase')}
        currency={currencyCode}
        initialAmount={amount}
        onConfirm={setAmount}
      />

      <AccountPicker
        visible={visible && accountPickerOpen}
        onDismiss={() => setAccountPickerOpen(false)}
        accounts={accounts}
        baseCurrency={data.baseCurrency}
        selectedId={selectedAcc?.id ?? null}
        onSelect={onAccountSelected}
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
        visible={visible && deleteOpen}
        onDismiss={() => setDeleteOpen(false)}
        title={t('confirm_deletion')}
        message={t('record_deletion_warning', note)}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => {
          if (initialRecord != null) onDelete(initialRecord);
          setDeleteOpen(false);
          setReCalculate(false);
          onDismiss();
        }}
      />

      <Dialog
        visible={visible && accountChangeOpen}
        onDismiss={() => {
          // Kotlin: revert to the record's account. NOTE: the currency is reverted with it (Kotlin kept the new one).
          if (data.selectedAccount != null) {
            setSelectedAcc(data.selectedAccount);
            setCurrencyCode(data.baseCurrency);
          }
          setAccountChangeOpen(false);
        }}
        title={t('confirm_account_change')}
        message={t('account_change_warning')}
        confirmLabel={t('confirm')}
        onConfirm={() => {
          save();
          setAccountChangeOpen(false);
        }}
      />
    </>
  );
}
