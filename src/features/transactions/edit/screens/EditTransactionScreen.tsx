// UI: Fresh UI (Fern). Kotlin `EditTransactionScreen` (create-flow focus order, Save/Pay/Get action rules, loan
// account-change confirmation, "add planned date" hand-off); the layout is the new design. State:
// `useEditTransactionScreen`.
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, ScrollView, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { t } from '@fern/core/i18n';
import type { Category } from '@fern/features/categories/data/categories';
import {
  AccountEditSheet,
  AccountPicker,
  AmountSheet,
  CategoryEditSheet,
  CategoryPicker,
  TagPicker,
} from '@fern/fern/components';
import {
  Badge,
  Banner,
  Button,
  Chip,
  Dialog,
  FText,
  IconButton,
  Icons,
  ItemIcon,
  ListGroup,
  MoneyText,
  ProgressDialog,
  Screen,
  Segmented,
  Tappable,
  TextField,
  TopBar,
  useFern,
  type FernIcon,
  type MoneyKind,
} from '@fern/fern/ui';
import { Routes, type EditTransactionScreen as EditTransactionScreenData } from '@fern/navigation/Screens';
import { useEditTransactionScreen } from '../hooks/useEditTransactionScreen';
import { shouldFocusAmount, shouldFocusCategory, shouldFocusTitle } from '../logic/createFlow';
import { TransactionType, type Account } from '../logic/editTransaction';
import { SUGGESTIONS_LIMIT } from '../logic/titleSuggestions';
import { DescriptionSheet } from './DescriptionSheet';
import { FieldRow } from './FieldRow';
import { nowInstant, toLocalDateTime } from '@fern/core/time/clock';
import { formatDateTime, formatInstant, formatTime } from '@fern/core/time/format';
import { formatAmount } from '@fern/core/money/format';
import { formatRate, RATE_DECIMALS } from '@fern/features/exchange-rates/screens/ExchangeRatesSheets';
import { useAfterOpenTransition } from '@fern/navigation/routing';

type Picker = 'amount' | 'account' | 'toAccount' | 'category' | 'tags' | 'description' | 'exchangeRate' | null;

const KIND: Record<TransactionType, Exclude<MoneyKind, 'neutral'>> = {
  [TransactionType.INCOME]: 'income',
  [TransactionType.EXPENSE]: 'expense',
  [TransactionType.TRANSFER]: 'transfer',
};

