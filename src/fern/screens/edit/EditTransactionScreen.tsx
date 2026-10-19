// UI: Fresh UI (Fern). Logic 1:1 with Kotlin `EditTransactionScreen` (events, create-flow focus order, Save/Pay/Get
// action rules, loan account-change confirmation, "add planned date" hand-off); the layout is the new design.
import * as Effect from 'effect/Effect';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { TextFieldValue } from '@ivy/compose/textinput';
import type { Category } from '@ivy/data/model/Category';
import {
  AccountEditSheet,
  AccountPicker,
  AmountSheet,
  CategoryEditSheet,
  CategoryPicker,
  TagPicker,
  timeServices,
  useOpenSession,
} from '@ivy/fern/components';
import {
  Banner,
  Button,
  Chip,
  Dialog,
  FText,
  IconButton,
  Icons,
  ItemIcon,
  MoneyText,
  Screen,
  Segmented,
  Sheet,
  Spinner,
  Tappable,
  TextField,
  TopBar,
  useFern,
  type FernIcon,
  type MoneyKind,
} from '@ivy/fern/ui';
import { take } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { EditPlannedScreen, type EditTransactionScreen as EditTransactionScreenData } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { shouldFocusAmount, shouldFocusCategory, shouldFocusTitle } from '@ivy/transaction/EditTransactionScreen';
import { EditTransactionViewEvent as E } from '@ivy/transaction/EditTransactionViewEvent';
import { EditTransactionViewModel } from '@ivy/transaction/EditTransactionViewModel';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { SUGGESTIONS_LIMIT } from '@ivy/wallet/domain/deprecated/logic/SmartTitleSuggestionsLogic';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import { EditIcons, FieldGroup, FieldIcon, FieldRow, modalDataOf } from './parts';

type Picker = 'amount' | 'account' | 'toAccount' | 'category' | 'tags' | 'description' | 'exchangeRate' | null;

const KIND: Record<TransactionType, Exclude<MoneyKind, 'neutral'>> = {
  [TransactionType.INCOME]: 'income',
  [TransactionType.EXPENSE]: 'expense',
  [TransactionType.TRANSFER]: 'transfer',
};

