/**
 * Create / edit transaction state (Kotlin `EditTransactionViewModel`): the transaction being edited, what the screen
 * shows, and the actions. In edit mode every change saves right away (without closing, Kotlin `saveIfEditMode()`);
 * Add / Save validate, save and close. Back with unsaved changes asks "Discard changes?" (user decision 2026-10-25).
 *
 * The VM's mutable fields that async actions read (the loaded transaction, the trimmed-later title, the paid-for date,
 * "accounts changed", the base currency) live in a ref; what the screen renders lives in state mirrored by a ref, so
 * an action always sees the latest values (like the VM's `mutableStateOf` reads).
 */
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { Instant, LocalDateTime } from '@js-joda/core';
import { t } from '@ivy/core/i18n';
import { prefs, PrefKey } from '@ivy/core/storage/prefs';
import { showToast } from '@ivy/core/toast';
import * as accounts from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { FeatureFlags } from '@ivy/features/feature-flags/data/featureFlags';
import { useFeature } from '@ivy/features/feature-flags/hooks/useFeature';
import * as settings from '@ivy/features/settings/data/settings';
import { toLowerCaseLocal } from '@ivy/core/text';
import { resetTo, useBackHandler } from '@ivy/navigation/routing';
import { Routes, type EditTransactionScreen } from '@ivy/navigation/Screens';
import { createAccount, type CreateAccountData } from '@ivy/features/accounts/logic/accountCreator';
import { createCategory, editCategory, type CreateCategoryData } from '@ivy/features/categories/logic/categoryCreator';
import { convertAmount } from '@ivy/features/exchange-rates/logic/exchangeRates';
import { updateAssociatedLoanData } from '@ivy/features/loans/logic/loanTransactions';
import { payOrGet } from '@ivy/features/planned/logic/plannedPayments';
import {
  associateTag,
  associatedTagIds,
  createTag,
  defaultAccountId,
  deleteTag,
  deleteTransaction,
  duplicateTransaction,
  findAllTags,
  findCategory,
  loadedExchangeRate,
  loadLoanDisplay,
  loadSortedCategories,
  loadTransaction,
  newTransaction,
  nextExchangeRate,
  NO_EXCHANGE_RATE,
  NO_LOAN,
  removeTagAssociation,
  saveTag,
  searchTags,
  transactionToSave,
  TransactionType,
  validateTransaction,
  writeTransaction,
  type Account,
  type Category,
  type ExchangeRateState,
  type LoanDisplay,
  type Tag,
  type Transaction,
} from '../logic/editTransaction';
import { suggestTitles } from '../logic/titleSuggestions';
import {
  nowInstant,
  nowLocalTime,
  toLocalDate,
  toLocalDateTime,
  toLocalTime,
  toUTC,
  today,
} from '@ivy/core/time/clock';
import { pickDateOfInstant, pickTime } from '@ivy/core/time/pickers';

/** Kotlin `tagSearchDebounceTimeInMills` */
const TAG_SEARCH_DEBOUNCE_MS = 500;

/** What the screen shows (Kotlin `EditTransactionViewState`, minus the lists that are queries here). */
export interface EditTransactionState {
  readonly transactionType: TransactionType;
  readonly initialTitle: string | null;
  readonly titleSuggestions: readonly string[];
  readonly currency: string;
  readonly description: string | null;
  readonly dateTime: Instant | null;
  readonly dueDate: Instant | null;
  readonly account: Account | null;
  readonly toAccount: Account | null;
  readonly category: Category | null;
  readonly amount: number;
  readonly hasChanges: boolean;
  readonly displayLoanHelper: LoanDisplay;
  /** loan data is recalculated in the background (the screen is blocked) */
  readonly backgroundProcessingStarted: boolean;
  readonly customExchangeRateState: ExchangeRateState;
  readonly tags: readonly Tag[];
  readonly transactionAssociatedTags: readonly string[];
}

const INITIAL: EditTransactionState = {
  transactionType: TransactionType.EXPENSE,
  initialTitle: null,
  titleSuggestions: [],
  currency: '',
  description: null,
  dateTime: null,
  dueDate: null,
  account: null,
  toAccount: null,
  category: null,
  amount: 0.0,
  hasChanges: false,
  displayLoanHelper: NO_LOAN,
  backgroundProcessingStarted: false,
  customExchangeRateState: NO_EXCHANGE_RATE,
  tags: [],
  transactionAssociatedTags: [],
};

