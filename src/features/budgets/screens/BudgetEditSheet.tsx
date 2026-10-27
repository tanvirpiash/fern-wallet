/**
 * Create / edit a budget — the fresh `BudgetModal`, driven by the screen's `BudgetModal`.
 *
 * Functional reference: Kotlin `BudgetModal` — name, amount (amount modal), categories (multi-select; none = total
 * budget), the budget's account ids are kept as they were (no UI, like Kotlin). Save is enabled when the name is not
 * blank and the amount is > 0. Delete (edit only) goes through a confirmation.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { t } from '@fern/core/i18n';
import { AmountSheet, FormLabel, useOpenSession } from '@fern/fern/components';
import {
  Button,
  Chip,
  Dialog,
  fieldHeight,
  FText,
  Icon,
  IconButton,
  Icons,
  MoneyText,
  Sheet,
  Tappable,
  TextField,
  useFern,
} from '@fern/fern/ui';
import type { Budget } from '../data/budgets';
import type { BudgetModal } from '../hooks/useBudgetsScreen';
import type { CreateBudgetData } from '../logic/budgetActions';
import { determineBudgetType, parseAccountIds, parseCategoryIds, serializeIds } from '../logic/budgetIds';

export interface BudgetEditSheetProps {
  /** null = closed */
  modal: BudgetModal | null;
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
  const [categoryIds, setCategoryIds] = useState<readonly string[]>(() =>
    initialBudget != null ? parseCategoryIds(initialBudget) : [],
  );
  const [accountIds] = useState<readonly string[]>(() => (initialBudget != null ? parseAccountIds(initialBudget) : []));
  const [amountVisible, setAmountVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  const canSave = name.trim().length > 0 && amount > 0.0;

  const save = (): void => {
    if (initialBudget != null) {
      onEdit({
        ...initialBudget,
        name: name.trim(),
        amount,
        categoryIdsSerialized: serializeIds(categoryIds),
        accountIdsSerialized: serializeIds(accountIds),
      });
    } else {
      onCreate({
        name: name.trim(),
        amount,
        categoryIdsSerialized: serializeIds(categoryIds),
        accountIdsSerialized: serializeIds(accountIds),
      });
    }
    onDismiss();
  };

  const toggle = (id: string): void =>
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
        <View>
          <TextField
            value={name}
            onChangeText={setName}
            placeholder={t('budget_name')}
            autoFocus={modal?.autoFocusKeyboard ?? true}
            autoCapitalize="sentences"
          />

          <FormLabel>{t('budget_amount_uppercase')}</FormLabel>
          <Tappable
            onPress={() => setAmountVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={t('budget_amount_uppercase')}
            style={{
              minHeight: fieldHeight,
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
            {/* the field is the button: a glyph, not a button inside it (a Compose button inside a Tappable never gets its tap) */}
            <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Icon icon={Icons.Edit} size={20} color="text" />
            </View>
          </Tappable>

          <FormLabel>{determineBudgetType(categoryIds.length)}</FormLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
            {(modal?.categories ?? []).map((category) => {
              const id = category.id;
              const selected = categoryIds.includes(id);
              return (
                <Chip
                  key={id}
                  label={category.name}
                  selected={selected}
                  dot={category.color}
                  onPress={() => toggle(id)}
                />
              );
            })}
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