/** Kotlin `EditTransactionScreen(screen)`. */
export const EditTransactionScreen = composable(function EditTransactionScreen({
  screen,
}: {
  screen: EditTransactionScreenData;
}): ReactNode {
  const viewModel = screenScopedViewModel(EditTransactionViewModel);
  const state = viewModel.uiState();
  const onEvent = (event: E): void => viewModel.onEvent(event);

  LaunchedEffect([], () => Effect.sync(() => viewModel.start(screen)));

  const nav = navigation();
  const { colors, radius, space, motion } = useFern();
  const { converter, provider, formatter } = timeServices();

  const editMode = screen.initialTransactionId != null;
  const type = state.transactionType;
  const loan = state.displayLoanHelper;
  const kind = KIND[type];

  // Kotlin `onScreenStart { if (initialTransactionId == null) amountModalShown = true }`
  const [open, setOpen] = useState<Picker>(editMode ? null : 'amount');
  // Kotlin `categoryModalData`; the data stays while the sheet animates out
  const [categoryModal, setCategoryModal] = useState<CategoryModalData | null>(null);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const showCategoryModal = (category: Category | null): void => {
    setCategoryModal(modalDataOf(category));
    setCategoryModalVisible(true);
  };
  const [accountModalVisible, setAccountModalVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  // loan transaction moved to an account of another currency → confirm first (Kotlin `accountChangeModal`)
  const [pendingAccount, setPendingAccount] = useState<Account | null>(null);

  // Kotlin `titleTextFieldValue = remember(initialTitle) { … }`
  const [title, setTitle] = useState(state.initialTitle ?? '');
  const [titleKey, setTitleKey] = useState(state.initialTitle);
  if (titleKey !== state.initialTitle) {
    setTitleKey(state.initialTitle);
    setTitle(state.initialTitle ?? '');
  }

  const scrollRef = useRef<ScrollViewInstance>(null);
  const titleRef = useRef<TextInputInstance>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (focusTimer.current != null) clearTimeout(focusTimer.current);
    },
    [],
  );
  /** Kotlin `titleFocus.requestFocus()` — after the closing sheet has animated out. */
  const focusTitle = (): void => {
    if (focusTimer.current != null) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => titleRef.current?.focus(), motion.slow + 80);
  };

  // Pickers call `onSelect`/`onConfirm` before `onDismiss`: only close the sheet that is still open, so the next step
  // of the create flow (amount → category → title) isn't overridden.
  const closeIf = (which: Exclude<Picker, null>) => (): void =>
    setOpen((current) => (current === which ? null : current));

  const save = (closeScreen: boolean): void => {
    Keyboard.dismiss(); // Kotlin `view.hideKeyboard()`
    onEvent(E.Save({ closeScreen }));
  };

  const changeTitle = (text: string): void => {
    setTitle(text);
    onEvent(E.OnTitleChanged({ newTitle: text }));
  };

  const onAmountConfirmed = (amount: number): void => {
    onEvent(E.OnAmountChanged({ newAmount: amount }));
    if (shouldFocusCategory(state.category)) {
      setOpen('category');
    } else if (shouldFocusTitle(new TextFieldValue(title), type)) {
      focusTitle();
    }
  };

  const onCategoryPicked = (category: Category): void => {
    onEvent(E.OnCategoryChanged({ newCategory: category }));
    if (shouldFocusTitle(new TextFieldValue(title), type)) {
      focusTitle();
    } else if (shouldFocusAmount(state.amount)) {
      setOpen('amount');
    }
  };

  const onAccountPicked = (account: Account): void => {
    if (loan.isLoan && (state.account?.currency ?? null) !== account.currency) {
      setPendingAccount(account);
    } else {
      onEvent(E.OnAccountChanged({ newAccount: account }));
    }
  };

  const pickDueDate = (): void => {
    const dueDate = state.dueDate;
    if (dueDate == null) return;
    ivyWalletCtx().datePicker(null, null, converter.toLocalDate(dueDate), (date) =>
      onEvent(E.OnDueDateChanged({ newDueDate: date.atTime(12, 0) })),
    );
  };

  const addPlannedDate = (): void => {
    nav.back();
    nav.navigateTo(
      EditPlannedScreen({
        plannedPaymentRuleId: null,
        type,
        amount: state.amount,
        accountId: state.account?.id ?? null,
        categoryId: state.category?.id.value ?? null,
        title,
        description: state.description,
      }),
    );
  };

  // ---------------------------------------------------------------- derived

  // Kotlin hides the type switch for loan records and for transfers. A transfer without a destination account yet
  // can still switch back (no `toAccountId` would be saved), see report.
  const typeLocked = loan.isLoanRecord || (type === TransactionType.TRANSFER && state.toAccount != null);

  const accountLabel =
    type === TransactionType.INCOME
      ? stringResource(R.string.add_money_to)
      : type === TransactionType.EXPENSE
        ? stringResource(R.string.pay_with)
        : stringResource(R.string.from);

  const exchange = state.customExchangeRateState;
  const showConverted =
    type === TransactionType.TRANSFER && exchange.convertedAmount != null && exchange.toCurrencyCode != null;
  const showExchangeCard = type === TransactionType.TRANSFER && exchange.showCard;
  const exchangeToCurrency = exchange.toCurrencyCode ?? state.currency;

  const selectedTagIds = state.transactionAssociatedTags;
  const selectedTagNames = state.tags
    .filter((tag) => selectedTagIds.some((id) => id.value === tag.id.value))
    .map((tag) => tag.name.value);

  const suggestions = take([...state.titleSuggestions], SUGGESTIONS_LIMIT);

  const showDateTime = state.dueDate == null || state.dateTime != null;
  const localDateTime = converter.toLocalDateTime(state.dateTime ?? provider.utcNow());
  const dateText = formatter.format(localDateTime, TimeFormatter.Style.DateOnly({ includeWeekDay: false }));
  const timeText = formatter.format(localDateTime.toLocalTime());

  const showAddPlanned = state.dueDate == null && type !== TransactionType.TRANSFER && state.dateTime == null;

  const titleHint =
    type === TransactionType.INCOME
      ? stringResource(R.string.income_title)
      : type === TransactionType.EXPENSE
        ? stringResource(R.string.expense_title)
        : stringResource(R.string.transfer_title);

  // Kotlin `EditBottomSheet.ActionButton`
  let primary: { label: string; icon: FernIcon; onPress: () => void };
  if (editMode) {
    if (state.dueDate != null) {
      primary = state.hasChanges
        ? {
            label: stringResource(R.string.save),
            icon: Icons.Check,
            onPress: () => {
              save(false);
              onEvent(E.SetHasChanges({ hasChangesValue: false }));
            },
          }
        : {
            label: type === TransactionType.EXPENSE ? stringResource(R.string.pay) : stringResource(R.string.get),
            icon: Icons.Success,
            onPress: () => onEvent(E.OnPayPlannedPayment),
          };
    } else {
      primary = { label: stringResource(R.string.save), icon: Icons.Check, onPress: () => save(true) };
    }
  } else {
    primary = { label: stringResource(R.string.add), icon: Icons.Add, onPress: () => save(true) };
  }

  const busy = state.backgroundProcessingStarted;

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={editMode ? 'Edit transaction' : 'New transaction'}
          onBack={() => nav.back()}
          backIcon={Icons.Close}
          actions={
            editMode ? (
              <>
                <IconButton icon={Icons.Copy} label="Duplicate" onPress={() => onEvent(E.Duplicate)} disabled={busy} />
                <IconButton
                  icon={Icons.Delete}
                  label={stringResource(R.string.delete)}
                  onPress={() => setDeleteVisible(true)}
                  color={colors.danger}
                  disabled={busy}
                />
              </>
            ) : undefined
          }
        />
      }
      footer={
        <Button
          label={primary.label}
          icon={primary.icon}
          onPress={primary.onPress}
          loading={busy}
          disabled={busy}
          size="l"
          fullWidth
        />
      }
    >
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxxl, gap: space.l }}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------------------------------------------------------------- type */}
        {typeLocked ? (
          <View style={{ flexDirection: 'row' }}>
            <Chip
              label={
                type === TransactionType.INCOME
                  ? stringResource(R.string.income)
                  : type === TransactionType.EXPENSE
                    ? stringResource(R.string.expense)
                    : stringResource(R.string.transfer)
              }
              icon={
                type === TransactionType.INCOME
                  ? Icons.Income
                  : type === TransactionType.EXPENSE
                    ? Icons.Expense
                    : Icons.Transfer
              }
              selected
            />
          </View>
        ) : (
          <Segmented
            value={type}
            onChange={(newTransactionType) => onEvent(E.OnSetTransactionType({ newTransactionType }))}
            options={[
              { value: TransactionType.EXPENSE, label: stringResource(R.string.expense), icon: Icons.Expense },
              { value: TransactionType.INCOME, label: stringResource(R.string.income), icon: Icons.Income },
              { value: TransactionType.TRANSFER, label: stringResource(R.string.transfer), icon: Icons.Transfer },
            ]}
          />
        )}

        {/* ---------------------------------------------------------------- amount */}
        <Tappable
          onPress={() => setOpen('amount')}
          disabled={busy}
          accessibilityLabel={`Amount ${format(state.amount, state.currency)} ${state.currency}. Tap to change`}
          accessibilityRole="button"
          style={{
            alignItems: 'center',
            gap: space.xs,
            paddingVertical: space.xxl,
            paddingHorizontal: space.l,
            borderRadius: radius.l,
            backgroundColor: colors[`${kind}Soft` as 'incomeSoft' | 'expenseSoft' | 'transferSoft'],
          }}
        >
          <FText variant="overline" color="textMuted">
            {state.amount === 0 ? 'Tap to enter amount' : 'Amount'}
          </FText>
          <MoneyText amount={state.amount} currency={state.currency} kind={kind} size="XL" align="center" />
          {showConverted && (
            <MoneyText
              amount={exchange.convertedAmount ?? 0}
              currency={exchange.toCurrencyCode ?? ''}
              size="S"
              color="textMuted"
              align="center"
            />
          )}
        </Tappable>

        {/* ---------------------------------------------------------------- accounts */}
        <FieldGroup>
          <FieldRow
            label={accountLabel}
            value={state.account?.name ?? stringResource(R.string.account)}
            placeholder={state.account == null}
            leading={
              state.account != null ? (
                <ItemIcon iconName={state.account.icon ?? 'account'} color={state.account.color} />
              ) : (
                <FieldIcon icon={Icons.Wallet} />
              )
            }
            onPress={() => setOpen('account')}
            disabled={busy}
          />
          {type === TransactionType.TRANSFER && (
            <FieldRow
              label={stringResource(R.string.to)}
              value={state.toAccount?.name ?? stringResource(R.string.account)}
              placeholder={state.toAccount == null}
              leading={
                state.toAccount != null ? (
                  <ItemIcon iconName={state.toAccount.icon ?? 'account'} color={state.toAccount.color} />
                ) : (
                  <FieldIcon icon={Icons.Transfer} />
                )
              }
              onPress={() => setOpen('toAccount')}
              disabled={busy}
            />
          )}
        </FieldGroup>

        {/* ---------------------------------------------------------------- exchange rate */}
        {showExchangeCard && (
          <FieldGroup>
            <FieldRow
              label={stringResource(R.string.exchange_rate)}
              value={`1 ${state.currency} = ${format(
                exchange.exchangeRate,
                IvyCurrency.getDecimalPlaces(exchangeToCurrency),
              )} ${exchangeToCurrency}`}
              leading={<FieldIcon icon={Icons.Coins} />}
              onPress={() => setOpen('exchangeRate')}
              disabled={busy}
              trailing={
                <IconButton
                  icon={Icons.Refresh}
                  label="Reset exchange rate"
                  onPress={() => onEvent(E.UpdateExchangeRate({ exRate: null }))}
                  disabled={busy}
                />
              }
            />
          </FieldGroup>
        )}

        {/* ---------------------------------------------------------------- title */}
        <View style={{ gap: space.s }}>
          <TextField
            inputRef={titleRef}
            value={title}
            onChangeText={changeTitle}
            placeholder={titleHint}
            returnKeyType="next"
            onSubmitEditing={() => {
              if (shouldFocusAmount(state.amount)) {
                setOpen('amount');
              } else {
                save(true);
              }
            }}
            editable={!busy}
          />
          {suggestions.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: space.s }}
            >
              {suggestions.map((suggestion) => (
                <Chip
                  key={suggestion}
                  label={suggestion}
                  onPress={() => {
                    changeTitle(suggestion);
                    scrollRef.current?.scrollTo({ y: 0, animated: true });
                  }}
                />
              ))}
            </ScrollView>
          )}
          {loan.loanCaption != null && <Banner tone="info" icon={Icons.Loans} title={loan.loanCaption} />}
        </View>

        {/* ---------------------------------------------------------------- details */}
        <FieldGroup>
          <FieldRow
            label={stringResource(R.string.choose_category)}
            value={state.category?.name.value ?? stringResource(R.string.add_category)}
            placeholder={state.category == null}
            leading={
              state.category != null ? (
                <ItemIcon iconName={state.category.icon?.id ?? 'category'} color={state.category.color.value} />
              ) : (
                <FieldIcon icon={Icons.Categories} />
              )
            }
            onPress={() => setOpen('category')}
            disabled={busy}
          />
          <FieldRow
            label={stringResource(R.string.tags)}
            value={
              selectedTagIds.length === 0
                ? stringResource(R.string.add_tags)
                : selectedTagIds.length === 1
                  ? '1 tag'
                  : `${selectedTagIds.length} tags`
            }
            placeholder={selectedTagIds.length === 0}
            leading={<FieldIcon icon={Icons.Tags} />}
            below={
              selectedTagNames.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs }}>
                  {selectedTagNames.map((name) => (
                    <View
                      key={name}
                      style={{
                        paddingHorizontal: space.s,
                        paddingVertical: 2,
                        borderRadius: radius.pill,
                        backgroundColor: colors.accentSoft,
                      }}
                    >
                      <FText variant="caption" color="onAccentSoft">
                        {name}
                      </FText>
                    </View>
                  ))}
                </View>
              ) : undefined
            }
            onPress={() => setOpen('tags')}
            disabled={busy}
          />
          <FieldRow
            label={stringResource(R.string.description)}
            value={state.description ?? stringResource(R.string.add_description)}
            placeholder={state.description == null}
            valueLines={4}
            leading={<FieldIcon icon={EditIcons.Description} />}
            onPress={() => setOpen('description')}
            disabled={busy}
          />
        </FieldGroup>

        {/* ---------------------------------------------------------------- dates */}
        {(state.dueDate != null || showDateTime) && (
          <FieldGroup>
            {state.dueDate != null && (
              <FieldRow
                label={stringResource(R.string.planned_for)}
                value={formatter.formatLocal(state.dueDate, TimeFormatter.Style.DateOnly({ includeWeekDay: false }))}
                leading={<FieldIcon icon={Icons.Planned} color="accent" />}
                onPress={pickDueDate}
                disabled={busy}
              />
            )}
            {showDateTime && (
              <View
                style={{
                  minHeight: 64,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.m,
                  paddingHorizontal: space.l,
                  paddingVertical: space.m,
                }}
              >
                <FieldIcon icon={Icons.Calendar} />
                <FText variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
                  {stringResource(R.string.created_on)}
                </FText>
                <Chip
                  label={dateText}
                  icon={Icons.Calendar}
                  onPress={busy ? undefined : () => onEvent(E.OnChangeDate)}
                />
                <Chip label={timeText} icon={Icons.Clock} onPress={busy ? undefined : () => onEvent(E.OnChangeTime)} />
              </View>
            )}
          </FieldGroup>
        )}

        {showAddPlanned && (
          <Button
            label={stringResource(R.string.add_planned_date_payment)}
            icon={Icons.Planned}
            variant="secondary"
            onPress={addPlannedDate}
            fullWidth
          />
        )}
      </ScrollView>

      {/* ---------------------------------------------------------------- sheets */}
      <AmountSheet
        visible={open === 'amount'}
        onDismiss={closeIf('amount')}
        currency={state.currency}
        initialAmount={state.amount}
        tone={kind}
        onConfirm={onAmountConfirmed}
      />

      <AmountSheet
        visible={open === 'exchangeRate'}
        onDismiss={closeIf('exchangeRate')}
        title={stringResource(R.string.exchange_rate)}
        subtitle={`1 ${state.currency} = ? ${exchangeToCurrency}`}
        currency={exchangeToCurrency}
        initialAmount={exchange.exchangeRate}
        onConfirm={(exRate) => onEvent(E.UpdateExchangeRate({ exRate }))}
      />

      <AccountPicker
        visible={open === 'account'}
        onDismiss={closeIf('account')}
        title={accountLabel}
        accounts={state.accounts}
        baseCurrency={state.currency}
        selectedId={state.account?.id ?? null}
        onSelect={onAccountPicked}
        onAddNew={() => setAccountModalVisible(true)}
      />

      <AccountPicker
        visible={open === 'toAccount'}
        onDismiss={closeIf('toAccount')}
        title={stringResource(R.string.to)}
        accounts={state.accounts}
        baseCurrency={state.currency}
        selectedId={state.toAccount?.id ?? null}
        onSelect={(newAccount) => onEvent(E.OnToAccountChanged({ newAccount }))}
        onAddNew={() => setAccountModalVisible(true)}
      />

      <AccountEditSheet
        visible={accountModalVisible}
        onDismiss={() => setAccountModalVisible(false)}
        account={null}
        baseCurrency={state.currency}
        balance={0}
        onCreate={(data) => onEvent(E.CreateAccount({ data }))}
      />

      <CategoryPicker
        visible={open === 'category'}
        onDismiss={closeIf('category')}
        categories={state.categories}
        selectedId={state.category?.id.value ?? null}
        onSelect={onCategoryPicked}
        onClear={() => onEvent(E.OnCategoryChanged({ newCategory: null }))}
        onAddNew={() => showCategoryModal(null)}
        onEdit={showCategoryModal}
      />

      <CategoryEditSheet
        visible={categoryModalVisible}
        onDismiss={() => setCategoryModalVisible(false)}
        category={categoryModal?.category ?? null}
        autoFocus={categoryModal?.autoFocusKeyboard ?? true}
        onCreate={(data) => {
          onEvent(E.CreateCategory({ data }));
          closeIf('category')();
        }}
        onEdit={(updatedCategory) => onEvent(E.EditCategory({ updatedCategory }))}
      />

      <TagPicker
        visible={open === 'tags'}
        onDismiss={() => {
          closeIf('tags')();
          // Kotlin: reset the tag list, the user may have searched
          onEvent(E.TagEvent.OnTagSearch({ query: '' }));
        }}
        tags={state.tags}
        selectedTagIds={selectedTagIds}
        onSearch={(query) => onEvent(E.TagEvent.OnTagSearch({ query }))}
        onSelect={(selectedTag) => onEvent(E.TagEvent.OnTagSelect({ selectedTag }))}
        onDeselect={(selectedTag) => onEvent(E.TagEvent.OnTagDeSelect({ selectedTag }))}
        onCreate={(name) => onEvent(E.TagEvent.SaveTag({ name }))}
        onEdit={(oldTag, newTag) => onEvent(E.TagEvent.OnTagEdit({ oldTag, newTag }))}
        onDelete={(selectedTag) => onEvent(E.TagEvent.OnTagDelete({ selectedTag }))}
      />

      <DescriptionSheet
        visible={open === 'description'}
        onDismiss={closeIf('description')}
        description={state.description}
        onChange={(newDescription) => onEvent(E.OnDescriptionChanged({ newDescription }))}
      />

      <Dialog
        visible={deleteVisible}
        onDismiss={() => setDeleteVisible(false)}
        title={stringResource(R.string.confirm_deletion)}
        message={stringResource(R.string.transaction_confirm_deletion_description)}
        confirmLabel={stringResource(R.string.delete)}
        destructive
        onConfirm={() => {
          setDeleteVisible(false);
          onEvent(E.Delete);
        }}
      />

      <Dialog
        visible={pendingAccount != null}
        onDismiss={() => setPendingAccount(null)}
        title={stringResource(R.string.confirm_account_change)}
        message={stringResource(R.string.confirm_account_change_description)}
        confirmLabel={stringResource(R.string.confirm)}
        onConfirm={() => {
          if (pendingAccount != null) onEvent(E.OnAccountChanged({ newAccount: pendingAccount }));
          setPendingAccount(null);
        }}
      />

      {/* Kotlin `ProgressModal`: loan data is recalculated in the background */}
      <Sheet
        visible={busy}
        onDismiss={() => {}}
        dismissible={false}
        title={stringResource(R.string.confirm_account_change)}
      >
        <View style={{ alignItems: 'center', gap: space.l, paddingVertical: space.l }}>
          <Spinner />
          <FText variant="body" color="textMuted" align="center">
            {stringResource(R.string.confirm_account_loan_change)}
          </FText>
        </View>
      </Sheet>
    </Screen>
  );
});

