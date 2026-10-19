import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, remember, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import type { TextFieldValue } from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Color, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { IvyColorPicker } from '@ivy/domain/legacy/ui/IvyColorPicker';
import { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { toLowerCaseLocal, toUpperCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { Gray, Ivy } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyCheckboxWithText } from '@ivy/wallet/ui/theme/components/IvyCheckbox';
import { ChooseIconModal } from '@ivy/wallet/ui/theme/modal/ChooseIconModal';
import { CurrencyModal } from '@ivy/wallet/ui/theme/modal/CurrencyModal';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalAddSave, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';
import { ModalAmountSection } from '@ivy/wallet/ui/theme/modal/IvyModalDomainComponents';
import { AmountModal } from './AmountModal';
import { IconNameRow } from './CategoryModal';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface AccountModalData {
  readonly account: Account | null;
  readonly baseCurrency: string;
  readonly balance: number;
  readonly adjustBalanceMode: boolean;
  readonly forceNonZeroBalance: boolean;
  readonly autoFocusKeyboard: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function AccountModalData(
  p: Omit<AccountModalData, 'adjustBalanceMode' | 'forceNonZeroBalance' | 'autoFocusKeyboard' | 'id'> & {
    adjustBalanceMode?: boolean;
    forceNonZeroBalance?: boolean;
    autoFocusKeyboard?: boolean;
    id?: UUID;
  },
): AccountModalData {
  return {
    adjustBalanceMode: false,
    forceNonZeroBalance: false,
    autoFocusKeyboard: true,
    id: UUID.randomUUID(),
    ...p,
  };
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const AccountModal = overlayComposable(function AccountModal({
  modal,
  onCreateAccount,
  onEditAccount,
  dismiss,
}: {
  modal: AccountModalData | null;
  onCreateAccount: (data: CreateAccountData) => void;
  onEditAccount: (account: Account, balance: number) => void;
  dismiss: () => void;
}) {
  const account = modal?.account ?? null;
  const nameTextFieldValue = remember(() => mutableStateOf(selectEndTextFieldValue(account?.name ?? null)), [modal]);
  const color = remember(
    () => mutableStateOf<ComposeColor>(account?.color != null ? Color(account.color) : Ivy),
    [modal],
  );
  const amount = remember(() => mutableStateOf(modal?.balance ?? 0.0), [modal]);
  const currencyCode = remember(() => mutableStateOf(account?.currency ?? modal?.baseCurrency ?? ''), [modal]);
  const icon = remember(() => mutableStateOf(account?.icon ?? null), [modal]);
  const includeInBalance = remember(() => mutableStateOf(account?.includeInBalance ?? true), [modal]);

  const amountModalVisible = remember(() => mutableStateOf(false));
  const currencyModalVisible = remember(() => mutableStateOf(false));
  const chooseIconModalVisible = remember(() => mutableStateOf(false), [modal]);

  const forceNonZeroBalance = modal?.forceNonZeroBalance ?? false;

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
            item={modal?.account ?? null}
            enabled={isNotNullOrBlank(nameTextFieldValue.value.text) && (!forceNonZeroBalance || amount.value > 0)}
            onClick={() => {
              save(
                account,
                nameTextFieldValue.value,
                currencyCode.value,
                color.value,
                icon.value,
                amount.value,
                includeInBalance.value,

                onCreateAccount,
                onEditAccount,
                dismiss,
              );
            }}
          />
        )}
      >
        {/* NOTE(port): `onScreenStart` inside the modal content runs when the content enters composition. */}
        <OnScreenStart
          start={() => {
            if (modal?.adjustBalanceMode === true) {
              amountModalVisible.value = true;
            }
          }}
        />

        <Spacer modifier={Modifier.height(32)} />

        <ModalTitle
          text={modal?.account != null ? stringResource(R.string.edit_account) : stringResource(R.string.new_account)}
        />

        <Spacer modifier={Modifier.height(24)} />

        <IconNameRow
          hint={stringResource(R.string.account_name)}
          defaultIcon={R.drawable.ic_custom_account_m}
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

        <IvyColorPicker
          selectedColor={color.value}
          onColorSelected={(it) => {
            color.value = it;
          }}
        />

        <Spacer modifier={Modifier.height(40)} />

        <ModalAmountSection
          Header={() => (
            <>
              <Spacer modifier={Modifier.height(16)} />

              <AccountCurrency
                currencyCode={currencyCode.value}
                onClick={() => {
                  currencyModalVisible.value = true;
                }}
              />

              <Spacer modifier={Modifier.height(16)} />

              <IvyCheckboxWithText
                modifier={Modifier.padding({ start: 16 }).align(Alignment.Start)}
                text={stringResource(R.string.include_account)}
                checked={includeInBalance.value}
                onCheckedChange={(it) => {
                  includeInBalance.value = it;
                }}
              />
            </>
          )}
          label={stringResource(R.string.enter_account_balance).toUpperCase()}
          currency={currencyCode.value}
          amount={amount.value}
          amountPaddingTop={40}
          amountPaddingBottom={40}
          showAmountModal={() => {
            amountModalVisible.value = true;
          }}
        />
      </IvyModal>

      <AmountModal
        id={amountModalId}
        visible={amountModalVisible.value}
        currency={currencyCode.value}
        initialAmount={amount.value}
        showPlusMinus={true}
        dismiss={() => {
          amountModalVisible.value = false;
        }}
        onAmountChanged={(newAmount) => {
          amount.value = newAmount;

          if (modal?.adjustBalanceMode === true) {
            save(
              account,
              nameTextFieldValue.value,
              currencyCode.value,
              color.value,
              icon.value,
              newAmount,
              includeInBalance.value,

              onCreateAccount,
              onEditAccount,
              dismiss,
            );
          }
        }}
      />

      {/* val context = LocalContext.current (unused) */}
      <CurrencyModal
        title={stringResource(R.string.choose_currency)}
        initialCurrency={IvyCurrency.fromCode(currencyCode.value)}
        visible={currencyModalVisible.value}
        dismiss={() => {
          currencyModalVisible.value = false;
        }}
        onSetCurrency={(it) => {
          currencyCode.value = it;

          //        if (IvyCurrency.fromCode(it)?.isCrypto == true) {
          //            if (getCustomIconId(context = context, iconName = it, size = "m") != null) {
          //                icon = it
          //            }
          //        }
        }}
      />

      <ChooseIconModal
        visible={chooseIconModalVisible.value}
        initialIcon={icon.value ?? 'account'}
        color={color.value}
        dismiss={() => {
          chooseIconModalVisible.value = false;
        }}
        onIconChosen={(it) => {
          icon.value = it;
        }}
      />
    </>
  );
});