interface Fields {
  loaded: Transaction | null;
  title: string | null;
  paidHistory: Instant | null;
  /** used to optimise updating all loans / loan records */
  accountsChanged: boolean;
  baseUserCurrency: string | null;
  tagSearch: number;
}

const text = (value: string | null): string | null => value?.trim() || null;

/**
 * What saving would store (blank texts = none; `tags` only for a new transaction, an existing one stores them when
 * picked): the same key as what is stored / the new transaction's defaults = nothing to lose.
 */
function savedKey(s: EditTransactionState, title: string | null, tags: boolean): string {
  return JSON.stringify([
    s.transactionType,
    text(title),
    text(s.description),
    s.dateTime?.toEpochMilli() ?? null,
    s.dueDate?.toEpochMilli() ?? null,
    s.account?.id ?? null,
    s.toAccount?.id ?? null,
    s.category?.id ?? null,
    s.amount,
    s.customExchangeRateState.convertedAmount,
    tags ? [...s.transactionAssociatedTags].sort() : null,
  ]);
}

/** Kotlin `closeScreen()`: back, or Main when there's nothing to go back to (opened from a launcher shortcut). */
function closeScreen(): void {
  if (!router.canGoBack()) {
    resetTo(Routes.main);
  } else {
    router.back();
  }
}

function launch(work: Promise<unknown>): void {
  work.catch((e: unknown) => console.error(e));
}

async function baseCurrency(): Promise<string> {
  return (await settings.findFirst()).currency;
}