// ---------------------------------------------------------------- DescriptionSheet

/** Kotlin `DescriptionModal`: edit the description; delete clears it (null). */
function DescriptionSheet({
  visible,
  onDismiss,
  description,
  onChange,
}: {
  visible: boolean;
  onDismiss: () => void;
  description: string | null;
  onChange: (description: string | null) => void;
}): ReactNode {
  const session = useOpenSession(visible);
  return (
    <DescriptionSheetBody
      key={session}
      visible={visible}
      onDismiss={onDismiss}
      description={description}
      onChange={onChange}
    />
  );
}

function DescriptionSheetBody({
  visible,
  onDismiss,
  description,
  onChange,
}: {
  visible: boolean;
  onDismiss: () => void;
  description: string | null;
  onChange: (description: string | null) => void;
}): ReactNode {
  const { colors } = useFern();
  const [text, setText] = useState(description ?? '');
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={stringResource(R.string.description)}
      headerAction={
        description != null ? (
          <IconButton
            icon={Icons.Delete}
            label={stringResource(R.string.delete)}
            color={colors.danger}
            onPress={() => {
              onChange(null);
              onDismiss();
            }}
          />
        ) : undefined
      }
      footer={
        <Button
          label={stringResource(R.string.save)}
          onPress={() => {
            onChange(text);
            onDismiss();
          }}
          fullWidth
        />
      }
    >
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={stringResource(R.string.description_text_field_hint)}
        multiline
        autoFocus
      />
    </Sheet>
  );
}