/** Kotlin `EditTransactionScreen(screen)`. */
export function EditTransactionScreen({ screen }: { screen: EditTransactionScreenData }): ReactNode {
  const state = useEditTransactionScreen(screen);

  const { colors, radius, space, motion } = useFern();

  const editMode = state.editMode;
  const type = state.transactionType;
  const loan = state.displayLoanHelper;
  const kind = KIND[type];

  // a new transaction starts with the amount (Kotlin `onScreenStart`), once the screen has slid in: a sheet's window
  // opening during the slide made both stutter
  const [open, setOpen] = useState<Picker>(null);
  useAfterOpenTransition(() => {
    if (!editMode) setOpen((current) => current ?? 'amount');
  });
  // Kotlin `categoryModalData`; the data stays while the sheet animates out
  const [categoryModal, setCategoryModal] = useState<{ readonly category: Category | null } | null>(null);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const showCategoryModal = (category: Category | null): void => {
    setCategoryModal({ category });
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
    state.save(closeScreen);
  };

  const changeTitle = (text: string): void => {
    setTitle(text);
    state.onTitleChanged(text);
  };

  const onAmountConfirmed = (amount: number): void => {
    state.onAmountChanged(amount);
    if (shouldFocusCategory(state.category)) {
      setOpen('category');
    } else if (shouldFocusTitle(title, type)) {
      focusTitle();
    }
  };

  const onCategoryPicked = (category: Category): void => {
    state.onCategoryChanged(category);
    if (shouldFocusTitle(title, type)) {
      focusTitle();
    } else if (shouldFocusAmount(state.amount)) {
      setOpen('amount');
    }
  };

  const onAccountPicked = (account: Account): void => {
    if (loan.isLoan && (state.account?.currency ?? null) !== account.currency) {
      setPendingAccount(account);
    } else {
      state.onAccountChanged(account);
    }
  };

  const addPlannedDate = (): void => {
    // Kotlin `nav.back(); nav.navigateTo(EditPlannedScreen(…))` → Expo Router: replace this route
    router.replace(
      Routes.editPlanned.href({
        plannedPaymentRuleId: null,
        type,
        amount: state.amount,
        accountId: state.account?.id ?? null,
        categoryId: state.category?.id ?? null,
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
    type === TransactionType.INCOME ? t('add_money_to') : type === TransactionType.EXPENSE ? t('pay_with') : t('from');

  const exchange = state.customExchangeRateState;
  const showConverted =
    type === TransactionType.TRANSFER && exchange.convertedAmount != null && exchange.toCurrencyCode != null;
  const showExchangeCard = type === TransactionType.TRANSFER && exchange.showCard;
  const exchangeToCurrency = exchange.toCurrencyCode ?? state.currency;

  const selectedTagIds = state.transactionAssociatedTags;
  const selectedTagNames = state.tags.filter((tag) => selectedTagIds.includes(tag.id)).map((tag) => tag.name);

  const suggestions = state.titleSuggestions.slice(0, SUGGESTIONS_LIMIT);

  const showDateTime = state.dueDate == null || state.dateTime != null;
  const localDateTime = toLocalDateTime(state.dateTime ?? nowInstant());
  const dateText = formatDateTime(localDateTime, { weekDay: false });
  const timeText = formatTime(localDateTime.toLocalTime());

  const showAddPlanned = state.dueDate == null && type !== TransactionType.TRANSFER && state.dateTime == null;

  const titleHint =
    type === TransactionType.INCOME
      ? t('income_title')
      : type === TransactionType.EXPENSE
        ? t('expense_title')
        : t('transfer_title');

  // Kotlin `EditBottomSheet.ActionButton`. Edit mode saves explicitly: Save only does something with changes
  // (disabled without); a planned payment shows Save while edited (it stays open, Pay comes next), else Pay / Get.
  let primary: { label: string; icon: FernIcon; onPress: () => void; disabled?: boolean };
  if (editMode) {
    if (state.dueDate != null) {
      primary = state.hasChanges
        ? { label: t('save'), icon: Icons.Check, onPress: () => save(false) }
        : {
            label: type === TransactionType.EXPENSE ? t('pay') : t('get'),
            icon: Icons.Success,
            onPress: state.onPayPlannedPayment,
          };
    } else {
      primary = { label: t('save'), icon: Icons.Check, onPress: () => save(true), disabled: !state.hasChanges };
    }
  } else {
    primary = { label: t('add'), icon: Icons.Add, onPress: () => save(true) };
  }

  // a transfer without an exchange rate can't be saved until the user sets one (the rate row says so)
  if (state.exchangeRateMissing) primary = { ...primary, disabled: true };

  const busy = state.backgroundProcessingStarted;
  // the screen's actions (Add / Save / Pay, Duplicate, Delete) run once: disabled while one closes the screen
  const actionsDisabled = busy || state.closing;

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={editMode ? 'Edit transaction' : 'New transaction'}
          onBack={state.close}
          backIcon={Icons.Close}
          actions={
            editMode ? (
              <>
                <IconButton icon={Icons.Copy} label="Duplicate" onPress={state.duplicate} disabled={actionsDisabled} />
                <IconButton
                  icon={Icons.Delete}
                  label={t('delete')}
                  onPress={() => setDeleteVisible(true)}
                  color={colors.danger}
                  disabled={actionsDisabled}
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
          disabled={actionsDisabled || primary.disabled === true}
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
                  ? t('income')
                  : type === TransactionType.EXPENSE
                    ? t('expense')
                    : t('transfer')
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
            onChange={state.onSetTransactionType}
            disabled={busy}
            options={[
              { value: TransactionType.EXPENSE, label: t('expense'), icon: Icons.Expense },
              { value: TransactionType.INCOME, label: t('income'), icon: Icons.Income },
              { value: TransactionType.TRANSFER, label: t('transfer'), icon: Icons.Transfer },
            ]}
          />
        )}

        {/* ---------------------------------------------------------------- amount */}
        <Tappable
          onPress={() => setOpen('amount')}
          disabled={busy}
          accessibilityLabel={`Amount ${formatAmount(state.amount, state.currency)} ${state.currency}. Tap to change`}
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
        <ListGroup inset={72}>
          <FieldRow
            label={accountLabel}
            value={state.account?.name ?? t('account')}
            placeholder={state.account == null}
            leading={
              state.account != null ? (
                <ItemIcon iconName={state.account.icon ?? 'account'} color={state.account.color} />
              ) : (
                <ItemIcon iconName={null} color={null} neutral fallback={Icons.Wallet} />
              )
            }
            onPress={() => setOpen('account')}
            disabled={busy}
          />
          {type === TransactionType.TRANSFER && (
            <FieldRow
              label={t('to')}
              value={state.toAccount?.name ?? t('account')}
              placeholder={state.toAccount == null}
              leading={
                state.toAccount != null ? (
                  <ItemIcon iconName={state.toAccount.icon ?? 'account'} color={state.toAccount.color} />
                ) : (
                  <ItemIcon iconName={null} color={null} neutral fallback={Icons.Transfer} />
                )
              }
              onPress={() => setOpen('toAccount')}
              disabled={busy}
            />
          )}
        </ListGroup>

        {/* ---------------------------------------------------------------- exchange rate */}
        {showExchangeCard && (
          <ListGroup inset={72}>
            <FieldRow
              label={t('exchange_rate')}
              value={
                exchange.exchangeRate != null
                  ? `1 ${state.currency} = ${formatRate(exchange.exchangeRate)} ${exchangeToCurrency}`
                  : t('exchange_rate_needed', state.currency, exchangeToCurrency)
              }
              placeholder={exchange.exchangeRate == null}
              leading={<ItemIcon iconName={null} color={null} neutral fallback={Icons.Coins} />}
              onPress={() => setOpen('exchangeRate')}
              disabled={busy}
              trailing={
                <IconButton
                  icon={Icons.Refresh}
                  label="Reset exchange rate"
                  onPress={() => state.updateExchangeRate(null)}
                  disabled={busy}
                />
              }
            />
          </ListGroup>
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
        <ListGroup inset={72}>
          <FieldRow
            label={t('choose_category')}
            value={state.category?.name ?? t('add_category')}
            placeholder={state.category == null}
            leading={
              state.category != null ? (
                <ItemIcon iconName={state.category.icon ?? 'category'} color={state.category.color} />
              ) : (
                <ItemIcon iconName={null} color={null} neutral fallback={Icons.Categories} />
              )
            }
            onPress={() => setOpen('category')}
            disabled={busy}
          />
          <FieldRow
            label={t('tags')}
            value={
              selectedTagIds.length === 0
                ? t('add_tags')
                : selectedTagIds.length === 1
                  ? '1 tag'
                  : `${selectedTagIds.length} tags`
            }
            placeholder={selectedTagIds.length === 0}
            leading={<ItemIcon iconName={null} color={null} neutral fallback={Icons.Tags} />}
            below={
              selectedTagNames.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginTop: space.xs }}>
                  {selectedTagNames.map((name) => (
                    <Badge key={name} label={name} tone="accent" />
                  ))}
                </View>
              ) : undefined
            }
            onPress={() => setOpen('tags')}
            disabled={busy}
          />
          <FieldRow
            label={t('description')}
            value={state.description ?? t('add_description')}
            placeholder={state.description == null}
            valueLines={4}
            leading={<ItemIcon iconName={null} color={null} neutral fallback={Icons.Note} />}
            onPress={() => setOpen('description')}
            disabled={busy}
          />
        </ListGroup>

        {/* ---------------------------------------------------------------- dates */}
        {(state.dueDate != null || showDateTime) && (
          <ListGroup inset={72}>
            {state.dueDate != null && (
              <FieldRow
                label={t('planned_for')}
                value={formatInstant(state.dueDate, { weekDay: false })}
                leading={<ItemIcon iconName={null} color={null} neutral tint="accent" fallback={Icons.Planned} />}
                onPress={state.onChangeDueDate}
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
                <ItemIcon iconName={null} color={null} neutral fallback={Icons.Calendar} />
                <FText variant="caption" color="textMuted" style={{ flex: 1 }} numberOfLines={1}>
                  {t('created_on')}
                </FText>
                <Chip label={dateText} icon={Icons.Calendar} onPress={busy ? undefined : state.onChangeDate} />
                <Chip label={timeText} icon={Icons.Clock} onPress={busy ? undefined : state.onChangeTime} />
              </View>
            )}
          </ListGroup>
        )}

        {showAddPlanned && (
          <Button
            label={t('add_planned_date_payment')}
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
        title={t('exchange_rate')}
        subtitle={`1 ${state.currency} = ? ${exchangeToCurrency}`}
        currency={exchangeToCurrency}
        initialAmount={exchange.exchangeRate}
        decimals={RATE_DECIMALS}
        requirePositive
        onConfirm={state.updateExchangeRate}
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
        title={t('to')}
        accounts={state.accounts}
        baseCurrency={state.currency}
        selectedId={state.toAccount?.id ?? null}
        onSelect={state.onToAccountChanged}
        onAddNew={() => setAccountModalVisible(true)}
      />

      <AccountEditSheet
        visible={accountModalVisible}
        onDismiss={() => setAccountModalVisible(false)}
        account={null}
        baseCurrency={state.currency}
        balance={0}
        onCreate={state.createAccount}
      />

      <CategoryPicker
        visible={open === 'category'}
        onDismiss={closeIf('category')}
        categories={state.categories}
        selectedId={state.category?.id ?? null}
        onSelect={onCategoryPicked}
        onClear={() => state.onCategoryChanged(null)}
        onAddNew={() => showCategoryModal(null)}
        onEdit={showCategoryModal}
      />

      <CategoryEditSheet
        visible={categoryModalVisible}
        onDismiss={() => setCategoryModalVisible(false)}
        category={categoryModal?.category ?? null}
        autoFocus
        onCreate={(data) => {
          state.createCategory(data);
          closeIf('category')();
        }}
        onEdit={state.editCategory}
      />

      <TagPicker
        visible={open === 'tags'}
        onDismiss={() => {
          closeIf('tags')();
          // Kotlin: reset the tag list, the user may have searched
          state.searchTags('');
        }}
        tags={state.tags}
        selectedTagIds={selectedTagIds}
        onSearch={state.searchTags}
        onSelect={state.selectTag}
        onDeselect={state.deselectTag}
        onCreate={state.createTag}
        onEdit={(_oldTag, newTag) => state.editTag(newTag)}
        onDelete={state.deleteTag}
      />

      <DescriptionSheet
        visible={open === 'description'}
        onDismiss={closeIf('description')}
        description={state.description}
        onChange={state.onDescriptionChanged}
      />

      <Dialog
        visible={deleteVisible}
        onDismiss={() => setDeleteVisible(false)}
        title={t('confirm_deletion')}
        message={t('transaction_confirm_deletion_description')}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => {
          setDeleteVisible(false);
          state.delete();
        }}
      />

      <Dialog
        visible={pendingAccount != null}
        onDismiss={() => setPendingAccount(null)}
        title={t('confirm_account_change')}
        message={t('confirm_account_change_description')}
        confirmLabel={t('confirm')}
        onConfirm={() => {
          if (pendingAccount != null) state.onAccountChanged(pendingAccount);
          setPendingAccount(null);
        }}
      />

      <Dialog
        visible={state.discardDialogVisible}
        onDismiss={state.keepEditing}
        title={t('discard_changes_title')}
        confirmLabel={t('discard')}
        cancelLabel={t('keep_editing')}
        destructive
        onConfirm={state.discard}
      />

      {/* Kotlin `ProgressModal`: loan data is recalculated in the background */}
      <ProgressDialog visible={busy} title={t('confirm_account_change')} message={t('confirm_account_loan_change')} />
    </Screen>
  );
}
