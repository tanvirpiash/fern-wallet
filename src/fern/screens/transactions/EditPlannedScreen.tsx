// UI: Fresh UI (Fern). Kotlin `EditPlannedScreen` — the same create flow (Type → Amount → Category → Recurring rule
// → Title), events and modals; a new full-screen form layout with the pickers in sheets.
import * as Effect from 'effect/Effect';
import { useRef, useState, type ReactNode } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { TextFieldValue } from '@ivy/compose/textinput';
import {
  AccountEditSheet,
  accountEditPropsFrom,
  AccountPicker,
  AmountSheet,
  CategoryEditSheet,
  categoryEditPropsFrom,
  CategoryPicker,
} from '@ivy/fern/components';
import {
  Button,
  Card,
  Chip,
  Dialog,
  Divider,
  FText,
  Icon,
  IconButton,
  Icons,
  ItemIcon,
  ListRow,
  MoneyText,
  Screen,
  Tappable,
  TextField,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { formatDateOnly } from '@ivy/legacy/utils/DateExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { mandatoryFilled, type EditPlannedScreen as EditPlannedScreenArgs } from '@ivy/navigation/Screens';
import {
  shouldFocusAmount,
  shouldFocusCategory,
  shouldFocusRecurring,
  shouldFocusTitle,
} from '@ivy/planned/edit/EditPlannedScreen';
import { EditPlannedScreenEvent as E, type EditPlannedScreenEvent } from '@ivy/planned/edit/EditPlannedScreenEvent';
import { EditPlannedViewModel } from '@ivy/planned/edit/EditPlannedViewModel';
import { hasRecurringRule } from '@ivy/planned/edit/RecurringRule';
import { R } from '@ivy/R';
import { DescriptionSheet, PaymentTypeSheet, RecurringRuleSheet } from './EditPlannedSheets';
import {
  accountModalData,
  categoryModalData,
  moneyKind,
  recurringRuleModalData,
  repeatsText,
  screenKey,
  typeLabel,
} from './shared';

/** Delay before focusing the title, so the closing sheet's window is gone (Kotlin `titleFocus.requestFocus()`). */
const TITLE_FOCUS_DELAY_MS = 380;

/** NOTE(port): Kotlin `BoxWithConstraintsScope.EditPlannedScreen(screen)`. */
export const EditPlannedScreen = composable(function EditPlannedScreen({
  screen,
}: {
  screen: EditPlannedScreenArgs;
}): ReactNode {
  return <EditPlannedContent key={screenKey(screen)} screen={screen} />;
});

/**
 * Flow Empty: Type -> Amount -> Category -> Recurring Rule -> Title
 * Flow Amount + Category: Recurring Rule -> Title
 */
const EditPlannedContent = composable(function EditPlannedContent({
  screen,
}: {
  screen: EditPlannedScreenArgs;
}): ReactNode {
  const viewModel = screenScopedViewModel(EditPlannedViewModel);
  const state = viewModel.uiState();
  const nav = navigation();
  const { space } = useFern();
  const onEvent = (event: EditPlannedScreenEvent): void => viewModel.onEvent(event);

  // Kotlin `remember(state.initialTitle) { mutableStateOf(TextFieldValue(state.initialTitle.orEmpty())) }`
  const [title, setTitle] = useState(state.initialTitle ?? '');
  const [titleFor, setTitleFor] = useState(state.initialTitle);
  if (titleFor !== state.initialTitle) {
    setTitleFor(state.initialTitle);
    setTitle(state.initialTitle ?? '');
  }
  const titleRef = useRef<TextInputInstance>(null);
  const focusTitle = (): void => {
    setTimeout(() => titleRef.current?.focus(), TITLE_FOCUS_DELAY_MS);
  };

  // Kotlin `EditBottomSheet` showed the accounts inline; here they're a picker sheet (no VM state for it).
  const [accountPickerVisible, setAccountPickerVisible] = useState(false);

  const editMode = screen.plannedPaymentRuleId != null;
  const type = state.transactionType;

  const showRecurringRuleModal = (): void =>
    onEvent(
      E.OnRecurringRuleModalDataChanged({
        recurringRuleModalData: recurringRuleModalData(
          state.startDate,
          state.intervalN,
          state.intervalType,
          state.oneTime,
        ),
      }),
    );

  LaunchedEffect([], () =>
    Effect.sync(() => {
      viewModel.start(screen);
      // Kotlin `onScreenStart { … }`
      if (screen.plannedPaymentRuleId == null) {
        // Create mode
        if (mandatoryFilled(screen)) {
          // Flow Convert (Amount, Account, Category). NOTE: the rule fields of a new rule are empty; Kotlin read them
          // from the (activity-scoped, possibly stale) VM state of the first frame.
          onEvent(
            E.OnRecurringRuleModalDataChanged({
              recurringRuleModalData: recurringRuleModalData(null, null, null, false),
            }),
          );
        } else {
          // Flow Empty
          onEvent(E.OnTransactionTypeModalVisible({ visible: true }));
        }
      }
    }),
  );

  const ruleSet = hasRecurringRule(state.startDate, state.intervalN, state.intervalType, state.oneTime);
  // Same checks as the VM's `validate()` (save is a silent no-op otherwise).
  const canSave =
    type !== TransactionType.TRANSFER &&
    state.amount !== 0 &&
    state.startDate != null &&
    (state.oneTime || (state.intervalN != null && state.intervalN > 0 && state.intervalType != null));

  return (
    <Screen
      scroll
      topBar={
        <TopBar
          title={editMode ? 'Planned payment' : stringResource(R.string.add_planned_payment)}
          onBack={() => nav.back()}
          backIcon={Icons.Close}
          actions={
            editMode ? (
              <IconButton
                icon={Icons.Delete}
                label={stringResource(R.string.delete)}
                onPress={() => onEvent(E.OnDeleteTransactionModalVisible({ visible: true }))}
              />
            ) : undefined
          }
        />
      }
      footer={
        <View style={{ gap: space.s }}>
          {!canSave && (
            <FText variant="caption" color="textMuted" align="center">
              Set an amount and a planned date to save.
            </FText>
          )}
          <Button
            label={stringResource(R.string.save)}
            size="l"
            fullWidth
            disabled={!canSave}
            onPress={() => onEvent(E.OnSave())}
          />
        </View>
      }
    >
      <View style={{ gap: space.l, paddingTop: space.s }}>
        {/* Amount + type */}
        <Card padding="xl" style={{ gap: space.m }}>
          <Chip
            label={typeLabel(type)}
            icon={type === TransactionType.INCOME ? Icons.Income : Icons.Expense}
            onPress={() => onEvent(E.OnTransactionTypeModalVisible({ visible: true }))}
            style={{ alignSelf: 'flex-start' }}
          />
          <Tappable
            onPress={() => onEvent(E.OnAmountModalVisible({ visible: true }))}
            scale={false}
            accessibilityLabel="Amount"
            style={{ gap: space.xs }}
          >
            <MoneyText
              amount={state.amount}
              currency={state.currency}
              size="XL"
              kind={moneyKind(type)}
              showSign={false}
            />
            {state.amount === 0 && (
              <FText variant="caption" color="textMuted">
                Tap to enter the amount
              </FText>
            )}
          </Tappable>
        </Card>

        {/* Title */}
        <TextField
          inputRef={titleRef}
          value={title}
          onChangeText={(text) => {
            setTitle(text);
            onEvent(E.OnTitleChanged({ newTitle: text }));
          }}
          label={
            type === TransactionType.INCOME
              ? stringResource(R.string.income_title)
              : type === TransactionType.EXPENSE
                ? stringResource(R.string.expense_title)
                : stringResource(R.string.transfer_title)
          }
          autoCapitalize="sentences"
          returnKeyType="next"
          onSubmitEditing={() => {
            if (shouldFocusRecurring(state.startDate, state.intervalN, state.intervalType, state.oneTime)) {
              showRecurringRuleModal();
            } else {
              onEvent(E.OnSave());
            }
          }}
        />

        {/* Details */}
        <Card padding={0} style={{ overflow: 'hidden' }}>
          <ListRow
            leading={
              <ItemIcon
                iconName={state.account?.icon ?? null}
                color={state.account?.color ?? null}
                size="s"
                fallback={Icons.Wallet}
              />
            }
            title={state.account?.name ?? stringResource(R.string.account)}
            subtitle={stringResource(R.string.account)}
            chevron
            onPress={() => setAccountPickerVisible(true)}
          />
          {type !== TransactionType.TRANSFER && (
            <>
              <Divider inset={space.l} />
              <ListRow
                leading={
                  state.category != null ? (
                    <ItemIcon iconName={state.category.icon?.id ?? null} color={state.category.color.value} size="s" />
                  ) : undefined
                }
                icon={state.category == null ? Icons.Categories : undefined}
                title={state.category?.name.value ?? stringResource(R.string.add_category)}
                subtitle={state.category != null ? stringResource(R.string.choose_category) : null}
                chevron
                onPress={() => onEvent(E.OnCategoryModalVisible({ visible: true }))}
              />
            </>
          )}
          <Divider inset={space.l} />
          {ruleSet && state.startDate != null ? (
            <ListRow
              icon={state.oneTime ? Icons.Planned : Icons.Recurring}
              title={stringResource(state.oneTime ? R.string.planned_for : R.string.planned_start_at)}
              subtitle={
                !state.oneTime && state.intervalN != null && state.intervalType != null
                  ? repeatsText(state.intervalN, state.intervalType)
                  : null
              }
              value={formatDateOnly(state.startDate.toLocalDate())}
              chevron
              onPress={showRecurringRuleModal}
            />
          ) : (
            <ListRow
              icon={Icons.Planned}
              title={stringResource(R.string.add_planned_date_payment)}
              chevron
              onPress={showRecurringRuleModal}
            />
          )}
          <Divider inset={space.l} />
          <ListRow
            icon={Icons.File}
            title={
              isNotNullOrBlank(state.description)
                ? stringResource(R.string.description)
                : stringResource(R.string.add_description)
            }
            subtitle={isNotNullOrBlank(state.description) ? state.description : null}
            chevron
            onPress={() => onEvent(E.OnDescriptionModalVisible({ visible: true }))}
          />
        </Card>

        {type === TransactionType.TRANSFER && (
          <View style={{ flexDirection: 'row', gap: space.s, alignItems: 'center' }}>
            <Icon icon={Icons.Info} size={16} color="textMuted" />
            <FText variant="caption" color="textMuted" style={{ flex: 1 }}>
              Planned transfers can't be saved. Choose income or expense.
            </FText>
          </View>
        )}
      </View>

      {/* ---- sheets & dialogs ---- */}

      <PaymentTypeSheet
        visible={state.transactionTypeModalVisible}
        onDismiss={() => onEvent(E.OnTransactionTypeModalVisible({ visible: false }))}
        selected={type}
        onSelect={(newTransactionType) => {
          onEvent(E.OnTransactionTypeModalVisible({ visible: false }));
          onEvent(E.OnSetTransactionType({ newTransactionType }));
          if (shouldFocusAmount(state.amount)) {
            onEvent(E.OnAmountModalVisible({ visible: true }));
          }
        }}
      />

      <AmountSheet
        visible={state.amountModalVisible}
        onDismiss={() => onEvent(E.OnAmountModalVisible({ visible: false }))}
        currency={state.currency}
        initialAmount={state.amount}
        tone={moneyKind(type) === 'income' ? 'income' : moneyKind(type) === 'expense' ? 'expense' : 'transfer'}
        title={typeLabel(type)}
        onConfirm={(newAmount) => {
          onEvent(E.OnAmountChanged({ newAmount }));
          if (shouldFocusCategory(state.category, type)) {
            onEvent(E.OnCategoryModalVisible({ visible: true }));
          } else if (shouldFocusRecurring(state.startDate, state.intervalN, state.intervalType, state.oneTime)) {
            showRecurringRuleModal();
          } else if (shouldFocusTitle(new TextFieldValue(title), type)) {
            focusTitle();
          }
        }}
      />

      <AccountPicker
        visible={accountPickerVisible}
        onDismiss={() => setAccountPickerVisible(false)}
        accounts={state.accounts}
        baseCurrency={state.currency}
        selectedId={state.account?.id ?? null}
        onSelect={(newAccount) => onEvent(E.OnAccountChanged({ newAccount }))}
        onAddNew={() =>
          onEvent(E.OnAccountModalDataChanged({ accountModalData: accountModalData(null, state.currency, 0.0) }))
        }
      />

      <CategoryPicker
        visible={state.categoryModalVisible}
        onDismiss={() => onEvent(E.OnCategoryModalVisible({ visible: false }))}
        categories={state.categories}
        selectedId={state.category?.id.value ?? null}
        onSelect={(newCategory) => {
          onEvent(E.OnCategoryChanged({ newCategory }));
          // Kotlin opened the rule modal after every category pick; here only while the rule is still missing.
          if (shouldFocusRecurring(state.startDate, state.intervalN, state.intervalType, state.oneTime)) {
            showRecurringRuleModal();
          } else if (shouldFocusTitle(new TextFieldValue(title), type)) {
            focusTitle();
          }
        }}
        onClear={() => onEvent(E.OnCategoryChanged({ newCategory: null }))}
        onAddNew={() => onEvent(E.OnCategoryModalDataChanged({ categoryModalData: categoryModalData(null) }))}
        onEdit={(c) => onEvent(E.OnCategoryModalDataChanged({ categoryModalData: categoryModalData(c) }))}
      />

      <AccountEditSheet
        {...accountEditPropsFrom(state.accountModalData)}
        onDismiss={() => onEvent(E.OnAccountModalDataChanged({ accountModalData: null }))}
        onCreate={(data) => onEvent(E.OnCreateAccount({ data }))}
      />

      <CategoryEditSheet
        {...categoryEditPropsFrom(state.categoryModalData)}
        onDismiss={() => onEvent(E.OnCategoryModalDataChanged({ categoryModalData: null }))}
        onCreate={(data) => onEvent(E.OnCreateCategory({ data }))}
        onEdit={(updatedCategory) => onEvent(E.OnEditCategory({ updatedCategory }))}
      />

      <RecurringRuleSheet
        modal={state.recurringRuleModalData}
        onDismiss={() => onEvent(E.OnRecurringRuleModalDataChanged({ recurringRuleModalData: null }))}
        onRuleChanged={(startDate, oneTime, intervalN, intervalType) => {
          onEvent(E.OnRuleChanged({ startDate, oneTime, intervalN, intervalType }));
          if (shouldFocusCategory(state.category, type)) {
            onEvent(E.OnCategoryModalVisible({ visible: true }));
          } else if (shouldFocusTitle(new TextFieldValue(title), type)) {
            focusTitle();
          }
        }}
      />

      <DescriptionSheet
        visible={state.descriptionModalVisible}
        onDismiss={() => onEvent(E.OnDescriptionModalVisible({ visible: false }))}
        description={state.description}
        onDescriptionChanged={(newDescription) => onEvent(E.OnDescriptionChanged({ newDescription }))}
      />

      <Dialog
        visible={state.deleteTransactionModalVisible}
        onDismiss={() => onEvent(E.OnDeleteTransactionModalVisible({ visible: false }))}
        title={stringResource(R.string.confirm_deletion)}
        message={stringResource(R.string.planned_payment_confirm_deletion_description)}
        confirmLabel={stringResource(R.string.delete)}
        destructive
        onConfirm={() => onEvent(E.OnDelete)}
      />
    </Screen>
  );
});
