import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyRow, rememberLazyListState } from '@ivy/compose/foundation/lazy';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect, type MutableState, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text, TextAlign } from '@ivy/compose/text';
import type { TextFieldValue } from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { LoanType } from '@ivy/data/model/LoanType';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { LocalTimeConverter } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { IvyColorPicker } from '@ivy/domain/legacy/ui/IvyColorPicker';
import { TestingContext } from '@ivy/frp/test/TestingContext';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import { kEquals, kIndexOf } from '@ivy/kotlin/equals';
import { nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
// NOTE(port): aliased — this file also declares a private `Account` composable (as in Kotlin).
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import type { Loan } from '@ivy/legacy/datamodel/Loan';
import { DateTimeRow } from '@ivy/legacy/legacy/ui/theme/components/DateTimeRow';
import { ModalNameInput } from '@ivy/legacy/legacy/ui/theme/modal/LegacyModals';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { CreateLoanData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanData';
import {
  asHorizontalBrush,
  findContrastTextColor,
  GradientIvy,
  Gray,
  Ivy,
  toComposeColor,
  White,
} from '@ivy/wallet/ui/theme/IvyColors';
import { ItemIconSDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyCheckboxWithText } from '@ivy/wallet/ui/theme/components/IvyCheckbox';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import { AccountModal, AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import { AmountModal } from '@ivy/wallet/ui/theme/modal/edit/AmountModal';
import { IconNameRow } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import { ChooseIconModal } from './ChooseIconModal';
import { CurrencyModal } from './CurrencyModal';
import { DeleteModal } from './DeleteModal';
import { IvyModal } from './IvyModal';
import { ModalAddSave, ModalTitle } from './IvyModalComponents';
import { ModalAmountSection } from './IvyModalDomainComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface LoanModalData {
  readonly loan: Loan | null;
  readonly baseCurrency: string;
  readonly selectedAccount: LegacyAccount | null;
  readonly autoFocusKeyboard: boolean;
  readonly autoOpenAmountModal: boolean;
  readonly createLoanTransaction: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function LoanModalData(
  p: Omit<
    LoanModalData,
    'selectedAccount' | 'autoFocusKeyboard' | 'autoOpenAmountModal' | 'createLoanTransaction' | 'id'
  > & {
    selectedAccount?: LegacyAccount | null;
    autoFocusKeyboard?: boolean;
    autoOpenAmountModal?: boolean;
    createLoanTransaction?: boolean;
    id?: UUID;
  },
): LoanModalData {
  return {
    loan: p.loan,
    baseCurrency: p.baseCurrency,
    selectedAccount: p.selectedAccount ?? null,
    autoFocusKeyboard: p.autoFocusKeyboard ?? true,
    autoOpenAmountModal: p.autoOpenAmountModal ?? false,
    createLoanTransaction: p.createLoanTransaction ?? false,
    id: p.id ?? UUID.randomUUID(),
  };
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const LoanModal = overlayComposable(function LoanModal({
  modal,
  dateTime: dateTimeParam,
  onSetDate,
  onSetTime,
  onCreateLoan,
  onEditLoan,
  accounts = [],
  onCreateAccount = () => {},
  onPerformCalculations = () => {},
  dismiss,
}: {
  modal: LoanModalData | null;
  dateTime: Instant;
  onSetDate: () => void;
  onSetTime: () => void;
  onCreateLoan: (data: CreateLoanData) => void;
  onEditLoan: (loan: Loan, createLoanTransaction: boolean) => void;
  accounts?: readonly LegacyAccount[];
  onCreateAccount?: (data: CreateAccountData) => void;
  onPerformCalculations?: () => void;
  dismiss: () => void;
}) {
  const loan = modal?.loan ?? null;
  const timeConverter = LocalTimeConverter.current;

  const nameTextFieldValue = remember(() => mutableStateOf(selectEndTextFieldValue(loan?.name ?? null)), [modal]);
  // NOTE(port): Kotlin shadows the `dateTime: Instant` parameter with this local `var`.
  const dateTime: LocalDateTime = modal?.loan?.dateTime ?? timeConverter.toLocalDateTime(dateTimeParam);
  const type = remember(() => mutableStateOf(modal?.loan?.type ?? LoanType.BORROW), [modal]);
  const amount = remember(() => mutableStateOf(modal?.loan?.amount ?? 0.0), [modal]);
  const color = remember(() => mutableStateOf(loan != null ? Color(loan.color) : Ivy), [modal]);
  const icon = remember(() => mutableStateOf<string | null>(loan?.icon ?? null), [modal]);
  const noteTextFieldValue = remember(() => mutableStateOf(selectEndTextFieldValue(loan?.note ?? null)), [modal]);
  const currencyCode = remember(() => mutableStateOf(modal?.baseCurrency ?? ''), [modal]);

  const selectedAcc = remember(() => mutableStateOf<LegacyAccount | null>(modal?.selectedAccount ?? null), [modal]);

  const createLoanTrans = remember(() => mutableStateOf(modal?.createLoanTransaction ?? false), [modal]);

  const accountChangeModal = remember(() => mutableStateOf(false));
  const amountModalVisible = remember(() => mutableStateOf(false));
  const currencyModalVisible = remember(() => mutableStateOf(false));
  const chooseIconModalVisible = remember(() => mutableStateOf(false), [modal]);

  const accountModalData = remember(() => mutableStateOf<AccountModalData | null>(null));

  const amountModalId = remember(() => UUID.randomUUID(), [modal, amount.value]);

  return (
    <>
      <IvyModal
        id={modal?.id ?? null}
        visible={modal != null}
        dismiss={dismiss}
        shiftIfKeyboardShown={false}
        PrimaryAction={() => (
          <ModalAddSave
            item={modal?.loan ?? null}
            // enabled = nameTextFieldValue.text.isNotNullOrBlank() && amount > 0 && ((createLoanTrans && selectedAcc != null) || !createLoanTrans)
            enabled={isNotNullOrBlank(nameTextFieldValue.value.text) && amount.value > 0 && selectedAcc.value != null}
            onClick={() => {
              accountChangeModal.value =
                loan != null &&
                nn(modal).selectedAccount != null &&
                currencyCode.value !== (nn(nn(modal).selectedAccount).currency ?? nn(modal).baseCurrency);

              if (!accountChangeModal.value) {
                save({
                  loan: loan,
                  nameTextFieldValue: nameTextFieldValue.value,
                  dateTime: dateTime,
                  noteTextFieldValue: noteTextFieldValue.value,
                  type: type.value,
                  color: color.value,
                  icon: icon.value,
                  amount: amount.value,
                  selectedAccount: selectedAcc.value,
                  createLoanTransaction: createLoanTrans.value,

                  onCreateLoan: onCreateLoan,
                  onEditLoan: onEditLoan,
                  dismiss: dismiss,
                });
              }
            }}
          />
        )}
      >
        <LoanModalContent
          modal={modal}
          dateTime={dateTime}
          onSetDate={onSetDate}
          onSetTime={onSetTime}
          accounts={accounts}
          nameTextFieldValue={nameTextFieldValue}
          type={type}
          amount={amount}
          color={color}
          icon={icon}
          noteTextFieldValue={noteTextFieldValue}
          currencyCode={currencyCode}
          selectedAcc={selectedAcc}
          createLoanTrans={createLoanTrans}
          amountModalVisible={amountModalVisible}
          chooseIconModalVisible={chooseIconModalVisible}
          accountModalData={accountModalData}
        />
      </IvyModal>

      <AmountModal
        id={amountModalId}
        visible={amountModalVisible.value}
        currency={currencyCode.value}
        initialAmount={amount.value}
        dismiss={() => {
          amountModalVisible.value = false;
        }}
        onAmountChanged={(newAmount) => {
          amount.value = newAmount;
        }}
      />

      <CurrencyModal
        title={stringResource(R.string.choose_currency)}
        initialCurrency={IvyCurrency.fromCode(currencyCode.value)}
        visible={currencyModalVisible.value}
        dismiss={() => {
          currencyModalVisible.value = false;
        }}
        onSetCurrency={(it) => {
          currencyCode.value = it;
        }}
      />

      <AccountModal
        modal={accountModalData.value}
        onCreateAccount={onCreateAccount}
        onEditAccount={() => {}}
        dismiss={() => {
          accountModalData.value = null;
        }}
      />

      <ChooseIconModal
        visible={chooseIconModalVisible.value}
        initialIcon={icon.value ?? 'loan'}
        color={color.value}
        dismiss={() => {
          chooseIconModalVisible.value = false;
        }}
        onIconChosen={(it) => {
          icon.value = it;
        }}
      />

      <DeleteModal
        visible={accountChangeModal.value}
        title={stringResource(R.string.confirm_account_change)}
        description={stringResource(R.string.confirm_account_change_warning)}
        buttonText={stringResource(R.string.confirm)}
        iconStart={R.drawable.ic_agreed}
        dismiss={() => {
          selectedAcc.value = modal?.selectedAccount ?? selectedAcc.value;
          accountChangeModal.value = false;
        }}
        onDelete={() => {
          onPerformCalculations();
          save({
            loan: loan,
            nameTextFieldValue: nameTextFieldValue.value,
            dateTime: dateTime,
            noteTextFieldValue: noteTextFieldValue.value,
            type: type.value,
            color: color.value,
            icon: icon.value,
            amount: amount.value,
            selectedAccount: selectedAcc.value,
            createLoanTransaction: createLoanTrans.value,

            onCreateLoan: onCreateLoan,
            onEditLoan: onEditLoan,
            dismiss: dismiss,
          });
          accountChangeModal.value = false;
        }}
      />
    </>
  );
});

/**
 * NOTE(port): the Kotlin content lambda of `IvyModal`, extracted because it uses `onScreenStart` (rules of hooks).
 * The `var x by remember { … }` states of `LoanModal` are passed as `MutableState`s.
 */
const LoanModalContent = composable(function LoanModalContent({
  modal,
  dateTime,
  onSetDate,
  onSetTime,
  accounts,
  nameTextFieldValue,
  type,
  amount,
  color,
  icon,
  noteTextFieldValue,
  currencyCode,
  selectedAcc,
  createLoanTrans,
  amountModalVisible,
  chooseIconModalVisible,
  accountModalData,
}: {
  modal: LoanModalData | null;
  dateTime: LocalDateTime;
  onSetDate: () => void;
  onSetTime: () => void;
  accounts: readonly LegacyAccount[];
  nameTextFieldValue: MutableState<TextFieldValue>;
  type: MutableState<LoanType>;
  amount: MutableState<number>;
  color: MutableState<Color>;
  icon: MutableState<string | null>;
  noteTextFieldValue: MutableState<TextFieldValue>;
  currencyCode: MutableState<string>;
  selectedAcc: MutableState<LegacyAccount | null>;
  createLoanTrans: MutableState<boolean>;
  amountModalVisible: MutableState<boolean>;
  chooseIconModalVisible: MutableState<boolean>;
  accountModalData: MutableState<AccountModalData | null>;
}) {
  onScreenStart(() => {
    if (modal?.autoOpenAmountModal === true) {
      amountModalVisible.value = true;
    }
  });

  return (
    <>
      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle
        text={modal?.loan != null ? stringResource(R.string.edit_loan) : stringResource(R.string.new_loan)}
      />

      <Spacer modifier={Modifier.height(24)} />

      <IconNameRow
        hint={stringResource(R.string.loan_name)}
        defaultIcon={R.drawable.ic_custom_loan_m}
        color={color.value}
        icon={icon.value}
        autoFocusKeyboard={modal?.autoFocusKeyboard ?? true}
        nameTextFieldValue={nameTextFieldValue.value}
        setNameTextFieldValue={(it) => {
          nameTextFieldValue.value = it;
        }}
        showChooseIconModal={() => {
          chooseIconModalVisible.value = true;
        }}
      />

      <Spacer modifier={Modifier.height(24)} />

      <DateTimeRow dateTime={dateTime} onEditDate={onSetDate} onEditTime={onSetTime} />

      <Spacer modifier={Modifier.height(24)} />

      <LoanTypePicker
        type={type.value}
        onTypeSelected={(it) => {
          type.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(24)} />

      <IvyColorPicker
        selectedColor={color.value}
        onColorSelected={(it) => {
          color.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(24)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={stringResource(R.string.note)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      <ModalNameInput
        hint={stringResource(R.string.description_text_field_hint)}
        autoFocusKeyboard={false}
        textFieldValue={noteTextFieldValue.value}
        setTextFieldValue={(it) => {
          noteTextFieldValue.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(24)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={stringResource(R.string.associated_account)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <AccountsRow
        accounts={accounts}
        selectedAccount={selectedAcc.value}
        onSelectedAccountChanged={(it) => {
          selectedAcc.value = it;
          currencyCode.value = it.currency ?? getDefaultFIATCurrency().currencyCode;
        }}
        onAddNewAccount={() => {
          accountModalData.value = AccountModalData({
            account: null,
            baseCurrency: selectedAcc.value?.currency ?? 'USD',
            balance: 0.0,
          });
        }}
        childrenTestTag="amount_modal_account"
      />

      <Spacer modifier={Modifier.height(16)} />

      <IvyCheckboxWithText
        modifier={Modifier.padding({ start: 16 }).align(Alignment.Start)}
        text={stringResource(R.string.create_main_transaction)}
        checked={createLoanTrans.value}
        onCheckedChange={(it) => {
          createLoanTrans.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(24)} />

      <ModalAmountSection
        label={stringResource(R.string.enter_loan_amount_uppercase)}
        currency={currencyCode.value}
        amount={amount.value}
        amountPaddingTop={40}
        amountPaddingBottom={40}
        showAmountModal={() => {
          amountModalVisible.value = true;
        }}
      />
    </>
  );
});

const AccountsRow = composable(function AccountsRow({
  modifier = Modifier,
  accounts,
  selectedAccount,
  childrenTestTag = null,
  onSelectedAccountChanged,
  onAddNewAccount,
}: {
  modifier?: ModifierImpl;
  accounts: readonly LegacyAccount[];
  selectedAccount: LegacyAccount | null;
  childrenTestTag?: string | null;
  onSelectedAccountChanged: (account: LegacyAccount) => void;
  onAddNewAccount: () => void;
}) {
  const lazyState = rememberLazyListState();

  // NOTE(port): keys are compared by identity (Kotlin compares them with `equals`).
  LaunchedEffect([accounts, selectedAccount], () =>
    Effect.gen(function* () {
      if (selectedAccount != null) {
        const selectedIndex = kIndexOf(accounts, selectedAccount);
        if (selectedIndex !== -1) {
          // NOTE(port): `launch { … }` is the last statement, so it runs inline in the effect.
          if (TestingContext.inTest) return; // breaks UI tests

          yield* lazyState.scrollToItem(
            selectedIndex, // +1 because Spacer width 24.dp
          );
        }
      }
    }),
  );

  return (
    <LazyRow
      modifier={modifier.fillMaxWidth()}
      verticalAlignment={Alignment.CenterVertically}
      state={lazyState}
    >
      {(scope) => {
        scope.item(() => <Spacer modifier={Modifier.width(24)} />);

        scope.itemsIndexed(accounts, (_, account) => (
          // NOTE(port): `Account` emits a Row + Spacer; a lazy item lays them out along the main axis.
          <Row verticalAlignment={Alignment.CenterVertically}>
            <Account
              account={account}
              selected={kEquals(selectedAccount, account)}
              testTag={childrenTestTag ?? 'account'}
              onClick={() => {
                onSelectedAccountChanged(account);
              }}
            />
          </Row>
        ));

        scope.item(() => (
          <Row verticalAlignment={Alignment.CenterVertically}>
            <AddAccount
              onClick={() => {
                onAddNewAccount();
              }}
            />
          </Row>
        ));

        scope.item(() => <Spacer modifier={Modifier.width(24)} />);
      }}
    </LazyRow>
  );
});

const Account = composable(function Account({
  account,
  selected,
  testTag,
  onClick,
}: {
  account: LegacyAccount;
  selected: boolean;
  testTag: string;
  onClick: () => void;
}) {
  const accountColor = toComposeColor(account.color);
  const textColor = selected ? findContrastTextColor(accountColor) : UI.colors.pureInverse;

  const medium = UI.colors.medium;
  const rFull = UI.shapes.rFull;

  return (
    <>
      <Row
        modifier={Modifier.clip(UI.shapes.rFull)
          .thenIf(!selected, (m) => m.border(2, medium, rFull))
          .thenIf(selected, (m) => m.background(accountColor, rFull))
          .clickable(onClick)
          .testTag(testTag)}
        verticalAlignment={Alignment.CenterVertically}
      >
        <Spacer modifier={Modifier.width(12)} />

        <ItemIconSDefaultIcon iconName={account.icon} defaultIcon={R.drawable.ic_custom_account_s} tint={textColor} />

        <Spacer modifier={Modifier.width(4)} />

        <Text
          modifier={Modifier.padding({ vertical: 10 })}
          text={account.name}
          style={UI.typo.b2.style({
            color: textColor,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        <Spacer modifier={Modifier.width(24)} />
      </Row>

      <Spacer modifier={Modifier.width(8)} />
    </>
  );
});

const AddAccount = composable(function AddAccount({ onClick }: { onClick: () => void }) {
  return (
    <>
      <Row
        modifier={Modifier.clip(UI.shapes.rFull).border(2, UI.colors.medium, UI.shapes.rFull).clickable(onClick)}
        verticalAlignment={Alignment.CenterVertically}
      >
        <Spacer modifier={Modifier.width(12)} />

        <IvyIcon icon={R.drawable.ic_plus} tint={UI.colors.pureInverse} />

        <Spacer modifier={Modifier.width(4)} />

        <Text
          modifier={Modifier.padding({ vertical: 10 })}
          text={stringResource(R.string.add_account)}
          style={UI.typo.b2.style({
            color: UI.colors.pureInverse,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        <Spacer modifier={Modifier.width(24)} />
      </Row>

      <Spacer modifier={Modifier.width(8)} />
    </>
  );
});

/** NOTE(port): Kotlin receiver `ColumnScope` dropped. */
const LoanTypePicker = composable(function LoanTypePicker({
  type,
  onTypeSelected,
}: {
  type: LoanType;
  onTypeSelected: (type: LoanType) => void;
}) {
  return (
    <>
      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={stringResource(R.string.loan_type)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <Row
        modifier={Modifier.padding({ horizontal: 24 }).fillMaxWidth().background(UI.colors.medium, UI.shapes.r2)}
        verticalAlignment={Alignment.CenterVertically}
      >
        <Spacer modifier={Modifier.width(8)} />

        <SelectorButton
          selected={type === LoanType.BORROW}
          label={stringResource(R.string.borrow_money)}
          onClick={() => {
            onTypeSelected(LoanType.BORROW);
          }}
        />

        <Spacer modifier={Modifier.width(8)} />

        <SelectorButton
          selected={type === LoanType.LEND}
          label={stringResource(R.string.lend_money)}
          onClick={() => {
            onTypeSelected(LoanType.LEND);
          }}
        />

        <Spacer modifier={Modifier.width(8)} />
      </Row>
    </>
  );
});

/** NOTE(port): Kotlin receiver `RowScope` dropped. */
const SelectorButton = composable(function SelectorButton({
  selected,
  label,
  onClick,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
}) {
  const rFull = UI.shapes.rFull;
  return (
    <Text
      modifier={Modifier.weight(1)
        .clip(UI.shapes.rFull)
        .clickable(() => {
          onClick();
        })
        .padding({ vertical: 8 })
        .thenIf(selected, (m) => m.background(asHorizontalBrush(GradientIvy), rFull))
        .padding({ vertical: 8 })}
      text={label}
      style={UI.typo.b2.style({
        color: selected ? White : Gray,
        fontWeight: FontWeight.ExtraBold,
        textAlign: TextAlign.Center,
      })}
    />
  );
});

function save({
  loan,
  nameTextFieldValue,
  dateTime,
  noteTextFieldValue,
  type,
  color,
  icon,
  amount,
  selectedAccount = null,
  createLoanTransaction = false,

  onCreateLoan,
  onEditLoan,
  dismiss,
}: {
  loan: Loan | null;
  nameTextFieldValue: TextFieldValue;
  dateTime: LocalDateTime;
  noteTextFieldValue: TextFieldValue;
  type: LoanType;
  color: Color;
  icon: string | null;
  amount: number;
  selectedAccount?: LegacyAccount | null;
  createLoanTransaction?: boolean;

  onCreateLoan: (data: CreateLoanData) => void;
  onEditLoan: (loan: Loan, createLoanTransaction: boolean) => void;
  dismiss: () => void;
}): void {
  if (loan != null) {
    onEditLoan(
      {
        ...loan,
        name: nameTextFieldValue.text.trim(),
        dateTime: dateTime,
        note: Result.getOrNull(NotBlankTrimmedString.from(noteTextFieldValue.text))?.value ?? null,
        type: type,
        amount: amount,
        color: color.toArgb(),
        icon: icon,
        accountId: selectedAccount?.id ?? null,
      },
      createLoanTransaction,
    );
  } else {
    onCreateLoan(
      CreateLoanData({
        name: nameTextFieldValue.text.trim(),
        type: type,
        amount: amount,
        color: color,
        icon: icon,
        account: selectedAccount,
        createLoanTransaction: createLoanTransaction,
        dateTime: dateTime,
        note: Result.getOrNull(NotBlankTrimmedString.from(noteTextFieldValue.text))?.value ?? null,
      }),
    );
  }

  dismiss();
}

// @Preview Preview omitted