/** NOTE(port): hosts `onScreenStart { }` called from a modal content lambda (rules of hooks). */
const OnScreenStart = composable(function OnScreenStart({ start }: { start: () => void }) {
  onScreenStart(start);
  return null;
});

function save(
  account: Account | null,
  nameTextFieldValue: TextFieldValue,
  currency: string,
  color: ComposeColor,
  icon: string | null,
  amount: number,
  includeInBalance: boolean,

  onCreateAccount: (data: CreateAccountData) => void,
  onEditAccount: (account: Account, balance: number) => void,
  dismiss: () => void,
): void {
  if (account != null) {
    onEditAccount(
      {
        ...account,
        name: nameTextFieldValue.text.trim(),
        currency: currency,
        includeInBalance: includeInBalance,
        icon: icon,
        color: color.toArgb(),
      },
      amount,
    );
  } else {
    onCreateAccount(
      CreateAccountData({
        name: nameTextFieldValue.text.trim(),
        currency: currency,
        color: color,
        icon: icon,
        balance: amount,
        includeBalance: includeInBalance,
      }),
    );
  }

  dismiss();
}

const AccountCurrency = composable(function AccountCurrency({
  currencyCode,

  onClick,
}: {
  currencyCode: string;

  onClick: () => void;
}) {
  const currencyName = IvyCurrency.fromCode(currencyCode)?.name ?? '';
  return (
    <Row
      modifier={Modifier.padding({ horizontal: 16 })
        .background(UI.colors.medium, UI.shapes.r4)
        .clip(UI.shapes.r4)
        .clickable(() => {
          onClick();
        })
        .padding({ vertical: 24 })
        .testTag('account_modal_currency')}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(32)} />

      <Text
        text={toUpperCaseLocal(currencyCode)}
        style={UI.typo.b1.style({
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.weight(1)} />

      <Text
        text={toLowerCaseLocal(`-${currencyName}`)}
        style={UI.typo.b2.style({
          fontWeight: FontWeight.SemiBold,
          color: Gray,
        })}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

// @Preview Preview omitted
