/**
 * `LoanEditSheet` — create or edit a loan in a sheet, driven by the VM's `LoanModalData | null`.
 *
 * Functional reference: Kotlin `LoanModal` (legacy). Produces exactly what it produced:
 * - create → `CreateLoanData` (name trimmed, `Color(argb)`, note via `NotBlankTrimmedString`, account, the
 *   "create main transaction" flag, the picked date/time);
 * - edit → the copied `Loan` (`color.toArgb()`, `accountId`) + `createLoanTransaction`.
 * Saving needs a name, an amount > 0 and an account. Editing a loan onto an account in another currency asks for
 * confirmation first, then calls `onPerformCalculations` (VM shows its wait overlay) before saving.
 * Date and time are picked by the VM (`onSetDate` / `onSetTime`); the shown value is `modal.loan.dateTime` or,
 * for a new loan, the VM's `dateTime`.
 */
import * as Result from 'effect/Result';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { Color } from '@ivy/compose/ui/graphics';
import { LoanType } from '@ivy/data/model/LoanType';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import {
  AccountEditSheet,
  AccountPicker,
  AmountSheet,
  ColorSwatches,
  DEFAULT_ITEM_COLOR,
  IconPicker,
  timeServices,
} from '@ivy/fern/components';
import { Button, Card, Dialog, Icons, Segmented, Sheet, TextField, useFern } from '@ivy/fern/ui';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { CreateLoanData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanData';
import type { LoanModalData } from '@ivy/wallet/ui/theme/modal/LoanModal';
import {
  AccountField,
  AmountField,
  DateTimeFields,
  FieldLabel,
  IconNameRow,
  ToggleRow,
  useStickyModal,
} from './shared';

export interface LoanEditSheetProps {
  /** `state.loanModalData`: null = closed, `loan == null` = create */
  modal: LoanModalData | null;
  /** `state.dateTime` (the date/time picked for a new loan) */
  dateTime: Instant;
  accounts: readonly Account[];
  onSetDate: () => void;
  onSetTime: () => void;
  onCreateLoan?: (data: CreateLoanData) => void;
  onEditLoan?: (loan: Loan, createLoanTransaction: boolean) => void;
  onCreateAccount: (data: CreateAccountData) => void;
  /** edit only: called before saving a currency-changing account switch (Kotlin `onPerformCalculations`) */
  onPerformCalculations?: () => void;
  onDismiss: () => void;
}

export function LoanEditSheet(props: LoanEditSheetProps): ReactNode {
  const data = useStickyModal(props.modal);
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

  const enabled = isNotNullOrBlank(name) && amount > 0 && selectedAcc != null;

  const save = (): void => {
    const noteValue = Result.getOrNull(NotBlankTrimmedString.from(note))?.value ?? null;
    if (loan != null) {
      onEditLoan?.(
        {
          ...loan,
          name: name.trim(),
          dateTime,
          note: noteValue,
          type,
          amount,
          color: Color(color).toArgb(),
          icon,
          accountId: selectedAcc?.id ?? null,
        },
        createLoanTrans,
      );
    } else {
      onCreateLoan?.(
        CreateLoanData({
          name: name.trim(),
          type,
          amount,
          color: Color(color),
          icon,
          account: selectedAcc,
          createLoanTransaction: createLoanTrans,
          dateTime,
          note: noteValue,
        }),
      );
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
        title={loan != null ? stringResource(R.string.edit_loan) : stringResource(R.string.new_loan)}
        footer={
          <Button
            label={loan != null ? stringResource(R.string.save) : stringResource(R.string.add)}
            onPress={onSavePress}
            disabled={!enabled}
            fullWidth
          />
        }
      >
        <IconNameRow
          icon={icon}
          defaultIcon="loan"
          color={color}
          name={name}
          onName={setName}
          placeholder={stringResource(R.string.loan_name)}
          autoFocus={data.autoFocusKeyboard && !data.autoOpenAmountModal}
          onPickIcon={() => setIconOpen(true)}
        />

        <FieldLabel>{stringResource(R.string.loan_type)}</FieldLabel>
        <Segmented
          options={LOAN_TYPES.map((t) => ({
            value: t,
            label: t === LoanType.BORROW ? stringResource(R.string.borrow_money) : stringResource(R.string.lend_money),
            icon: t === LoanType.BORROW ? Icons.Income : Icons.Expense,
          }))}
          value={type}
          onChange={setType}
        />

        <FieldLabel>{stringResource(R.string.enter_loan_amount_uppercase)}</FieldLabel>
        <AmountField
          amount={amount}
          currency={currencyCode}
          label={stringResource(R.string.enter_loan_amount_uppercase)}
          onPress={() => setAmountOpen(true)}
        />

        <FieldLabel>{stringResource(R.string.associated_account)}</FieldLabel>
        <AccountField account={selectedAcc} onPress={() => setAccountPickerOpen(true)} />

        <Card padding={0} style={{ marginTop: space.m }}>
          <ToggleRow
            icon={Icons.Receipt}
            title={stringResource(R.string.create_main_transaction)}
            value={createLoanTrans}
            onChange={setCreateLoanTrans}
          />
        </Card>

        <FieldLabel>Date</FieldLabel>
        <DateTimeFields dateTime={dateTime} onSetDate={onSetDate} onSetTime={onSetTime} />

        <FieldLabel>{stringResource(R.string.choose_color)}</FieldLabel>
        <ColorSwatches selected={color} onSelect={setColor} />

        <FieldLabel>{stringResource(R.string.note)}</FieldLabel>
        <View>
          <TextField
            value={note}
            onChangeText={setNote}
            placeholder={stringResource(R.string.description_text_field_hint)}
            multiline
            autoCapitalize="sentences"
          />
        </View>
      </Sheet>

      <AmountSheet
        visible={visible && amountOpen}
        onDismiss={() => setAmountOpen(false)}
        title={stringResource(R.string.enter_loan_amount_uppercase)}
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
        title={stringResource(R.string.confirm_account_change)}
        message={stringResource(R.string.confirm_account_change_warning)}
        confirmLabel={stringResource(R.string.confirm)}
        onConfirm={() => {
          onPerformCalculations?.();
          save();
          setAccountChangeOpen(false);
        }}
      />
    </>
  );
}
