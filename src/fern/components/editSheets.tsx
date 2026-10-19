/**
 * Create/edit forms in sheets, producing exactly what the legacy `AccountModal` / `CategoryModal` produced:
 * - `AccountEditSheet`: create → `CreateAccountData`; edit → the edited legacy `Account` + the new balance.
 * - `CategoryEditSheet`: create → `CreateCategoryData`; edit → the edited `Category`.
 *
 *   <AccountEditSheet visible={open} onDismiss={…} account={null} baseCurrency={baseCurrency}
 *     onCreate={(data) => onEvent(OnboardingEvent.CreateAccount({ data }))}
 *     onEdit={(account, newBalance) => onEvent(OnboardingEvent.EditAccount({ account, newBalance }))} />
 *   // VMs that hold `AccountModalData | null` / `CategoryModalData | null`:
 *   <AccountEditSheet {...accountEditPropsFrom(state.accountModalData)} onDismiss={…} onCreate={…} onEdit={…} />
 */
import * as Result from 'effect/Result';
import { useState, type ReactNode } from 'react';
import { stringResource } from '@ivy/compose/resources';
import { Color } from '@ivy/compose/ui/graphics';
import type { Category } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { Button, Card, Icons, ListRow, Sheet, Switch, useFern } from '@ivy/fern/ui';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import type { AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import { AmountSheet } from './amount';
import { DEFAULT_ITEM_COLOR } from './data/colors';
import { AmountField, FormLabel, IconNameField } from './fields';
import { useOpenSession } from './internal';
import { ColorSwatches, CurrencyPicker, IconPicker } from './pickers';

/** `Color(argb).toArgb()` — the signed int the Kotlin app stored. */
function normalizeArgb(argb: number): number {
  return Color(argb).toArgb();
}

// ---------------------------------------------------------------- AccountEditSheet

export interface AccountEditSheetProps {
  visible: boolean;
  onDismiss: () => void;
  /** null → create a new account */
  account: Account | null;
  /** currency preselected for a new account */
  baseCurrency: string;
  /** the balance to start from (edit: the account's current balance; default 0) */
  balance?: number;
  /** open straight into the balance keypad and save as soon as the amount is set (Kotlin `adjustBalanceMode`) */
  adjustBalanceMode?: boolean;
  /** saving needs a balance > 0 (Kotlin `forceNonZeroBalance`) */
  forceNonZeroBalance?: boolean;
  /** focus the name field on open (default true; Kotlin `autoFocusKeyboard`) */
  autoFocus?: boolean;
  /** create only: prefill the form (e.g. an onboarding suggestion) */
  initial?: { name?: string; color?: number; icon?: string | null; currency?: string };
  onCreate: (data: CreateAccountData) => void;
  /** edited account (name, currency, color, icon, includeInBalance) + the balance from the form */
  onEdit?: (account: Account, newBalance: number) => void;
}

/** The sheet props a VM's `AccountModalData | null` describes. */
export function accountEditPropsFrom(
  modal: AccountModalData | null,
): Pick<
  AccountEditSheetProps,
  'visible' | 'account' | 'baseCurrency' | 'balance' | 'adjustBalanceMode' | 'forceNonZeroBalance' | 'autoFocus'
> {
  return {
    visible: modal != null,
    account: modal?.account ?? null,
    baseCurrency: modal?.baseCurrency ?? '',
    balance: modal?.balance ?? 0,
    adjustBalanceMode: modal?.adjustBalanceMode ?? false,
    forceNonZeroBalance: modal?.forceNonZeroBalance ?? false,
    autoFocus: modal?.autoFocusKeyboard ?? true,
  };
}

export function AccountEditSheet(props: AccountEditSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <AccountEditSheetBody key={session} {...props} />;
}

function AccountEditSheetBody({
  visible,
  onDismiss,
  account: accountProp,
  baseCurrency,
  balance: initialBalance = 0,
  adjustBalanceMode = false,
  forceNonZeroBalance = false,
  autoFocus = true,
  initial,
  onCreate,
  onEdit,
}: AccountEditSheetProps): ReactNode {
  const { space } = useFern();
  // The body is keyed by the open session: keep the account it opened with while the sheet animates out, so the
  // title doesn't flip to "New account" when the caller's modal data turns null.
  const [openedAccount] = useState(accountProp);
  const account = visible ? accountProp : openedAccount;
  const [name, setName] = useState(account?.name ?? initial?.name ?? '');
  const [color, setColor] = useState(account?.color ?? initial?.color ?? DEFAULT_ITEM_COLOR);
  const [icon, setIcon] = useState<string | null>(account != null ? account.icon : (initial?.icon ?? null));
  const [currency, setCurrency] = useState(account?.currency ?? initial?.currency ?? baseCurrency);
  const [balance, setBalance] = useState(initialBalance);
  const [includeInBalance, setIncludeInBalance] = useState(account?.includeInBalance ?? true);
  const [iconOpen, setIconOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [amountOpen, setAmountOpen] = useState(visible && adjustBalanceMode);

  const enabled = isNotNullOrBlank(name) && (!forceNonZeroBalance || balance > 0);

  const save = (amount: number): void => {
    if (account != null) {
      onEdit?.(
        {
          ...account,
          name: name.trim(),
          currency,
          includeInBalance,
          icon,
          color: normalizeArgb(color),
        },
        amount,
      );
    } else {
      onCreate(
        CreateAccountData({
          name: name.trim(),
          currency,
          color: Color(color),
          icon,
          balance: amount,
          includeBalance: includeInBalance,
        }),
      );
    }
    onDismiss();
  };

  const currencyName = currency !== '' ? (IvyCurrency.fromCode(currency)?.name ?? '') : '';

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title={account != null ? stringResource(R.string.edit_account) : stringResource(R.string.new_account)}
        footer={
          <Button
            label={account != null ? stringResource(R.string.save) : stringResource(R.string.add)}
            onPress={() => save(balance)}
            disabled={!enabled}
            fullWidth
          />
        }
      >
        <IconNameField
          icon={icon}
          defaultIcon="account"
          color={color}
          name={name}
          onName={setName}
          placeholder={stringResource(R.string.account_name)}
          autoFocus={autoFocus && !adjustBalanceMode}
          onPickIcon={() => setIconOpen(true)}
        />

        <FormLabel>{stringResource(R.string.choose_color)}</FormLabel>
        <ColorSwatches selected={color} onSelect={setColor} />

        <FormLabel>{stringResource(R.string.enter_account_balance)}</FormLabel>
        <AmountField
          amount={balance}
          currency={currency}
          label={stringResource(R.string.enter_account_balance)}
          onPress={() => setAmountOpen(true)}
        />

        <Card padding={0} style={{ marginTop: space.m }}>
          <ListRow
            title={stringResource(R.string.choose_currency)}
            icon={Icons.Coins}
            value={currencyName !== '' ? `${currency} · ${currencyName}` : currency}
            chevron
            onPress={() => setCurrencyOpen(true)}
          />
          <ListRow
            title={stringResource(R.string.include_account)}
            icon={Icons.Wallet}
            trailing={
              <Switch
                value={includeInBalance}
                onChange={setIncludeInBalance}
                label={stringResource(R.string.include_account)}
              />
            }
            onPress={() => setIncludeInBalance(!includeInBalance)}
          />
        </Card>
      </Sheet>

      <IconPicker
        visible={iconOpen}
        onDismiss={() => setIconOpen(false)}
        selected={icon ?? 'account'}
        color={color}
        onSelect={setIcon}
      />
      <CurrencyPicker
        visible={currencyOpen}
        onDismiss={() => setCurrencyOpen(false)}
        selected={currency}
        onSelect={(code) => setCurrency(code)}
      />
      <AmountSheet
        visible={amountOpen}
        onDismiss={() => setAmountOpen(false)}
        title={stringResource(R.string.enter_account_balance)}
        currency={currency}
        initialAmount={balance}
        allowNegative
        requireValue={false}
        onConfirm={(amount) => {
          setBalance(amount);
          if (adjustBalanceMode) save(amount);
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------- CategoryEditSheet

export interface CategoryEditSheetProps {
  visible: boolean;
  onDismiss: () => void;
  /** null → create a new category */
  category: Category | null;
  /** focus the name field on open (default true; Kotlin `autoFocusKeyboard`) */
  autoFocus?: boolean;
  /** create only: prefill the form (e.g. an onboarding suggestion) */
  initial?: { name?: string; color?: number; icon?: string | null };
  onCreate: (data: CreateCategoryData) => void;
  /** the edited category (name, color, icon) */
  onEdit?: (updatedCategory: Category) => void;
}

/** The sheet props a VM's `CategoryModalData | null` describes. */
export function categoryEditPropsFrom(
  modal: CategoryModalData | null,
): Pick<CategoryEditSheetProps, 'visible' | 'category' | 'autoFocus'> {
  return {
    visible: modal != null,
    category: modal?.category ?? null,
    autoFocus: modal?.autoFocusKeyboard ?? true,
  };
}

export function CategoryEditSheet(props: CategoryEditSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <CategoryEditSheetBody key={session} {...props} />;
}

function CategoryEditSheetBody({
  visible,
  onDismiss,
  category: categoryProp,
  autoFocus = true,
  initial,
  onCreate,
  onEdit,
}: CategoryEditSheetProps): ReactNode {
  // keep the category the sheet opened with while it animates out (see AccountEditSheetBody)
  const [openedCategory] = useState(categoryProp);
  const category = visible ? categoryProp : openedCategory;
  const [name, setName] = useState(category?.name.value ?? initial?.name ?? '');
  const [color, setColor] = useState(category?.color.value ?? initial?.color ?? DEFAULT_ITEM_COLOR);
  const [icon, setIcon] = useState<string | null>(
    category != null ? (category.icon?.id ?? null) : (initial?.icon ?? null),
  );
  const [iconOpen, setIconOpen] = useState(false);

  const save = (): void => {
    if (category != null) {
      const newName = Result.getOrNull(NotBlankTrimmedString.from(name.trim()));
      if (newName != null) {
        onEdit?.({
          ...category,
          name: newName,
          color: ColorInt(normalizeArgb(color)),
          icon: icon != null ? IconAsset.unsafe(icon) : null,
        });
      }
    } else {
      onCreate(CreateCategoryData({ name: name.trim(), color: Color(color), icon }));
    }
    onDismiss();
  };

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title={category != null ? stringResource(R.string.edit_category) : stringResource(R.string.create_category)}
        footer={
          <Button
            label={category != null ? stringResource(R.string.save) : stringResource(R.string.add)}
            onPress={save}
            disabled={!isNotNullOrBlank(name)}
            fullWidth
          />
        }
      >
        <IconNameField
          icon={icon}
          defaultIcon="category"
          color={color}
          name={name}
          onName={setName}
          placeholder={stringResource(R.string.category_name)}
          autoFocus={autoFocus}
          onPickIcon={() => setIconOpen(true)}
        />
        <FormLabel>{stringResource(R.string.choose_color)}</FormLabel>
        <ColorSwatches selected={color} onSelect={setColor} />
      </Sheet>

      <IconPicker
        visible={iconOpen}
        onDismiss={() => setIconOpen(false)}
        selected={icon ?? 'category'}
        color={color}
        onSelect={setIcon}
      />
    </>
  );
}