export function useEditTransactionScreen(screen: EditTransactionScreen) {
  const editMode = screen.initialTransactionId != null;
  const showTitleSuggestions = useFeature(FeatureFlags.showTitleSuggestions);
  const sortCategoriesAscending = useFeature(FeatureFlags.sortCategoriesAscending);

  const accountList =
    useQuery({
      queryKey: ['editTransaction', 'accounts'],
      meta: { tables: [accounts.ACCOUNTS_TABLE] },
      queryFn: () => accounts.findAll(),
    }).data ?? [];
  const categories =
    useQuery({
      queryKey: ['editTransaction', 'categories', sortCategoriesAscending],
      meta: { tables: [CATEGORIES_TABLE] },
      queryFn: () => loadSortedCategories(sortCategoriesAscending),
    }).data ?? [];

  const [state, setState] = useState(INITIAL);
  const stateRef = useRef(state);
  const set = (patch: Partial<EditTransactionState>): void => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  };
  const fields = useRef<Fields>({
    loaded: null,
    title: null,
    paidHistory: null,
    accountsChanged: false,
    baseUserCurrency: null,
    tagSearch: 0,
  });
  const tagSearchTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  // What is stored (edit mode: after each save) or the new transaction's defaults; null until loaded.
  const savedForm = useRef<string | null>(null);
  const [discardDialogVisible, setDiscardDialogVisible] = useState(false);
  // An action that closes the screen runs (Add / Save / Pay / Duplicate / Delete). A second tap while the first write
  // ran or the screen animated out paid / duplicated again and closed the screen below this one too (the screen
  // under it, or Main's back exits the app). Only failures reopen the actions.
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

  // ---------------------------------------------------------------- start

  useEffect(() => {
    let active = true;
    const timers = tagSearchTimers.current;
    const update = (patch: Partial<EditTransactionState>): void => {
      if (!active) return;
      stateRef.current = { ...stateRef.current, ...patch };
      setState(stateRef.current);
    };
    const f = fields.current;
    const start = async (): Promise<void> => {
      f.baseUserCurrency = await baseCurrency();
      const tagList = findAllTags();
      tagList.catch(() => undefined);

      const all = await accounts.findAll();
      if (!active) return;
      if (all.length === 0) {
        closeScreen();
        return;
      }

      // reset()
      f.loaded = null;
      update({ initialTitle: null, description: null, dueDate: null, category: null, hasChanges: false });

      const id = screen.initialTransactionId;
      const loaded =
        (id != null ? await loadTransaction(id) : null) ??
        newTransaction(
          defaultAccountId(screen, all, prefs.getString(PrefKey.lastSelectedAccountId, null)),
          screen.categoryId,
          screen.type,
        );
      if (!active) return;
      f.loaded = loaded;
      update({ tags: await tagList, transactionAssociatedTags: await associatedTagIds(loaded.id) });

      // display(transaction)
      const account = await accounts.findById(loaded.accountId);
      if (account == null) throw new Error('NullPointerException: account not found');
      const toAccount = loaded.toAccountId != null ? await accounts.findById(loaded.toAccountId) : null;
      const category = loaded.categoryId != null ? await findCategory(loaded.categoryId) : null;
      const currency = account.currency ?? (await baseCurrency());
      const displayLoanHelper = await loadLoanDisplay(loaded);
      if (!active) return;
      f.title = loaded.title;
      f.paidHistory = loaded.paidForDateTime;
      update({
        transactionType: loaded.type,
        initialTitle: loaded.title,
        dateTime: loaded.dateTime,
        description: loaded.description,
        dueDate: loaded.dueDate,
        account,
        toAccount,
        category,
        amount: loaded.amount,
        currency,
        customExchangeRateState: loadedExchangeRate(loaded, all, account, currency),
        displayLoanHelper,
      });
      if (active) savedForm.current = savedKey(stateRef.current, f.title, !editMode);
    };
    launch(start());
    return () => {
      active = false;
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, [screen, editMode]);

  // ---------------------------------------------------------------- helpers

  const loadedTransaction = (): Transaction => {
    const loaded = fields.current.loaded;
    if (loaded == null) throw new Error('Loaded transaction is null');
    return loaded;
  };
  const updateLoaded = (patch: Partial<Transaction>): void => {
    fields.current.loaded = { ...loadedTransaction(), ...patch };
  };

  const saveInternal = async (close: boolean): Promise<void> => {
    try {
      const s = stateRef.current;
      const f = fields.current;
      const saving = savedKey(s, f.title, !editMode);
      f.loaded = transactionToSave(
        loadedTransaction(),
        {
          account: s.account,
          toAccount: s.toAccount,
          convertedAmount: s.customExchangeRateState.convertedAmount,
          title: f.title,
          description: s.description,
          amount: s.amount,
          type: s.transactionType,
          dueDate: s.dueDate,
          paidFor: f.paidHistory,
          categoryId: s.category?.id ?? null,
        },
        nowInstant(),
      );

      if (f.loaded.loanId != null) {
        await updateAssociatedLoanData(
          { ...f.loaded },
          () => set({ backgroundProcessingStarted: true }),
          () => set({ backgroundProcessingStarted: false }),
          f.accountsChanged,
        );
        // Reset Counter
        f.accountsChanged = false;
      }

      await writeTransaction(loadedTransaction());
      savedForm.current = saving;

      if (close) closeScreen();
    } catch (e) {
      console.error(e); // e.printStackTrace()
      if (close) stopClosing();
    }
  };

  /**
   * Kotlin `save(closeScreen)`: transfer problems → toast; a zero amount is silently not saved. A closing save runs
   * once (`closingStarted`: the caller already holds the closing guard).
   */
  const save = (close: boolean = true, closingStarted: boolean = false): void => {
    const s = stateRef.current;
    const validation = validateTransaction(s.transactionType, s.account, s.toAccount, s.amount);
    if (validation !== 'ok') {
      if (validation !== 'zeroAmount') showToast(t(validation));
      if (closingStarted) stopClosing();
      return;
    }
    if (close && !closingStarted && !startClosing()) return;
    void saveInternal(close);
  };

  const saveIfEditMode = (close: boolean = false, closingStarted: boolean = false): void => {
    if (editMode) {
      set({ hasChanges: true });
      save(close, closingStarted);
    } else if (closingStarted) {
      stopClosing();
    }
  };

  /** Runs an action that ends by closing the screen, once; a failure lets the user try again. */
  const closingAction = (work: () => Promise<void>): void => {
    if (!startClosing()) return;
    launch(
      work().catch((e: unknown) => {
        stopClosing();
        throw e;
      }),
    );
  };

  const updateCustomExchangeRateState = async (
    options: {
      toAccount?: Account | null;
      fromAccount?: Account | null;
      amount?: number | null;
      exchangeRate?: number | null;
      resetRate?: boolean;
    } = {},
  ): Promise<void> => {
    const s = stateRef.current;
    const baseUserCurrency = fields.current.baseUserCurrency;
    if (baseUserCurrency == null) {
      throw new Error('UninitializedPropertyAccessException: lateinit property baseUserCurrency');
    }
    const next = await nextExchangeRate(
      {
        current: s.customExchangeRateState,
        toAccount: options.toAccount ?? s.toAccount,
        fromAccount: options.fromAccount ?? s.account,
        amount: options.amount ?? s.amount,
        baseCurrency: baseUserCurrency,
        exchangeRate: options.exchangeRate ?? null,
        resetRate: options.resetRate ?? false,
      },
      convertAmount,
    );
    set({ customExchangeRateState: next.state });
    if (next.save) saveIfEditMode();
  };

  const updateTitleSuggestions = (title: string | null = loadedTransaction().title): void => {
    const s = stateRef.current;
    launch(
      (async () => {
        set({ titleSuggestions: await suggestTitles(title, s.category?.id ?? null, s.account?.id ?? null) });
      })(),
    );
  };

  const updateDateTime = (newDateTime: LocalDateTime): void => {
    const newDateTimeUtc = toUTC(newDateTime);
    updateLoaded({ dateTime: newDateTimeUtc });
    set({ dateTime: newDateTimeUtc });
    saveIfEditMode();
  };

  const refreshAssociatedTags = async (transactionId: string): Promise<void> => {
    set({ transactionAssociatedTags: await associatedTagIds(transactionId) });
  };

  const onCategoryChanged = (newCategory: Category | null): void => {
    updateLoaded({ categoryId: newCategory?.id ?? null });
    set({ category: newCategory });
    saveIfEditMode();
    updateTitleSuggestions();
  };

  const onDueDateChanged = (newDueDate: LocalDateTime | null): void => {
    const newDueDateUtc = newDueDate != null ? toUTC(newDueDate) : null;
    updateLoaded({ dueDate: newDueDateUtc });
    set({ dueDate: newDueDateUtc });
    saveIfEditMode();
  };

  /** The form differs from what is stored (a new one: from its defaults). */
  const hasUnsavedChanges = (): boolean =>
    savedForm.current != null && savedKey(stateRef.current, fields.current.title, !editMode) !== savedForm.current;

  /** Back (hardware or the top bar's close): `true` = handled — the screen is closing, or the discard question. */
  const onBack = (): boolean => {
    if (closingRef.current) return true;
    if (!hasUnsavedChanges()) return false;
    setDiscardDialogVisible(true);
    return true;
  };
  useBackHandler(onBack);

  // ---------------------------------------------------------------- actions

  return {
    editMode,
    ...state,
    /** an action that closes the screen is running (its buttons are disabled) */
    closing,
    /** the top bar's close: like back */
    close: (): void => {
      if (!onBack()) closeScreen();
    },
    discardDialogVisible,
    keepEditing: (): void => setDiscardDialogVisible(false),
    /** "Discard": closes without saving (what is stored stays) */
    discard: (): void => {
      setDiscardDialogVisible(false);
      if (startClosing()) closeScreen();
    },
    titleSuggestions: showTitleSuggestions ? state.titleSuggestions : [],
    accounts: accountList,
    categories,

    onAmountChanged: (newAmount: number): void =>
      launch(
        (async () => {
          updateLoaded({ amount: newAmount });
          set({ amount: newAmount });
          await updateCustomExchangeRateState({ amount: newAmount });
          saveIfEditMode();
        })(),
      ),

    onTitleChanged: (newTitle: string | null): void => {
      updateLoaded({ title: newTitle });
      fields.current.title = newTitle;
      saveIfEditMode();
      updateTitleSuggestions(newTitle);
    },

    onDescriptionChanged: (newDescription: string | null): void => {
      updateLoaded({ description: newDescription });
      set({ description: newDescription });
      saveIfEditMode();
    },

    onAccountChanged: (newAccount: Account): void =>
      launch(
        (async () => {
          updateLoaded({ accountId: newAccount.id });
          set({ account: newAccount });
          await updateCustomExchangeRateState({ fromAccount: newAccount });
          launch(
            (async () => {
              set({ currency: newAccount.currency ?? (await baseCurrency()) });
            })(),
          );
          fields.current.accountsChanged = true;
          // update last selected account
          prefs.setString(PrefKey.lastSelectedAccountId, newAccount.id);
          saveIfEditMode();
          updateTitleSuggestions();
        })(),
      ),

    onToAccountChanged: (newAccount: Account): void =>
      launch(
        (async () => {
          updateLoaded({ toAccountId: newAccount.id });
          set({ toAccount: newAccount });
          await updateCustomExchangeRateState({ toAccount: newAccount });
          saveIfEditMode();
        })(),
      ),

    onCategoryChanged,
    onDueDateChanged,

    /** Kotlin `handleChangeDate`: the date picker; keeps the time (or now). */
    onChangeDate: (): void =>
      launch(
        (async () => {
          const localDate = await pickDateOfInstant(fields.current.loaded?.dateTime ?? null);
          if (localDate == null) return;
          const dateTime = loadedTransaction().dateTime;
          const localTime = dateTime != null ? toLocalTime(dateTime) : nowLocalTime();
          updateDateTime(localDate.atTime(localTime));
        })(),
      ),

    /** Kotlin `handleChangeTime`: the time picker; keeps the date (or today). */
    onChangeTime: (): void =>
      launch(
        (async () => {
          const initialDateTime = fields.current.loaded?.dateTime ?? null;
          const localTime = await pickTime({
            initial: initialDateTime != null ? toLocalDateTime(initialDateTime).toLocalTime() : null,
          });
          if (localTime == null) return;
          const dateTime = loadedTransaction().dateTime;
          const localDate = dateTime != null ? toLocalDate(dateTime) : today();
          updateDateTime(localDate.atTime(localTime));
        })(),
      ),

    /**
     * The planned-for date picker; the new due date is at noon. Cancelling changes nothing (NOTE: Kotlin's cancel
     * listener reported the initial day, which moved the due time to noon).
     */
    onChangeDueDate: (): void => {
      const dueDate = stateRef.current.dueDate;
      if (dueDate == null) return;
      launch(
        (async () => {
          const date = await pickDateOfInstant(dueDate);
          if (date != null) onDueDateChanged(date.atTime(12, 0));
        })(),
      );
    },

    onSetTransactionType: (newTransactionType: TransactionType): void => {
      updateLoaded({ type: newTransactionType });
      set({ transactionType: newTransactionType });
      saveIfEditMode();
    },

    onPayPlannedPayment: (): void =>
      closingAction(async () => {
        const paid = await payOrGet(loadedTransaction());
        if (paid == null) {
          stopClosing();
          return;
        }
        fields.current.loaded = paid;
        fields.current.paidHistory = paid.paidForDateTime;
        set({ dueDate: paid.dueDate, dateTime: paid.dateTime });
        saveIfEditMode(true, true);
      }),

    delete: (): void =>
      closingAction(async () => {
        const loaded = fields.current.loaded;
        if (loaded != null) await deleteTransaction(loaded.id);
        closeScreen();
      }),

    duplicate: (): void =>
      closingAction(async () => {
        await duplicateTransaction(loadedTransaction(), stateRef.current.transactionAssociatedTags, nowInstant());
        closeScreen();
      }),

    /** Creates the category and selects it. */
    createCategory: (data: CreateCategoryData): void =>
      launch(
        (async () => {
          const created = await createCategory(data);
          if (created != null) onCategoryChanged(created);
        })(),
      ),

    editCategory: (updatedCategory: Category): void => launch(editCategory(updatedCategory)),

    createAccount: (data: CreateAccountData): void => launch(createAccount(data)),

    save,

    setHasChanges: (hasChanges: boolean): void => set({ hasChanges }),

    /** null = reset to the current rate */
    updateExchangeRate: (exRate: number | null): void =>
      launch(updateCustomExchangeRateState({ exchangeRate: exRate, resetRate: exRate == null })),

    // ---------------------------------------------------------------- tags

    createTag: (name: string): void =>
      launch(
        (async () => {
          if (await createTag(name, toLowerCaseLocal)) set({ tags: await findAllTags() });
          saveIfEditMode();
        })(),
      ),

    selectTag: (selectedTag: Tag): void =>
      launch(
        (async () => {
          const id = loadedTransaction().id;
          await associateTag(id, selectedTag.id);
          await refreshAssociatedTags(id);
        })(),
      ),

    deselectTag: (selectedTag: Tag): void =>
      launch(
        (async () => {
          const id = loadedTransaction().id;
          await removeTagAssociation(id, selectedTag.id);
          await refreshAssociatedTags(id);
        })(),
      ),

    /**
     * Kotlin `searchTag`: each query searches after 500 ms; a newer search cancels the one still running (the
     * delays themselves aren't cancelled, like Kotlin).
     */
    searchTags: (query: string): void => {
      const timers = tagSearchTimers.current;
      const timer = setTimeout(() => {
        timers.delete(timer);
        const search = ++fields.current.tagSearch;
        launch(
          (async () => {
            const found = await searchTags(query, toLowerCaseLocal);
            if (search === fields.current.tagSearch) set({ tags: found });
          })(),
        );
      }, TAG_SEARCH_DEBOUNCE_MS);
      timers.add(timer);
    },

    deleteTag: (selectedTag: Tag): void =>
      launch(
        (async () => {
          await deleteTag(selectedTag.id);
          set({ tags: await findAllTags() });
        })(),
      ),

    editTag: (newTag: Tag): void =>
      launch(
        (async () => {
          await saveTag(newTag);
          set({ tags: await findAllTags() });
        })(),
      ),
  };
}
