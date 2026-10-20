/**
 * Create / edit a budget — the fresh `BudgetModal`. Driven by the VM's `BudgetModalData`.
 *
 * Functional reference: Kotlin `BudgetModal` — name, amount (amount modal), categories (multi-select; none = total
 * budget), the budget's account ids are kept as they were (no UI, like Kotlin). Save is enabled when the name is not
 * blank and the amount is > 0. Delete (edit only) goes through a confirmation.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { determineBudgetType } from '@ivy/budgets/BudgetExt';
import type { BudgetModalData } from '@ivy/budgets/BudgetModal';
import { AmountSheet, useOpenSession } from '@ivy/fern/components';
import {
  Button,
  Chip,
  ColorDot,
  Dialog,
  FText,
  IconButton,
  Icons,
  MoneyText,
  Sheet,
  Tappable,
  TextField,
  useFern,
} from '@ivy/fern/ui';
import type { UUID } from '@ivy/kotlin/UUID';
import { Budget, parseAccountIds, parseCategoryIds } from '@ivy/legacy/datamodel/Budget';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { CreateBudgetData } from '@ivy/wallet/domain/deprecated/logic/model/CreateBudgetData';
import { t } from '@ivy/core/i18n';

export interface BudgetEditSheetProps {
  /** `BudgetScreenState.budgetModalData` (null = closed) */
  modal: BudgetModalData | null;
  onDismiss: () => void;
  onCreate: (data: CreateBudgetData) => void;
  onEdit: (budget: Budget) => void;
  onDelete: (budget: Budget) => void;
}

export function BudgetEditSheet(props: BudgetEditSheetProps): ReactNode {
  const visible = props.modal != null;
  const session = useOpenSession(visible);
  // keep the last modal while the sheet animates out
  const [shown, setShown] = useState(props.modal);
  if (props.modal != null && props.modal !== shown) setShown(props.modal);
  // Kotlin `remember(modal)`: every opening (and every new modal) starts from the modal's budget
  return <BudgetEditSheetBody key={`${session}:${shown?.id ?? ''}`} {...props} modal={shown} visible={visible} />;
}

function BudgetEditSheetBody({
  modal,
  visible,
  onDismiss,
  onCreate,
  onEdit,
  onDelete,
}: BudgetEditSheetProps & { visible: boolean }): ReactNode {
  const { colors, radius, space } = useFern();
  const initialBudget = modal?.budget ?? null;
  const currency = modal?.baseCurrency ?? '';

  const [name, setName] = useState(initialBudget?.name ?? '');
  const [amount, setAmount] = useState(initialBudget?.amount ?? 0.0);
  const [categoryIds, setCategoryIds] = useState<readonly UUID[]>(() =>
    initialBudget != null ? parseCategoryIds(initialBudget) : [],
  );
  const [accountIds] = useState<readonly UUID[]>(() => (initialBudget != null ? parseAccountIds(initialBudget) : []));
  const [amountVisible, setAmountVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  const canSave = isNotNullOrBlank(name) && amount > 0.0;

  const save = (): void => {
    if (initialBudget != null) {
      onEdit({
        ...initialBudget,
        name: name.trim(),
        amount,
        categoryIdsSerialized: Budget.serialize(categoryIds),
        accountIdsSerialized: Budget.serialize(accountIds),
      });
    } else {
      onCreate(
        CreateBudgetData({
          name: name.trim(),
          amount,
          categoryIdsSerialized: Budget.serialize(categoryIds),
          accountIdsSerialized: Budget.serialize(accountIds),
        }),
      );
    }
    onDismiss();
  };

  const toggle = (id: UUID): void =>
    setCategoryIds((ids) => (ids.includes(id) ? ids.filter((it) => it !== id) : [...ids, id]));

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={onDismiss}
        title={initialBudget != null ? t('edit_budget') : t('create_budget')}
        headerAction={
          initialBudget != null ? (
            <IconButton
              icon={Icons.Delete}
              label={t('delete')}
              color={colors.danger}
              onPress={() => setDeleteVisible(true)}
            />
          ) : undefined
        }
        footer={
          <Button label={initialBudget != null ? t('save') : t('add')} onPress={save} disabled={!canSave} fullWidth />
        }
      >
        <View style={{ gap: space.xl }}>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder={t('budget_name')}
            autoFocus={modal?.autoFocusKeyboard ?? true}
            autoCapitalize="sentences"
          />

          <View style={{ gap: space.s }}>
            <FText variant="overline" color="textMuted">
              {t('budget_amount_uppercase')}
            </FText>
            <Tappable
              onPress={() => setAmountVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={t('budget_amount_uppercase')}
              style={{
                minHeight: 64,
                paddingHorizontal: space.l,
                borderRadius: radius.m,
                backgroundColor: colors.surfaceAlt,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.m,
              }}
            >
              <View style={{ flex: 1 }}>
                {amount > 0 ? (
                  <MoneyText amount={amount} currency={currency} size="L" />
                ) : (
                  <FText variant="body" color="primary">
                    {`${t('set')} · ${currency}`}
                  </FText>
                )}
              </View>
              <IconButton icon={Icons.Edit} label={t('set')} onPress={() => setAmountVisible(true)} />
            </Tappable>
          </View>

          <View style={{ gap: space.s }}>
            <FText variant="overline" color="textMuted">
              {determineBudgetType(categoryIds.length)}
            </FText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
              {(modal?.categories ?? []).map((category) => {
                const id = category.id.value;
                const selected = categoryIds.includes(id);
                return (
                  <Chip
                    key={id}
                    label={category.name.value}
                    selected={selected}
                    leading={<ColorDot color={category.color.value} />}
                    onPress={() => toggle(id)}
                  />
                );
              })}
            </View>
          </View>
        </View>
      </Sheet>

      <AmountSheet
        visible={amountVisible}
        onDismiss={() => setAmountVisible(false)}
        currency={currency}
        initialAmount={amount}
        title={t('budget_amount_uppercase')}
        onConfirm={setAmount}
      />

      <Dialog
        visible={deleteVisible}
        onDismiss={() => setDeleteVisible(false)}
        title={t('confirm_deletion')}
        message={t('confirm_budget_deletion_warning', name)}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => {
          if (initialBudget != null) onDelete(initialBudget);
          setDeleteVisible(false);
          onDismiss();
        }}
      />
    </>
  );
}
