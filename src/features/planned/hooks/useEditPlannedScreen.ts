/**
 * Edit planned payment state (Kotlin `EditPlannedViewModel` + the `onScreenStart` of `EditPlannedScreen`): the rule as
 * a form draft, the sheets / dialogs, and the actions. Changes stay in the form until Save validates, saves and
 * closes (user decision 2026-10-25: explicit save; Kotlin saved each change of an existing rule right away). Back
 * with unsaved changes asks "Discard changes?"; discarding leaves the stored rule and its payments as they were.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { LocalDateTime } from '@js-joda/core';
import { findAllCategories, type Category } from '@fern/features/categories/logic/categories';
import * as accounts from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import * as settings from '@fern/features/settings/data/settings';
import { useBackHandler } from '@fern/navigation/routing';
import { mandatoryFilled, type EditPlannedScreen } from '@fern/navigation/Screens';
import type { CreateAccountData } from '@fern/features/accounts/logic/accountCreator';
import type { CreateCategoryData } from '@fern/features/categories/logic/categoryCreator';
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
import { actionFailed } from '@fern/core/failures';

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

const text = (value: string | null): string | null => value?.trim() || null;

/** What saving the form would store (blank texts = none): two forms with the same key need no save. */
function savedKey(f: FormFields): string {
  return JSON.stringify([
    f.type,
    f.startDate?.toString() ?? null,
    f.intervalN,
    f.intervalType,
    f.oneTime,
    text(f.title),
    text(f.description),
    f.account?.id ?? null,
    f.category?.id ?? null,
    f.amount,
  ]);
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
    useScreenQuery({
      queryKey: ['planned', 'accounts'],
      meta: { tables: [accounts.ACCOUNTS_TABLE] },
      queryFn: () => accounts.findAll(),
    }).data ?? [];
  const categories =
    useScreenQuery({
      queryKey: ['planned', 'categories'],
      meta: { tables: [CATEGORIES_TABLE] },
      queryFn: () => findAllCategories(),
    }).data ?? [];
  const baseCurrency = useScreenQuery({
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
  const [discardDialogVisible, setDiscardDialogVisible] = useState(false);
  // What is stored (edit mode, after each save) or the new form's defaults; the form differs = unsaved changes.
  const [savedForm, setSavedForm] = useState<string | null>(null);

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
        // a new payment's defaults: its type and account; values handed over (Edit transaction → "add planned
        // date") are the user's input
        setSavedForm(
          savedKey(editMode ? loaded : { ...loaded, amount: 0.0, category: null, title: null, description: null }),
        );
      }
    })().catch((e: unknown) => console.error(e));
    return () => {
      active = false;
    };
  }, [screen, editMode]);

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

  /** Kotlin `save(closeScreen = true)`: a silent no-op while invalid; a failure says so and lets the user try again. */
  const save = async (current: PlannedForm | null): Promise<void> => {
    if (current == null || !validatePlannedForm(current)) return;
    if (!startClosing()) return;
    try {
      await savePlannedRule(plannedRuleToSave(current));
      setSavedForm(savedKey(current));
      router.back();
    } catch (e) {
      actionFailed('save planned payment')(e);
      stopClosing();
    }
  };

  /** Applies a change to the form (saved by Save). */
  const update = (patch: Partial<FormFields>): void => {
    const current = formRef.current;
    if (current == null) return;
    setForm({ ...current, ...patch });
  };

  const shown: FormFields = form ?? emptyForm(screen);
  const currency = shown.account != null ? (shown.account.currency ?? baseCurrency ?? '') : '';

  /** The form differs from what is stored (a new one: from its defaults). */
  const unsavedChanges = form != null && savedForm != null && savedKey(form) !== savedForm;
  /** Back (hardware or the top bar's close): `true` = handled — the screen is closing, or the discard question. */
  const onBack = (): boolean => {
    if (closingRef.current) return true;
    if (!unsavedChanges) return false;
    setDiscardDialogVisible(true);
    return true;
  };
  useBackHandler(onBack);

  return {
    editMode,
    ...shown,
    currency,
    accounts: accountList,
    categories,
    /** Kotlin `validate()` (Save is disabled while it fails) */
    canSave: validatePlannedForm(shown),
    /** Save does something: an existing rule needs changes first */
    saveEnabled: validatePlannedForm(shown) && (!editMode || unsavedChanges),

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
    save: () => save(formRef.current),
    delete: async () => {
      setDeleteDialogVisible(false);
      if (!startClosing()) return;
      const rule = formRef.current?.rule;
      try {
        if (rule != null) await deletePlannedRule(rule.id);
        router.back();
      } catch (e) {
        stopClosing();
        throw e;
      }
    },
    /** Save / Delete is closing the screen (their buttons are disabled) */
    closing,
    unsavedChanges,
    /** the top bar's close: like back */
    close: () => {
      if (!onBack()) router.back();
    },
    discardDialogVisible,
    keepEditing: () => setDiscardDialogVisible(false),
    /** "Discard": closes without saving (what is stored stays) */
    discard: () => {
      setDiscardDialogVisible(false);
      if (startClosing()) router.back();
    },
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
