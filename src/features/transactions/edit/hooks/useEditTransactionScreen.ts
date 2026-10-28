/**
 * Create / edit transaction state (Kotlin `EditTransactionViewModel`): the transaction being edited, what the screen
 * shows, and the actions. Changes (tags included) stay in the form until Add / Save (user decision 2026-10-25:
 * explicit save, no Kotlin `saveIfEditMode()` auto-save); back with unsaved changes asks "Discard changes?", and
 * discarding leaves the stored transaction as it was. Add / Save validate, save and close (Save on a planned
 * payment stays, so it can be paid next).
 *
 * The VM's mutable fields that async actions read (the loaded transaction, the trimmed-later title, the paid-for date,
 * "accounts changed", the base currency) live in a ref; what the screen renders lives in state mirrored by a ref, so
 * an action always sees the latest values (like the VM's `mutableStateOf` reads).
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { Instant, LocalDateTime } from '@js-joda/core';
import { t } from '@fern/core/i18n';
import { prefs, PrefKey } from '@fern/core/storage/prefs';
import { showToast } from '@fern/core/toast';
import * as accounts from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { FeatureFlags } from '@fern/features/feature-flags/data/featureFlags';
import { useFeature } from '@fern/features/feature-flags/hooks/useFeature';
import * as settings from '@fern/features/settings/data/settings';
import { toLowerCaseLocal } from '@fern/core/text';
import { resetTo, useBackHandler } from '@fern/navigation/routing';
import { Routes, type EditTransactionScreen } from '@fern/navigation/Screens';
import { createAccount, type CreateAccountData } from '@fern/features/accounts/logic/accountCreator';
import { createCategory, editCategory, type CreateCategoryData } from '@fern/features/categories/logic/categoryCreator';
import { convertAmount } from '@fern/features/exchange-rates/logic/exchangeRates';
import { payOrGet } from '@fern/features/planned/logic/plannedPayments';
import {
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
  saveTag,
  searchTags,
  transactionToSave,
  TransactionType,
  validateTransaction,
  saveEditedTransaction,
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
} from '@fern/core/time/clock';
import { pickDateOfInstant, pickTime } from '@fern/core/time/pickers';
import { actionFailed, runAction } from '@fern/core/failures';

/** Kotlin `tagSearchDebounceTimeInMills` */
const TAG_SEARCH_DEBOUNCE_MS = 500;
/** Title suggestions wait for a pause in typing (each lookup reads the database). */
const TITLE_SUGGESTIONS_DEBOUNCE_MS = 250;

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
  /** the form differs from what is stored (a new transaction: from its defaults) */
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

/** What saving would store (blank texts = none): the same key as what is stored = nothing to lose. */
function savedKey(s: EditTransactionState, title: string | null): string {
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
    [...s.transactionAssociatedTags].sort(),
  ]);
}

/** A transfer between two currencies without an exchange rate yet (no stored rate): it can't be saved. */
function needsExchangeRate(s: EditTransactionState): boolean {
  return (
    s.transactionType === TransactionType.TRANSFER &&
    s.customExchangeRateState.showCard &&
    s.customExchangeRateState.exchangeRate == null
  );
}

/** Kotlin `closeScreen()`: back, or Main when there's nothing to go back to (opened from a launcher shortcut). */
function closeScreen(): void {
  if (!router.canGoBack()) {
    resetTo(Routes.main);
  } else {
    router.back();
  }
}

