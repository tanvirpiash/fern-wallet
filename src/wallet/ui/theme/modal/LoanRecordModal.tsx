import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { AnimatedVisibility } from '@ivy/compose/animation';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyRow, rememberLazyListState } from '@ivy/compose/foundation/lazy';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect, type MutableState, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import type { TextFieldValue } from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { LoanRecordType } from '@ivy/base/model/LoanRecordType';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { LocalTimeConverter } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { TestingContext } from '@ivy/frp/test/TestingContext';
import type { Instant } from '@ivy/java/time';
import { kEquals, kIndexOf } from '@ivy/kotlin/equals';
import { nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
// NOTE(port): aliased — this file also declares a private `Account` composable (as in Kotlin).
import type { Account as LegacyAccount } from '@ivy/legacy/datamodel/Account';
import type { LoanRecord } from '@ivy/legacy/datamodel/LoanRecord';
import { DateTimeRow } from '@ivy/legacy/legacy/ui/theme/components/DateTimeRow';
import { ModalNameInput } from '@ivy/legacy/legacy/ui/theme/modal/LegacyModals';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { getDefaultFIATCurrency } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import type { DrawableRes } from '@ivy/R/drawable';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { CreateLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/CreateLoanRecordData';
import { EditLoanRecordData } from '@ivy/wallet/domain/deprecated/logic/model/EditLoanRecordData';
import { findContrastTextColor, toComposeColor } from '@ivy/wallet/ui/theme/IvyColors';
import { ItemIconSDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyCheckboxWithText } from '@ivy/wallet/ui/theme/components/IvyCheckbox';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import { AccountModal, AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import { AmountModal } from '@ivy/wallet/ui/theme/modal/edit/AmountModal';
import { DeleteModal } from './DeleteModal';
import { IvyModal } from './IvyModal';
import { ModalAddSave, ModalDelete, ModalTitle } from './IvyModalComponents';
import { ModalAmountSection } from './IvyModalDomainComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface LoanRecordModalData {
  readonly loanRecord: LoanRecord | null;
  readonly baseCurrency: string;
  readonly loanAccountCurrencyCode: string | null;
  readonly selectedAccount: LegacyAccount | null;
  readonly createLoanRecordTransaction: boolean;
  readonly isLoanInterest: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function LoanRecordModalData(
  p: Omit<
    LoanRecordModalData,
    'loanAccountCurrencyCode' | 'selectedAccount' | 'createLoanRecordTransaction' | 'isLoanInterest' | 'id'
  > & {
    loanAccountCurrencyCode?: string | null;
    selectedAccount?: LegacyAccount | null;
    createLoanRecordTransaction?: boolean;
    isLoanInterest?: boolean;
    id?: UUID;
  },
): LoanRecordModalData {
  return {
    loanRecord: p.loanRecord,
    baseCurrency: p.baseCurrency,
    loanAccountCurrencyCode: p.loanAccountCurrencyCode ?? null,
    selectedAccount: p.selectedAccount ?? null,
    createLoanRecordTransaction: p.createLoanRecordTransaction ?? false,
    isLoanInterest: p.isLoanInterest ?? false,
    id: p.id ?? UUID.randomUUID(),
  };
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const LoanRecordModal = overlayComposable(function LoanRecordModal({
  modal,
  dateTime: dateTimeParam,
  onSetDate,
  onSetTime,
  onCreate,
  onEdit,
  onDelete,
  dismiss,
  accounts = [],
  onCreateAccount = () => {},
}: {
  modal: LoanRecordModalData | null;
  dateTime: Instant;
  onSetDate: () => void;
  onSetTime: () => void;
  onCreate: (data: CreateLoanRecordData) => void;
  onEdit: (data: EditLoanRecordData) => void;
  onDelete: (loanRecord: LoanRecord) => void;
  dismiss: () => void;
  accounts?: readonly LegacyAccount[];
  onCreateAccount?: (data: CreateAccountData) => void;
}) {
  const initialRecord = modal?.loanRecord ?? null;

  const noteTextFieldValue = remember(
    () => mutableStateOf(selectEndTextFieldValue(initialRecord?.note ?? null)),
    [modal],
  );
  const currencyCode = remember(() => mutableStateOf(modal?.baseCurrency ?? ''), [modal]);
  const amount = remember(() => mutableStateOf(modal?.loanRecord?.amount ?? 0.0), [modal]);
  const selectedAcc = remember(() => mutableStateOf<LegacyAccount | null>(modal?.selectedAccount ?? null), [modal]);
  const createLoanRecordTrans = remember(() => mutableStateOf(modal?.createLoanRecordTransaction ?? false), [modal]);
  const loanInterest = remember(() => mutableStateOf(modal?.isLoanInterest ?? false), [modal]);
  const reCalculate = remember(() => mutableStateOf(false), [modal]);
  const reCalculateVisible = remember(
    () =>
      mutableStateOf(
        modal?.loanAccountCurrencyCode != null && modal.loanAccountCurrencyCode !== modal.baseCurrency,
      ),
    [modal],
  );
  const loanRecordType = remember(
    () => mutableStateOf(modal?.loanRecord?.loanRecordType ?? LoanRecordType.DECREASE),
    [modal],
  );

  // NOTE(port): Kotlin shadows the `dateTime` parameter with this local `var`.
  const dateTime: Instant = modal?.loanRecord?.dateTime ?? dateTimeParam;
  const amountModalVisible = remember(() => mutableStateOf(false));
  const deleteModalVisible = remember(() => mutableStateOf(false), [modal]);
  const accountModalData = remember(() => mutableStateOf<AccountModalData | null>(null));
  const accountChangeConformationModal = remember(() => mutableStateOf(false));

  const amountModalId = remember(() => UUID.randomUUID(), [modal, amount.value]);

  return (
    <>
      <IvyModal
        id={modal?.id ?? null}
        visible={modal != null}
        dismiss={dismiss}
        shiftIfKeyboardShown={true}
        PrimaryAction={() => (
          <ModalAddSave
            item={initialRecord}
            enabled={amount.value > 0 && selectedAcc.value != null}
            // enabled = amount > 0 && ((createLoanRecordTrans && selectedAcc != null) || !createLoanRecordTrans)
            onClick={() => {
              accountChangeConformationModal.value =
                initialRecord != null &&
                nn(modal).selectedAccount != null &&
                nn(modal).baseCurrency !== currencyCode.value &&
                currencyCode.value !== nn(modal).loanAccountCurrencyCode;

              if (!accountChangeConformationModal.value) {
                save({
                  loanRecord: initialRecord,
                  noteTextFieldValue: noteTextFieldValue.value,
                  amount: amount.value,
                  dateTime: dateTime,
                  loanRecordInterest: loanInterest.value,
                  selectedAccount: selectedAcc.value,
                  createLoanRecordTransaction: createLoanRecordTrans.value,
                  reCalculateAmount: reCalculate.value,
                  loanRecordType: loanRecordType.value,

                  onCreate: onCreate,
                  onEdit: onEdit,
                  dismiss: dismiss,
                });
              }
            }}
          />
        )}
      >
        <LoanRecordModalContent
          modal={modal}
          initialRecord={initialRecord}
          dateTime={dateTime}
          onSetDate={onSetDate}
          onSetTime={onSetTime}
          accounts={accounts}
          noteTextFieldValue={noteTextFieldValue}
          currencyCode={currencyCode}
          amount={amount}
          selectedAcc={selectedAcc}
          createLoanRecordTrans={createLoanRecordTrans}
          loanInterest={loanInterest}
          reCalculate={reCalculate}
          reCalculateVisible={reCalculateVisible}
          loanRecordType={loanRecordType}
          amountModalVisible={amountModalVisible}
          deleteModalVisible={deleteModalVisible}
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

      <DeleteModal
        visible={deleteModalVisible.value}
        title={stringResource(R.string.confirm_deletion)}
        description={stringResource(R.string.record_deletion_warning, noteTextFieldValue.value.text)}
        dismiss={() => {
          deleteModalVisible.value = false;
        }}
        onDelete={() => {
          if (initialRecord != null) {
            onDelete(initialRecord);
          }
          deleteModalVisible.value = false;
          reCalculate.value = false;
          dismiss();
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

      <DeleteModal
        visible={accountChangeConformationModal.value}
        title={stringResource(R.string.confirm_account_change)}
        description={stringResource(R.string.account_change_warning)}
        buttonText={stringResource(R.string.confirm)}
        iconStart={R.drawable.ic_agreed}
        dismiss={() => {
          selectedAcc.value = modal?.selectedAccount ?? selectedAcc.value;
          accountChangeConformationModal.value = false;
        }}
        onDelete={() => {
          save({
            loanRecord: initialRecord,
            noteTextFieldValue: noteTextFieldValue.value,
            amount: amount.value,
            dateTime: dateTime,
            loanRecordInterest: loanInterest.value,
            selectedAccount: selectedAcc.value,
            createLoanRecordTransaction: createLoanRecordTrans.value,
            reCalculateAmount: reCalculate.value,
            loanRecordType: loanRecordType.value,

            onCreate: onCreate,
            onEdit: onEdit,
            dismiss: dismiss,
          });

          accountChangeConformationModal.value = false;
        }}
      />
    </>
  );
});

/**
 * NOTE(port): the Kotlin content lambda of `IvyModal`, extracted because it uses `onScreenStart` (rules of hooks).
 * The `var x by remember { … }` states of `LoanRecordModal` are passed as `MutableState`s.
 */
const LoanRecordModalContent = composable(function LoanRecordModalContent({
  modal,
  initialRecord,
  dateTime,
  onSetDate,
  onSetTime,
  accounts,
  noteTextFieldValue,
  currencyCode,
  amount,
  selectedAcc,
  createLoanRecordTrans,
  loanInterest,
  reCalculate,
  reCalculateVisible,
  loanRecordType,
  amountModalVisible,
  deleteModalVisible,
  accountModalData,
}: {
  modal: LoanRecordModalData | null;
  initialRecord: LoanRecord | null;
  dateTime: Instant;
  onSetDate: () => void;
  onSetTime: () => void;
  accounts: readonly LegacyAccount[];
  noteTextFieldValue: MutableState<TextFieldValue>;
  currencyCode: MutableState<string>;
  amount: MutableState<number>;
  selectedAcc: MutableState<LegacyAccount | null>;
  createLoanRecordTrans: MutableState<boolean>;
  loanInterest: MutableState<boolean>;
  reCalculate: MutableState<boolean>;
  reCalculateVisible: MutableState<boolean>;
  loanRecordType: MutableState<LoanRecordType>;
  amountModalVisible: MutableState<boolean>;
  deleteModalVisible: MutableState<boolean>;
  accountModalData: MutableState<AccountModalData | null>;
}) {
  onScreenStart(() => {
    if (modal?.loanRecord == null) {
      amountModalVisible.value = true;
    }
  });

  const timeConverter = LocalTimeConverter.current;

  return (
    <>
      <Spacer modifier={Modifier.height(32)} />

      <Row verticalAlignment={Alignment.CenterVertically}>
        <ModalTitle
          text={initialRecord != null ? stringResource(R.string.edit_record) : stringResource(R.string.new_record)}
        />

        {initialRecord != null ? (
          <>
            <Spacer modifier={Modifier.weight(1)} />

            <ModalDelete
              onClick={() => {
                deleteModalVisible.value = true;
              }}
            />

            <Spacer modifier={Modifier.width(24)} />
          </>
        ) : null}
      </Row>

      <Spacer modifier={Modifier.height(24)} />

      <ModalNameInput
        hint={stringResource(R.string.note)}
        autoFocusKeyboard={false}
        textFieldValue={noteTextFieldValue.value}
        setTextFieldValue={(it) => {
          noteTextFieldValue.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(24)} />

      <DateTimeRow dateTime={timeConverter.toLocalDateTime(dateTime)} onEditDate={onSetDate} onEditTime={onSetTime} />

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
          currencyCode.value = it.currency ?? getDefaultFIATCurrency().currencyCode;

          reCalculateVisible.value =
            initialRecord?.convertedAmount != null &&
            selectedAcc.value != null &&
            currencyCode.value === nn(modal).baseCurrency;
          // Unchecks the Recalculate Option if Recalculate Checkbox is not visible
          reCalculate.value = !reCalculateVisible.value;

          selectedAcc.value = it;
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

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={stringResource(R.string.loan_record_type)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <LoanRecordTypeRow
        selectedRecordType={loanRecordType.value}
        onLoanRecordTypeChanged={(it) => {
          if (it === LoanRecordType.INCREASE) loanInterest.value = false;
          loanRecordType.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <IvyCheckboxWithText
        modifier={Modifier.padding({ start: 16 }).align(Alignment.Start)}
        text={stringResource(R.string.create_main_transaction)}
        checked={createLoanRecordTrans.value}
        onCheckedChange={(it) => {
          createLoanRecordTrans.value = it;
        }}
      />

      <AnimatedVisibility visible={loanRecordType.value === LoanRecordType.DECREASE}>
        <IvyCheckboxWithText
          modifier={Modifier.padding({ start: 16 }).align(Alignment.Start)}
          text={stringResource(R.string.mark_as_interest)}
          checked={loanInterest.value}
          onCheckedChange={(it) => {
            loanInterest.value = it;
          }}
        />
      </AnimatedVisibility>

      {reCalculateVisible.value ? (
        <IvyCheckboxWithText
          modifier={Modifier.padding({ start: 16, end: 8 }).align(Alignment.Start)}
          text={stringResource(R.string.recalculate_amount_with_today_exchange_rates)}
          checked={reCalculate.value}
          onCheckedChange={(it) => {
            reCalculate.value = it;
          }}
        />
      ) : null}

      <Spacer modifier={Modifier.height(16)} />

      <ModalAmountSection
        label={stringResource(R.string.enter_record_amount_uppercase)}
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

function save({
  loanRecord,
  noteTextFieldValue,
  amount,
  dateTime,
  loanRecordInterest = false,
  createLoanRecordTransaction = false,
  selectedAccount = null,
  reCalculateAmount = false,
  loanRecordType,

  onCreate,
  onEdit,
  dismiss,
}: {
  loanRecord: LoanRecord | null;
  noteTextFieldValue: TextFieldValue;
  amount: number;
  dateTime: Instant;
  loanRecordInterest?: boolean;
  createLoanRecordTransaction?: boolean;
  selectedAccount?: LegacyAccount | null;
  reCalculateAmount?: boolean;
  loanRecordType: LoanRecordType;

  onCreate: (data: CreateLoanRecordData) => void;
  onEdit: (data: EditLoanRecordData) => void;
  dismiss: () => void;
}): void {
  if (loanRecord != null) {
    const record: LoanRecord = {
      ...loanRecord,
      note: Result.getOrNull(NotBlankTrimmedString.from(noteTextFieldValue.text))?.value ?? null,
      amount: amount,
      dateTime: dateTime,
      interest: loanRecordInterest,
      accountId: selectedAccount?.id ?? null,
      loanRecordType: loanRecordType,
    };
    onEdit(
      EditLoanRecordData({
        newLoanRecord: record,
        originalLoanRecord: loanRecord,
        createLoanRecordTransaction: createLoanRecordTransaction,
        reCalculateLoanAmount: reCalculateAmount,
      }),
    );
  } else {
    onCreate(
      CreateLoanRecordData({
        note: Result.getOrNull(NotBlankTrimmedString.from(noteTextFieldValue.text))?.value ?? null,
        amount: amount,
        dateTime: dateTime,
        interest: loanRecordInterest,
        account: selectedAccount,
        createLoanRecordTransaction: createLoanRecordTransaction,
        loanRecordType: loanRecordType,
      }),
    );
  }

  dismiss();
}

const LoanRecordTypeRow = composable(function LoanRecordTypeRow({
  selectedRecordType,
  modifier = Modifier,
  onLoanRecordTypeChanged,
}: {
  selectedRecordType: LoanRecordType | null;
  modifier?: ModifierImpl;
  onLoanRecordTypeChanged: (loanRecordType: LoanRecordType) => void;
}) {
  return (
    <Row modifier={modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />
      <LoanRecordTypeItem
        modifier={Modifier}
        loanRecordType={LoanRecordType.DECREASE}
        selectedRecordType={selectedRecordType}
        onClick={(it) => {
          onLoanRecordTypeChanged(it);
        }}
      />
      <Spacer modifier={Modifier.width(8)} />
      <LoanRecordTypeItem
        modifier={Modifier}
        loanRecordType={LoanRecordType.INCREASE}
        selectedRecordType={selectedRecordType}
        onClick={(it) => {
          onLoanRecordTypeChanged(it);
        }}
      />
    </Row>
  );
});

/** NOTE(port): Kotlin `private fun LoanRecordType(…)` — renamed, it would clash with the `LoanRecordType` enum. */
const LoanRecordTypeItem = composable(function LoanRecordTypeItem({
  loanRecordType,
  selectedRecordType,
  modifier = Modifier,
  onClick,
}: {
  loanRecordType: LoanRecordType;
  selectedRecordType: LoanRecordType | null;
  modifier?: ModifierImpl;
  onClick: (loanRecordType: LoanRecordType) => void;
}) {
  const [text, iconDrawable]: readonly [string, DrawableRes] =
    loanRecordType === LoanRecordType.INCREASE
      ? [stringResource(R.string.increase_loan), R.drawable.ic_donate_plus]
      : [stringResource(R.string.decrease_loan), R.drawable.ic_donate_minus];
  const selected = selectedRecordType === loanRecordType;
  const medium = UI.colors.medium;
  const rFull = UI.shapes.rFull;
  const selectedColor = UI.colors.green1;
  return (
    <Row
      modifier={modifier
        .clip(UI.shapes.rFull)
        .thenIf(!selected, (m) => m.border(2, medium, rFull))
        .thenIf(selected, (m) => m.background(selectedColor, rFull))
        .clickable(() => {
          onClick(loanRecordType);
        })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(12)} />

      <ItemIconSDefaultIcon defaultIcon={iconDrawable} iconName={null} tint={UI.colors.pureInverse} />

      <Spacer modifier={Modifier.width(4)} />

      <Text
        modifier={Modifier.padding({ vertical: 10 })}
        text={text}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />
      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

const AccountsRow = composable(function AccountsRow({
  accounts,
  selectedAccount,
  onSelectedAccountChanged,
  onAddNewAccount,
  modifier = Modifier,
  childrenTestTag = null,
}: {
  accounts: readonly LegacyAccount[];
  selectedAccount: LegacyAccount | null;
  onSelectedAccountChanged: (account: LegacyAccount) => void;
  onAddNewAccount: () => void;
  modifier?: ModifierImpl;
  childrenTestTag?: string | null;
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

  if (TestingContext.inTest) return null; // fix broken tests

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

// @Preview Preview omitted
