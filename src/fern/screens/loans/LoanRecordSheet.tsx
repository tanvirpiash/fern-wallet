/**
 * `LoanRecordSheet` — add or edit a loan record (a payment, or an increase of the loan) in a sheet, driven by the
 * VM's `LoanRecordModalData | null`.
 *
 * Functional reference: Kotlin `LoanRecordModal` (legacy). Same output and rules:
 * - create → `CreateLoanRecordData`; edit → `EditLoanRecordData` (copied record + original, the "create
 *   transaction" flag and "recalculate with today's rates");
 * - saving needs an amount > 0 and an account; a new record opens the amount keypad straight away;
 * - "Increase" records can't be interest (switching to Increase clears the flag);
 * - "recalculate" is offered when the record's currency differs from the loan's account currency;
 * - editing onto an account in another currency asks for confirmation; delete is behind a `Dialog`.
 * Date and time are picked by the VM (`onSetDate` / `onSetTime`).
 */
import * as Result from 'effect/Result';
import { useState, type ReactNode } from 'react';
import { stringResource } from '@ivy/compose/resources';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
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
import type { Instant } from '@ivy/java/time';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { CreateLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanRecordData';
import { EditLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/EditLoanRecordData';
import type { LoanRecordModalData } from '@ivy/wallet/ui/theme/modal/LoanRecordModal';
import { ToggleRow } from './shared';

export interface LoanRecordSheetProps {
  /** `state.loanRecordModalData`: null = closed, `loanRecord == null` = create */
  modal: LoanRecordModalData | null;
  /** `state.dateTime` (the date/time picked for a new record) */
  dateTime: Instant;
  accounts: readonly Account[];
  onSetDate: () => void;
  onSetTime: () => void;
  onCreate: (data: CreateLoanRecordData) => void;
  onEdit: (data: EditLoanRecordData) => void;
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
    const noteValue = Result.getOrNull(NotBlankTrimmedString.from(note))?.value ?? null;
    if (initialRecord != null) {
      onEdit(
        EditLoanRecordData({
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
        }),
      );
    } else {
      onCreate(
        CreateLoanRecordData({
          note: noteValue,
          amount,
          dateTime,
          interest: loanInterest,
          account: selectedAcc,
          createLoanRecordTransaction: createTrans,
          loanRecordType: recordType,
        }),
      );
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
        title={initialRecord != null ? stringResource(R.string.edit_record) : stringResource(R.string.new_record)}
        headerAction={
          initialRecord != null ? (
            <IconButton
              icon={Icons.Delete}
              label={stringResource(R.string.delete)}
              variant="tonal"
              onPress={() => setDeleteOpen(true)}
            />
          ) : undefined
        }
        footer={
          <Button
            label={initialRecord != null ? stringResource(R.string.save) : stringResource(R.string.add)}
            onPress={onSavePress}
            disabled={!enabled}
            fullWidth
          />
        }
      >
        <Segmented
          options={RECORD_TYPES.map((t) => ({
            value: t,
            label:
              t === LoanRecordType.DECREASE
                ? stringResource(R.string.decrease_loan)
                : stringResource(R.string.increase_loan),
            icon: t === LoanRecordType.DECREASE ? Icons.Minus : Icons.Add,
          }))}
          value={recordType}
          onChange={(t) => {
            if (t === LoanRecordType.INCREASE) setLoanInterest(false);
            setRecordType(t);
          }}
        />

        <FormLabel>{stringResource(R.string.enter_record_amount_uppercase)}</FormLabel>
        <AmountField
          amount={amount}
          currency={currencyCode}
          label={stringResource(R.string.enter_record_amount_uppercase)}
          onPress={() => setAmountOpen(true)}
        />

        <FormLabel>{stringResource(R.string.associated_account)}</FormLabel>
        <AccountField account={selectedAcc} onPress={() => setAccountPickerOpen(true)} />

        <Card padding={0} style={{ marginTop: space.m }}>
          <ToggleRow
            icon={Icons.Receipt}
            title={stringResource(R.string.create_main_transaction)}
            value={createTrans}
            onChange={setCreateTrans}
          />
          {recordType === LoanRecordType.DECREASE && (
            <>
              <Divider inset={space.l} />
              <ToggleRow
                icon={Icons.Percent}
                title={stringResource(R.string.mark_as_interest)}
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
                title={stringResource(R.string.recalculate_amount_with_today_exchange_rates)}
                value={reCalculate}
                onChange={setReCalculate}
              />
            </>
          )}
        </Card>

        <FormLabel>Date</FormLabel>
        <DateTimeField dateTime={converter.toLocalDateTime(dateTime)} onSetDate={onSetDate} onSetTime={onSetTime} />

        <FormLabel>{stringResource(R.string.note)}</FormLabel>
        <TextField
          value={note}
          onChangeText={setNote}
          placeholder={stringResource(R.string.note)}
          multiline
          autoCapitalize="sentences"
        />
      </Sheet>

      <AmountSheet
        visible={visible && amountOpen}
        onDismiss={() => setAmountOpen(false)}
        title={stringResource(R.string.enter_record_amount_uppercase)}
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
        title={stringResource(R.string.confirm_deletion)}
        message={stringResource(R.string.record_deletion_warning, note)}
        confirmLabel={stringResource(R.string.delete)}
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
        title={stringResource(R.string.confirm_account_change)}
        message={stringResource(R.string.account_change_warning)}
        confirmLabel={stringResource(R.string.confirm)}
        onConfirm={() => {
          save();
          setAccountChangeOpen(false);
        }}
      />
    </>
  );
}