/** `work` with the processing indicator on while it runs, also when it fails. */
async function whileProcessing(show: (on: boolean) => void, work: () => Promise<void>): Promise<void> {
  show(true);
  try {
    await work();
  } finally {
    show(false);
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
    useScreenQuery({
      queryKey: ['editTransaction', 'accounts'],
      meta: { tables: [accounts.ACCOUNTS_TABLE] },
      queryFn: () => accounts.findAll(),
    }).data ?? [];
  const categories =
    useScreenQuery({
      queryKey: ['editTransaction', 'categories', sortCategoriesAscending],
      meta: { tables: [CATEGORIES_TABLE] },
      queryFn: () => loadSortedCategories(sortCategoriesAscending),
    }).data ?? [];

  const [state, setState] = useState(INITIAL);
  const stateRef = useRef(state);
  const fields = useRef<Fields>({
    loaded: null,
    title: null,
    paidHistory: null,
    accountsChanged: false,
    baseUserCurrency: null,
    tagSearch: 0,
  });
  const tagSearchTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const titleSuggestionsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** the latest title-suggestions lookup: an older, slower one doesn't overwrite its result */
  const titleSuggestionsRequest = useRef(0);
  useEffect(
    () => () => {
      if (titleSuggestionsTimer.current != null) clearTimeout(titleSuggestionsTimer.current);
    },
    [],
  );
  // What is stored (after loading / each save) or the new transaction's defaults; null until loaded.
  const saved = useRef<{ state: EditTransactionState; title: string | null } | null>(null);
  const differsFromSaved = (s: EditTransactionState): boolean =>
    saved.current != null && savedKey(s, fields.current.title) !== savedKey(saved.current.state, saved.current.title);
  /** Updates what the screen shows (and whether it differs from what is stored). */
  const set = (patch: Partial<EditTransactionState>): void => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = { ...next, hasChanges: differsFromSaved(next) };
    setState(stateRef.current);
  };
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

      f.loaded = null;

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
      const tags = await tagList;
      const transactionAssociatedTags = await associatedTagIds(loaded.id);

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
      // one update with everything: the screen renders the loaded form once, while it slides in
      update({
        tags,
        transactionAssociatedTags,
        hasChanges: false,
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
      if (active) saved.current = { state: stateRef.current, title: f.title };
    };
    launch(start());
    return () => {
      active = false;
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, [screen]);

  // ---------------------------------------------------------------- helpers

  const loadedTransaction = (): Transaction => {
    const loaded = fields.current.loaded;
    if (loaded == null) throw new Error('Loaded transaction is null');
    return loaded;
  };
  const updateLoaded = (patch: Partial<Transaction>): void => {
    fields.current.loaded = { ...loadedTransaction(), ...patch };
  };

  /** Writes the form (loan data, the transaction and its tags); what is stored is the form afterwards. */
  const persist = async (): Promise<void> => {
    const s = stateRef.current;
    const f = fields.current;
    const title = f.title;
    f.loaded = transactionToSave(
      loadedTransaction(),
      {
        account: s.account,
        toAccount: s.toAccount,
        convertedAmount: s.customExchangeRateState.convertedAmount,
        title,
        description: s.description,
        amount: s.amount,
        type: s.transactionType,
        dueDate: s.dueDate,
        paidFor: f.paidHistory,
        categoryId: s.category?.id ?? null,
      },
      nowInstant(),
    );

    // the transaction, its tags and its loan (record) in one database transaction
    const toSave = f.loaded;
    const write = () => saveEditedTransaction(toSave, s.transactionAssociatedTags, f.accountsChanged);
    if (toSave.loanId != null) await whileProcessing((on) => set({ backgroundProcessingStarted: on }), write);
    else await write();
    // the loan's records were recalculated for the new account (a failed save keeps it for the next try)
    f.accountsChanged = false;
    saved.current = { state: s, title };
    set({});
  };

  /** Kotlin `save` validation: transfer problems → toast; a zero amount is silently not saved. */
  const validate = (): boolean => {
    const s = stateRef.current;
    const validation = validateTransaction(s.transactionType, s.account, s.toAccount, s.amount);
    if (validation !== 'ok') {
      if (validation !== 'zeroAmount') showToast(t(validation));
      return false;
    }
    if (needsExchangeRate(s)) {
      showToast(t('exchange_rate_required'));
      return false;
    }
    return true;
  };

  /** Add / Save: validates, saves and (`close`) closes the screen, once; a failure says so and lets the user try again. */
  const save = (close: boolean = true): void => {
    if (!validate()) return;
    if (close && !startClosing()) return;
    void (async () => {
      try {
        await persist();
        if (close) closeScreen();
      } catch (e) {
        actionFailed('save transaction')(e);
        if (close) stopClosing();
      }
    })();
  };

  /** Runs an action that ends by closing the screen, once; a failure lets the user try again. */
  const closingAction = (work: () => Promise<void>): void => {
    if (!startClosing()) return;
    runAction(
      'transaction action',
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
  };

  /** Looks up title suggestions after a pause in typing; nothing while the setting is off (they aren't shown). */
  const updateTitleSuggestions = (forTitle?: string | null): void => {
    if (!showTitleSuggestions) return;
    const title = forTitle === undefined ? loadedTransaction().title : forTitle;
    if (titleSuggestionsTimer.current != null) clearTimeout(titleSuggestionsTimer.current);
    titleSuggestionsTimer.current = setTimeout(() => {
      titleSuggestionsTimer.current = null;
      const request = ++titleSuggestionsRequest.current;
      const s = stateRef.current;
      launch(
        (async () => {
          const titleSuggestions = await suggestTitles(title, s.category?.id ?? null, s.account?.id ?? null);
          if (request === titleSuggestionsRequest.current) set({ titleSuggestions });
        })(),
      );
    }, TITLE_SUGGESTIONS_DEBOUNCE_MS);
  };

  const updateDateTime = (newDateTime: LocalDateTime): void => {
    const newDateTimeUtc = toUTC(newDateTime);
    updateLoaded({ dateTime: newDateTimeUtc });
    set({ dateTime: newDateTimeUtc });
  };

  /** The form drops a picked tag. */
  const unpick = (tagId: string): void =>
    set({ transactionAssociatedTags: stateRef.current.transactionAssociatedTags.filter((it) => it !== tagId) });

  const onCategoryChanged = (newCategory: Category | null): void => {
    updateLoaded({ categoryId: newCategory?.id ?? null });
    set({ category: newCategory });
    updateTitleSuggestions();
  };

  const onDueDateChanged = (newDueDate: LocalDateTime | null): void => {
    const newDueDateUtc = newDueDate != null ? toUTC(newDueDate) : null;
    updateLoaded({ dueDate: newDueDateUtc });
    set({ dueDate: newDueDateUtc });
  };

  /** The form differs from what is stored (a new one: from its defaults); read at call time. */
  const hasUnsavedChanges = (): boolean => differsFromSaved(stateRef.current);

  /**
   * Back (hardware or the top bar's close): `true` = handled — the screen is closing, the discard question, or
   * nothing below this screen (opened from a shortcut / deep link: Main instead of leaving the app).
   */
  const onBack = (): boolean => {
    if (closingRef.current) return true;
    if (hasUnsavedChanges()) {
      setDiscardDialogVisible(true);
      return true;
    }
    if (router.canGoBack()) return false;
    closeScreen();
    return true;
  };
  useBackHandler(onBack);

  // ---------------------------------------------------------------- actions

  return {
    editMode,
    ...state,
    /** an action that closes the screen is running (its buttons are disabled) */
    closing,
    /** a transfer needs an exchange rate before it can be saved (Save disabled, the rate row says so) */
    exchangeRateMissing: needsExchangeRate(state),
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
        })(),
      ),

    onTitleChanged: (newTitle: string | null): void => {
      updateLoaded({ title: newTitle });
      fields.current.title = newTitle;
      set({});
      updateTitleSuggestions(newTitle);
    },

    onDescriptionChanged: (newDescription: string | null): void => {
      updateLoaded({ description: newDescription });
      set({ description: newDescription });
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
          updateTitleSuggestions();
        })(),
      ),

    onToAccountChanged: (newAccount: Account): void =>
      launch(
        (async () => {
          updateLoaded({ toAccountId: newAccount.id });
          set({ toAccount: newAccount });
          await updateCustomExchangeRateState({ toAccount: newAccount });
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
    },

    /** Pays / gets the planned payment now with the form's values (edits included), saves and closes. */
    onPayPlannedPayment: (): void =>
      closingAction(async () => {
        if (!validate()) {
          stopClosing();
          return;
        }
        const paid = await payOrGet(loadedTransaction());
        if (paid == null) {
          stopClosing();
          return;
        }
        fields.current.loaded = paid;
        fields.current.paidHistory = paid.paidForDateTime;
        set({ dueDate: paid.dueDate, dateTime: paid.dateTime });
        await persist();
        closeScreen();
      }),

    delete: (): void =>
      closingAction(async () => {
        const loaded = fields.current.loaded;
        if (loaded != null) await deleteTransaction(loaded.id);
        closeScreen();
      }),

    /** Saves pending edits first (an invalid form: nothing happens), then copies the transaction (dated now). */
    duplicate: (): void =>
      closingAction(async () => {
        if (hasUnsavedChanges()) {
          if (!validate()) {
            stopClosing();
            return;
          }
          await persist();
        }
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

    /** null = reset to the current rate */
    updateExchangeRate: (exRate: number | null): void =>
      launch(updateCustomExchangeRateState({ exchangeRate: exRate, resetRate: exRate == null })),

    // ---------------------------------------------------------------- tags

    createTag: (name: string): void =>
      launch(
        (async () => {
          if (await createTag(name, toLowerCaseLocal)) set({ tags: await findAllTags() });
        })(),
      ),

    /** Picks the tag in the form (linked when the transaction is saved). */
    selectTag: (selectedTag: Tag): void => {
      const picked = stateRef.current.transactionAssociatedTags;
      if (!picked.includes(selectedTag.id)) set({ transactionAssociatedTags: [...picked, selectedTag.id] });
    },

    deselectTag: (selectedTag: Tag): void => unpick(selectedTag.id),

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
          // deleting a tag removes its stored links too: what is stored no longer has it either
          await deleteTag(selectedTag.id);
          const stored = saved.current;
          if (stored != null) {
            const tagIds = stored.state.transactionAssociatedTags.filter((it) => it !== selectedTag.id);
            saved.current = { ...stored, state: { ...stored.state, transactionAssociatedTags: tagIds } };
          }
          unpick(selectedTag.id);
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
