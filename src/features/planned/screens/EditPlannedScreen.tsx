// UI: Fresh UI (Fern). Kotlin `EditPlannedScreen` — the same create flow (Type → Amount → Category → Recurring rule
// → Title), events and modals; a new full-screen form layout with the pickers in sheets. State: `useEditPlannedScreen`.
import { useRef, type ReactNode } from 'react';
import { View, type TextInputInstance } from 'react-native';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { t } from '@fern/core/i18n';
import { runAction } from '@fern/core/failures';
import { AccountEditSheet, AccountPicker, AmountSheet, CategoryEditSheet, CategoryPicker } from '@fern/fern/components';
import {
  Button,
  Card,
  Chip,
  Dialog,
  FText,
  Icon,
  IconButton,
  Icons,
  ItemIcon,
  ListGroup,
  ListRow,
  MoneyText,
  Screen,
  Tappable,
  TextField,
  TopBar,
  useFern,
} from '@fern/fern/ui';
import { formatDateOnly } from '@fern/core/time/format';
import { isNotNullOrBlank } from '@fern/core/text';
import type { EditPlannedScreen as EditPlannedScreenArgs } from '@fern/navigation/Screens';
import { useEditPlannedScreen } from '../hooks/useEditPlannedScreen';
import {
  hasRecurringRule,
  shouldFocusAmount,
  shouldFocusCategory,
  shouldFocusRecurring,
  shouldFocusTitle,
} from '../logic/editPlanned';
import { DescriptionSheet, PaymentTypeSheet, RecurringRuleSheet } from './EditPlannedSheets';
import { moneyKind, repeatsText, typeLabel } from './labels';

/** Delay before focusing the title, so the closing sheet's window is gone (Kotlin `titleFocus.requestFocus()`). */
const TITLE_FOCUS_DELAY_MS = 380;

/**
 * Flow Empty: Type -> Amount -> Category -> Recurring Rule -> Title
 * Flow Amount + Category: Recurring Rule -> Title
 */
