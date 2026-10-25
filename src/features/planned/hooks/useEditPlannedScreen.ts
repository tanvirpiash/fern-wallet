/**
 * Edit planned payment state (Kotlin `EditPlannedViewModel` + the `onScreenStart` of `EditPlannedScreen`): the rule as
 * a form draft, the sheets / dialogs, and the actions. In edit mode every change saves right away (without closing);
 * Save validates, saves and closes.
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { LocalDateTime } from '@js-joda/core';
import { findAllCategories, type Category } from '@ivy/features/categories/logic/categories';
import * as accounts from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import * as settings from '@ivy/features/settings/data/settings';
import { mandatoryFilled, type EditPlannedScreen } from '@ivy/navigation/Screens';
import type { CreateAccountData } from '@ivy/features/accounts/logic/accountCreator';
import type { CreateCategoryData } from '@ivy/features/categories/logic/categoryCreator';
import {
  createAccount,
  createCategory,
  deletePlannedRule,
  editCategory,
  loadPlannedForm,
  plannedRuleToSave,
  savePlannedRule,
  validatePlannedForm,
  type IntervalType,
  type PlannedForm,
  type TransactionType,
} from '../logic/editPlanned';

/** Kotlin `RecurringRuleModalData` (null = the rule sheet is closed). */
export interface RecurringRuleDraft {
  readonly initialStartDate: LocalDateTime | null;
  readonly initialIntervalN: number | null;
  readonly initialIntervalType: IntervalType | null;
  readonly initialOneTime: boolean;
}

/** Kotlin `CategoryModalData` (null = closed; `category` null = create). */
export interface CategoryEditDraft {
  readonly category: Category | null;
}

type FormFields = Omit<PlannedForm, 'rule'>;

function emptyForm(screen: EditPlannedScreen): FormFields {
  return {
    type: screen.type,
    startDate: null,
    intervalN: null,
    intervalType: null,
    oneTime: false,
    initialTitle: null,
    title: null,
    description: null,
    account: null,
    category: null,
    amount: 0.0,
  };
}

const ruleDraft = (f: FormFields): RecurringRuleDraft => ({
  initialStartDate: f.startDate,
  initialIntervalN: f.intervalN,
  initialIntervalType: f.intervalType,
  initialOneTime: f.oneTime,
});