export function EditPlannedScreen({ screen }: { screen: EditPlannedScreenArgs }): ReactNode {
  const state = useEditPlannedScreen(screen);
  const { colors, radius, space } = useFern();

  const title = state.title ?? '';
  const titleRef = useRef<TextInputInstance>(null);
  const focusTitle = (): void => {
    setTimeout(() => titleRef.current?.focus(), TITLE_FOCUS_DELAY_MS);
  };

  const editMode = state.editMode;
  const type = state.type;
  const showRecurringRuleModal = state.openRecurringRule;
  const ruleSet = hasRecurringRule(state.startDate, state.intervalN, state.intervalType, state.oneTime);
  const canSave = state.canSave;

  return (
    <Screen
      scroll
      topBar={
        <TopBar
          title={editMode ? 'Planned payment' : t('add_planned_payment')}
          onBack={state.close}
          backIcon={Icons.Close}
          actions={
            editMode ? (
              <IconButton
                icon={Icons.Delete}
                label={t('delete')}
                color={colors.danger}
                onPress={() => state.setDeleteDialogVisible(true)}
                disabled={state.closing}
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
            label={t('save')}
            size="l"
            fullWidth
            disabled={!state.saveEnabled || state.closing}
            onPress={() => void state.save()}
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
            onPress={() => state.setTypeSheetVisible(true)}
            style={{ alignSelf: 'flex-start' }}
          />
          <Tappable
            onPress={() => state.setAmountSheetVisible(true)}
            scale={false}
            accessibilityLabel="Amount"
            style={{ gap: space.xs, borderRadius: radius.m }}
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
          onChangeText={state.updateTitle}
          label={
            type === TransactionType.INCOME
              ? t('income_title')
              : type === TransactionType.EXPENSE
                ? t('expense_title')
                : t('transfer_title')
          }
          autoCapitalize="sentences"
          returnKeyType="next"
          onSubmitEditing={() => {
            if (shouldFocusRecurring(state.startDate, state.intervalN, state.intervalType, state.oneTime)) {
              showRecurringRuleModal();
            } else {
              void state.save();
            }
          }}
        />

        {/* Details */}
        <ListGroup>
          <ListRow
            leading={
              <ItemIcon
                iconName={state.account?.icon ?? null}
                color={state.account?.color ?? null}
                size="s"
                fallback={Icons.Wallet}
                style={{ margin: space.xs }}
              />
            }
            title={state.account?.name ?? t('account')}
            subtitle={t('account')}
            chevron
            onPress={() => state.setAccountPickerVisible(true)}
          />
          {type !== TransactionType.TRANSFER && (
            <ListRow
              leading={
                state.category != null ? (
                  <ItemIcon
                    iconName={state.category.icon ?? null}
                    color={state.category.color}
                    size="s"
                    style={{ margin: space.xs }}
                  />
                ) : undefined
              }
              icon={state.category == null ? Icons.Categories : undefined}
              title={state.category?.name ?? t('add_category')}
              subtitle={state.category != null ? t('choose_category') : null}
              chevron
              onPress={() => state.setCategoryPickerVisible(true)}
            />
          )}
          {ruleSet && state.startDate != null ? (
            <ListRow
              icon={state.oneTime ? Icons.Planned : Icons.Recurring}
              title={t(state.oneTime ? 'planned_for' : 'planned_start_at')}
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
              title={t('add_planned_date_payment')}
              chevron
              onPress={showRecurringRuleModal}
            />
          )}
          <ListRow
            icon={Icons.File}
            title={isNotNullOrBlank(state.description) ? t('description') : t('add_description')}
            subtitle={isNotNullOrBlank(state.description) ? state.description : null}
            chevron
            onPress={() => state.setDescriptionSheetVisible(true)}
          />
        </ListGroup>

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
        visible={state.typeSheetVisible}
        onDismiss={() => state.setTypeSheetVisible(false)}
        selected={type}
        onSelect={(newTransactionType) => {
          state.setTypeSheetVisible(false);
          state.updateType(newTransactionType);
          if (shouldFocusAmount(state.amount)) {
            state.setAmountSheetVisible(true);
          }
        }}
      />

      <AmountSheet
        visible={state.amountSheetVisible}
        onDismiss={() => state.setAmountSheetVisible(false)}
        currency={state.currency}
        initialAmount={state.amount}
        tone={moneyKind(type) === 'income' ? 'income' : moneyKind(type) === 'expense' ? 'expense' : 'transfer'}
        title={typeLabel(type)}
        onConfirm={(newAmount) => {
          state.updateAmount(newAmount);
          if (shouldFocusCategory(state.category, type)) {
            state.setCategoryPickerVisible(true);
          } else if (shouldFocusRecurring(state.startDate, state.intervalN, state.intervalType, state.oneTime)) {
            showRecurringRuleModal();
          } else if (shouldFocusTitle(title, type)) {
            focusTitle();
          }
        }}
      />

      <AccountPicker
        visible={state.accountPickerVisible}
        onDismiss={() => state.setAccountPickerVisible(false)}
        accounts={state.accounts}
        baseCurrency={state.currency}
        selectedId={state.account?.id ?? null}
        onSelect={state.updateAccount}
        onAddNew={() => state.setAccountEditVisible(true)}
      />

      <CategoryPicker
        visible={state.categoryPickerVisible}
        onDismiss={() => state.setCategoryPickerVisible(false)}
        categories={state.categories}
        selectedId={state.category?.id ?? null}
        onSelect={(newCategory) => {
          state.updateCategory(newCategory);
          // Kotlin opened the rule modal after every category pick; here only while the rule is still missing.
          if (shouldFocusRecurring(state.startDate, state.intervalN, state.intervalType, state.oneTime)) {
            showRecurringRuleModal();
          } else if (shouldFocusTitle(title, type)) {
            focusTitle();
          }
        }}
        onClear={() => state.updateCategory(null)}
        onAddNew={() => state.setCategoryEdit({ category: null })}
        onEdit={(category) => state.setCategoryEdit({ category })}
      />

      {/* Kotlin `AccountModalData(account = null, baseCurrency = currency, balance = 0.0)` */}
      <AccountEditSheet
        visible={state.accountEditVisible}
        account={null}
        baseCurrency={state.currency}
        balance={0.0}
        onDismiss={() => state.setAccountEditVisible(false)}
        onCreate={(data) => runAction('create account', state.createAccount(data))}
      />

      <CategoryEditSheet
        visible={state.categoryEdit != null}
        category={state.categoryEdit?.category ?? null}
        onDismiss={() => state.setCategoryEdit(null)}
        onCreate={(data) => runAction('create category', state.createCategory(data))}
        onEdit={(updatedCategory) => runAction('edit category', state.editCategory(updatedCategory))}
      />

      <RecurringRuleSheet
        modal={state.recurringRule}
        onDismiss={state.closeRecurringRule}
        onRuleChanged={(startDate, oneTime, intervalN, intervalType) => {
          state.updateRule(startDate, oneTime, intervalN, intervalType);
          if (shouldFocusCategory(state.category, type)) {
            state.setCategoryPickerVisible(true);
          } else if (shouldFocusTitle(title, type)) {
            focusTitle();
          }
        }}
      />

      <DescriptionSheet
        visible={state.descriptionSheetVisible}
        onDismiss={() => state.setDescriptionSheetVisible(false)}
        description={state.description}
        onDescriptionChanged={state.updateDescription}
      />

      <Dialog
        visible={state.deleteDialogVisible}
        onDismiss={() => state.setDeleteDialogVisible(false)}
        title={t('confirm_deletion')}
        message={t('planned_payment_confirm_deletion_description')}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => runAction('delete planned payment', state.delete())}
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
    </Screen>
  );
}