export function useEditPlannedScreen(screen: EditPlannedScreen) {
  const editMode = screen.plannedPaymentRuleId != null;
  const createFlow = !editMode;

  const accountList =
    useQuery({
      queryKey: ['planned', 'accounts'],
      meta: { tables: [accounts.ACCOUNTS_TABLE] },
      queryFn: () => accounts.findAll(),
    }).data ?? [];
  const categories =
    useQuery({
      queryKey: ['planned', 'categories'],
      meta: { tables: [CATEGORIES_TABLE] },
      queryFn: () => findAllCategories(),
    }).data ?? [];
  const baseCurrency = useQuery({
    queryKey: ['planned', 'baseCurrency'],
    meta: { tables: [settings.SETTINGS_TABLE] },
    queryFn: async () => (await settings.findFirst()).currency,
  }).data;

  // The draft: a ref for the actions (always the latest, also in async callbacks) + state to render it.
  const formRef = useRef<PlannedForm | null>(null);
  const [form, setFormState] = useState<PlannedForm | null>(null);
  const setForm = (next: PlannedForm): void => {
    formRef.current = next;
    setFormState(next);
  };

  // Sheets & dialogs. Kotlin `onScreenStart`, create mode: prefilled amount + account → the rule sheet first,
  // otherwise the payment type sheet.
  const [typeSheetVisible, setTypeSheetVisible] = useState(() => createFlow && !mandatoryFilled(screen));
  const [recurringRule, setRecurringRule] = useState<RecurringRuleDraft | null>(() =>
    createFlow && mandatoryFilled(screen) ? ruleDraft(emptyForm(screen)) : null,
  );
  const [amountSheetVisible, setAmountSheetVisible] = useState(false);
  const [categoryPickerVisible, setCategoryPickerVisible] = useState(false);
  const [accountPickerVisible, setAccountPickerVisible] = useState(false);
  const [descriptionSheetVisible, setDescriptionSheetVisible] = useState(false);
  const [deleteDialogVisible, setDeleteDialogVisible] = useState(false);
  const [categoryEdit, setCategoryEdit] = useState<CategoryEditDraft | null>(null);
  const [accountEditVisible, setAccountEditVisible] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const all = await accounts.findAll();
      if (!active) return;
      if (all.length === 0) {
        router.back();
        return;
      }
      const loaded = await loadPlannedForm(screen, all);
      if (active) {
        formRef.current = loaded;
        setFormState(loaded);
      }
    })().catch((e: unknown) => console.error(e));
    return () => {
      active = false;
    };
  }, [screen]);

  // Save / Delete close the screen once: a second tap while the first write ran (or the screen animated out)
  // regenerated the planned payments again and closed the screen below this one too. Failures reopen them.
  const closingRef = useRef(false);
  const [closing, setClosing] = useState(false);
  const startClosing = (): boolean => {
    if (closingRef.current) return false;
    closingRef.current = true;
    setClosing(true);
    return true;
  };
  const stopClosing = (): void => {
    closingRef.current = false;
    setClosing(false);
  };

  /** Kotlin `save(closeScreen)`: a silent no-op while invalid; failures are only logged. */
  const save = async (current: PlannedForm | null, closeScreen: boolean): Promise<void> => {
    if (current == null || !validatePlannedForm(current)) return;
    if (closeScreen && !startClosing()) return;
    try {
      await savePlannedRule(plannedRuleToSave(current));
      if (closeScreen) router.back();
    } catch (e) {
      console.error(e); // e.printStackTrace()
      if (closeScreen) stopClosing();
    }
  };

  /** Applies a change; in edit mode it's saved right away (Kotlin `saveIfEditMode()`). */
  const update = (patch: Partial<FormFields>): void => {
    const current = formRef.current;
    if (current == null) return;
    const next = { ...current, ...patch };
    setForm(next);
    if (editMode) void save(next, false);
  };

  const shown: FormFields = form ?? emptyForm(screen);
  const currency = shown.account != null ? (shown.account.currency ?? baseCurrency ?? '') : '';

  return {
    editMode,
    ...shown,
    currency,
    accounts: accountList,
    categories,
    /** Kotlin `validate()` (Save is disabled while it fails) */
    canSave: validatePlannedForm(shown),

    updateRule: (
      startDate: LocalDateTime,
      oneTime: boolean,
      intervalN: number | null,
      intervalType: IntervalType | null,
    ) => update({ startDate, oneTime, intervalN, intervalType }),
    updateAmount: (amount: number) => update({ amount }),
    updateTitle: (title: string | null) => update({ title }),
    updateDescription: (description: string | null) => update({ description }),
    updateCategory: (category: Category | null) => update({ category }),
    updateAccount: (account: accounts.Account) => update({ account }),
    updateType: (type: TransactionType) => update({ type }),
    save: () => save(formRef.current, true),
    delete: async () => {
      setDeleteDialogVisible(false);
      if (!startClosing()) return;
      try {
        const rule = formRef.current?.rule;
        if (rule != null) await deletePlannedRule(rule.id);
        router.back();
      } catch (e) {
        stopClosing();
        throw e;
      }
    },
    /** Save / Delete is closing the screen (their buttons are disabled) */
    closing,
    createCategory: async (data: CreateCategoryData) => {
      const created = await createCategory(data);
      if (created != null) update({ category: created });
    },
    editCategory: (updatedCategory: Category) => editCategory(updatedCategory),
    createAccount: (data: CreateAccountData) => createAccount(data),

    typeSheetVisible,
    setTypeSheetVisible,
    amountSheetVisible,
    setAmountSheetVisible,
    categoryPickerVisible,
    setCategoryPickerVisible,
    accountPickerVisible,
    setAccountPickerVisible,
    descriptionSheetVisible,
    setDescriptionSheetVisible,
    deleteDialogVisible,
    setDeleteDialogVisible,
    categoryEdit,
    setCategoryEdit,
    accountEditVisible,
    setAccountEditVisible,
    recurringRule,
    closeRecurringRule: () => setRecurringRule(null),
    /** Opens the rule sheet with the current rule. */
    openRecurringRule: () => setRecurringRule(ruleDraft(formRef.current ?? shown)),
  };
}
