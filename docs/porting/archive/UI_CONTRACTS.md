# UI contracts for the Fresh UI

> **Archived (iteration 9):** wave-C ViewModel/event contracts from the 1:1 port. Screens now use one
> `useXxxScreen()` hook each (`src/features/<f>/hooks/`); kept only as history.

Wave C agents' "UI contract" sections, collected by the lead. Iteration 4 builds each screen fresh against these
(the ViewModel/state/events are the 1:1-ported logic; the Kotlin layout notes are only a functional reference).

## C2: onboarding + disclaimer

**Disclaimer** (Kotlin `DisclaimerScreenImpl`)
- VM: `DisclaimerViewModel` (`src/disclaimer/DisclaimerViewModel.tsx`) via `screenScopedViewModel`.
- State: `uiState(): DisclaimerViewState` = `{ checkboxes: ImmutableList<CheckboxViewState{text, checked}>, agreeButtonEnabled }`.
- Events: `onEvent(DisclaimerViewEvent)` = `OnCheckboxClick({ index })` | `OnAgreeClick` (saves acceptance, then `navigation.back()`).
- Static: `DisclaimerViewModel.LegalCheckboxes`.
- Kotlin shows: top bar "Important User Agreement", OpenSourceCard, intro text, checkboxes, "I accept and agree" button.

**Onboarding** (Kotlin `OnboardingScreen(screen)`)
- VM: `OnboardingViewModel` (`src/onboarding/viewmodel/OnboardingViewModel.tsx`). On screen start call `viewModel.start(screen, isSystemInDarkTheme())`.
- `state.value: OnboardingState` selects the step:
  - SPLASH/LOGIN: splash/login. Offline login → `LoginOfflineAccount`.
  - CHOOSE_PATH: `StartImport` / `StartFresh`. Close → `nav.onBackPressed()`.
  - CURRENCY: currency picker preselected with `uiState().currency` → `SetBaseCurrency({ baseCurrency })`.
  - ACCOUNTS: `uiState().accounts` / `accountSuggestions`. Events: `CreateAccount({ data })`, `EditAccount({ account, newBalance })`, `OnAddAccountsDone`, `OnAddAccountsSkip` (skip only when there are no accounts).
  - CATEGORIES: `categories` / `categorySuggestions`. Events: `CreateCategory({ data })`, `EditCategory({ updatedCategory })`, `OnAddCategoriesDone`, `OnAddCategoriesSkip`.
- Account/category editing used the legacy AccountModal/CategoryModal (`AccountModalData`/`CategoryModalData`). The fresh UI needs its own sheets that produce the same data.
- Suggestion filtering (hide suggestions whose name matches an existing item, case-insensitive via `toLowerCaseLocal`) lived in the UI. Reimplement it.
- Back handling is registered by the VM via `nav.onBackPressed`.
- Import flow (from C1) calls `importSkip()` / `importFinished(success)`.

## C9: small features
All VMs extend `ComposeViewModel` (`make`/`deps`); get them with `screenScopedViewModel(VM)` from `@ivy/navigation/NavigationRoot`.
`uiState()` is a hook (call it during render). Screens to export (Kotlin signatures): `AttributionsScreenImpl()`,
`ContributorsScreenImpl()`, `FeaturesScreenImpl()`, `PollScreen()`, `ReleasesScreenImpl()`, `SearchScreen(screen: SearchScreen)`.

| Screen | VM | State | Events |
|---|---|---|---|
| Attributions | `AttributionsViewModel` | `{ attributionItems: (Attribution{name,link} \| Divider{sectionName})[] }` | none |
| Contributors | `ContributorsViewModel` | `{ projectResponse: Loading \| Success{projectInfo{forks,stars,url}} \| Error, contributorsResponse: Loading \| Success{contributors{name,photoUrl,contributionsCount,githubProfileUrl}[]} \| Error{errorMessage} }` | `TryAgainButtonClicked` |
| Features | `FeaturesViewModel` | `{ featureItemViewStates: (FeatureToggleViewState{key,name,enabled,description} \| FeatureHeaderViewState{name})[] }` | `ToggleFeature({ key })` |
| Poll | `PollViewModel` | `Content{poll{title,description,options[]}, selectedIndex, voteEnabled, voteLoading}` \| `Voted` | `BackClick`, `SelectOption({ index })`, `VoteClick` |
| Releases | `ReleasesViewModel` | `Success{releasesInfo{releaseName,releaseUrl,releaseDate,releaseCommits[]}[]}` \| `Loading{loadingMessage}` \| `Error{errorMessage}` | `OnTryAgainClick` |
| Search | `SearchViewModel` | `{ searchQuery, transactions: TransactionHistoryItem[], baseCurrency, accounts, categories, shouldShowAccountSpecificColorInTransactions }` | `Search({ query })` |

Notes: Contributors/Releases open GitHub links (Linking). Search showed a search input and the transaction history list
(upcoming/overdue = null) and scrolled to top when results changed. Poll voting always fails in this build (no Firestore).

## C1: import data
**CSVScreen(screen: CSVScreen)**
- VM: `CSVViewModel` via `hiltViewModel`. `uiState(): CSVState` is a hook.
- State: `{ uiState: Idle | Processing{percent} | Result{importResult}, columns, csv, important, transfer, optional, continueEnabled }`.
- Events (`onEvent(CSVEvent)`):
  - File: `FilePicked{uri}` (pick via `ivyWalletCtx().openFile(uri => …)`).
  - Column mapping, all `{index, name}`: `MapAmount`, `MapType`, `MapDate`, `MapAccount`, `MapAccountCurrency`, `MapToAccount`, `MapToAccountCurrency`, `MapToAmount`, `MapCategory`, `MapTitle`, `MapDescription`.
  - Metadata: `AmountMultiplier{multiplier}`, `ToAmountMetaChange{multiplier}`, `TypeMetaChange{meta}`, `DataMetaChange{meta}`.
  - Flow: `Continue`, `ResetState`, `FinishImport{launchedFromOnboarding, onboardingViewModel}`. The last one needs `hiltViewModel(OnboardingViewModel)`.

**ImportCSVScreen(screen: ImportScreen)**
- VM: `ImportViewModel`.
- State (`State<T | null>`, read `.value`):
  - `importStep`: `IMPORT_FROM` (default) | `INSTRUCTIONS` | `LOADING` | `RESULT`.
  - `importType`
  - `importProgressPercent` (default 0)
  - `importResult`
- Methods:
  - `start(screen)` on screen start.
  - `setImportType(t)`, `uploadFile(context)`.
  - `skip(screen, onboardingVM)`, `finish(screen, onboardingVM)`.
- `ImportType`: `values()`, `logo()`, `listName()`, `appName()`, `appId()`, `color()`.
- The instructions step uses `rootScreen().openUrlInBrowser` / `openGooglePlayAppPage`. The per-app instruction texts and URLs live only in the Kotlin `feature/import-data/.../csvimport/flow/instructions/*`; reuse that content.

## C5: reports + pie chart
**PieChartStatisticScreen**
- VM: `PieChartStatisticViewModel` (`screenScopedViewModel`). Send `OnStart({ screen })` once on start.
- State `uiState(): PieChartStatisticState`: `transactionType`, `period`, `baseCurrency`, `totalAmount`,
  `categoryAmounts: CategoryAmount[]`, `selectedCategory`, `accountIdFilterList`, `showCloseButtonOnly`, `filterExcluded`,
  `transactions`, `choosePeriodModal: ChoosePeriodModalData | null`.
- Events: `OnSelectNextMonth`, `OnSelectPreviousMonth`, `OnSetPeriod({ timePeriod })`, `OnCategoryClicked({ category | null })`,
  `OnShowMonthModal({ timePeriod | null })`.
- Constants `PIE_CHART_RADIUS_DP` (128), `RADIUS_DP` (112) in `src/piechart/PieChart.tsx`. Kotlin ignored chart touches
  held >200 ms. The chart itself (Canvas arcs + tap → category) is fresh UI.

**ReportScreen**
- VM: `ReportViewModel`. `uiState(): ReportScreenState` is a hook: it runs `LaunchedEffect` and `asEnabledState`.
- Events:
  - `OnFilter({ filter })`, `OnExport({ context })`
  - `OnPayOrGet`, `SkipTransaction`, `SkipTransactions`
  - `OnUpcomingExpanded`, `OnOverdueExpanded`, `OnFilterOverlayVisible`
  - `OnTagSearch({ data })`, `OnTreatTransfersAsIncomeExpense`
  - deprecated `*Legacy` variants
- The filter panel edits a local `ReportFilter` (start from `ReportFilter.emptyFilter(baseCurrency)`), checks it with
  `validate(filter)`, and applies it with `OnFilter`. Filter sections: tags, type, period, accounts, categories, amount
  range, keywords.
- Shows an empty state while there is no filter.

## C3: balance + loans
**BalanceScreen**
- VM: `BalanceViewModel`.
- State `{ period, baseCurrencyCode, currentBalance, plannedPaymentsAmount, balanceAfterPlannedPayments }`.
- Events: `OnSetPeriod({ timePeriod })`, `OnPreviousMonth`, `OnNextMonth`.
- Kotlin shows: period selector + period modal, current balance, balance after planned payments, close → `nav.back()`.

**LoansScreen**
- VM: `LoanViewModel`.
- State: `{ baseCurrency, completedLoans, pendingLoans, accounts, selectedAccount, loanModalData, reorderModalVisible, totalOweAmount, totalOwedAmount, paidOffLoanVisibility, dateTime, selectedTab: LoanTab }`.
  - `completedLoans` and `pendingLoans` are `DisplayLoan[]`.
  - `totalOweAmount` and `totalOwedAmount` are preformatted strings, `''` when zero.
- Events:
  - `OnLoanCreate({ createLoanData })`, `OnReordered({ reorderedList })`, `OnCreateAccount({ accountData })`
  - `OnReOrderModalShow({ show })`, `OnTabChanged({ tab })`, `OnAddLoan`, `OnLoanModalDismiss`
  - `OnChangeDate`, `OnChangeTime`, `OnTogglePaidOffLoanVisibility`
- Method: `setTab(tab)`.
- Behaviour: tabs swipe with threshold `Constants.SWIPE_HORIZONTAL_THRESHOLD`. Tapping a loan → `LoanDetailsScreen({ loanId })`.

**LoanDetailsScreen({ loanId })**
- VM: `LoanDetailsViewModel`. **Assign `vm.screen = screen` before `uiState()`.**
- State: `{ baseCurrency, loan, displayLoanRecords, loanTotalAmount, amountPaid, loanAmountPaid, accounts, selectedLoanAccount, createLoanTransaction, loanModalData, loanRecordModalData, waitModalVisible, isDeleteModalVisible, dateTime }`.
- Events (tags are prefixed with the group name, e.g. `'LoanModalEvent.OnChangeDate'`):
  - Screen: `OnEditLoanClick`, `OnAmountClick`, `OnAddRecord`, `OnCreateAccount({ data })`.
  - LoanModalEvent: `OnDismissLoanModal`, `OnEditLoanModal({ loan, createLoanTransaction })`, `PerformCalculation`, `OnChangeDate`, `OnChangeTime`.
  - LoanRecordModalEvent: `OnClickLoanRecord`, `OnCreateLoanRecord`, `OnDeleteLoanRecord`, `OnEditLoanRecord`, `OnDismissLoanRecord`, `OnChangeDate`, `OnChangeTime`.
  - DeleteLoanModalEvent: `OnDeleteLoan`, `OnDismissDeleteLoan({ isDeleteModalVisible })`.
- Methods: `editLoan(loan, createLoanTransaction?)`, `onLoanTransactionChecked(b)`.
- Kotlin shows: loan header card, records list, initial record, empty state. Modals: loan edit, loan record edit, delete confirmation, progress/wait.

## C6: planned payments + transactions (account/category detail)
**EditPlannedScreen**
- VM: `EditPlannedViewModel`. Call `start(screen)` once (LaunchedEffect).
- State/events: `uiState(): EditPlannedScreenState`, `onEvent(EditPlannedScreenEvent)`. There are 20 variants, e.g. `OnSave({ closeScreen? })`, `OnDelete`, `OnRuleChanged`, plus the modal visibility/data events.
- Create flow: if `plannedPaymentRuleId == null`, on start send `OnRecurringRuleModalDataChanged` when `mandatoryFilled(screen)`, otherwise send `OnTransactionTypeModalVisible(true)`.
- Helpers: `shouldFocusCategory/Title/Recurring/Amount` (EditPlannedScreen.tsx) and `hasRecurringRule(...)` (RecurringRule.tsx).

**PlannedPaymentsScreen**
- VM: `PlannedPaymentsViewModel`. `uiState()` self-starts and is a hook.
- Events: `OnOneTimePaymentsExpanded`, `OnRecurringPaymentsExpanded`.
- Item tap: `onPlannedPaymentClick(nav, listState, rule)` → `EditPlannedScreen({ plannedPaymentRuleId, type })`.

**TransactionsScreen** (account or category detail)
- VM: `TransactionsViewModel`. Call `start(screen)` in a LaunchedEffect. `uiState()` is a hook.
- Events:
  - List: `SetUpcomingExpanded`, `SetOverdueExpanded`.
  - Period: `SetPeriod`, `NextMonth`, `PreviousMonth`.
  - Item actions: `Delete`, `EditCategory`, `EditAccount`, `PayOrGet`, `SkipTransaction`, `SkipTransactions`.
  - Modals/state: `UpdateAccountDeletionState`, `SetSkipAllModalVisible`, `OnDeleteModal1Visible`, `OnChoosePeriodModalData`.
- Kotlin also restored the status-bar color on back (`nav.onBackPressed.set(screen, …)`).

## C4: main + home + accounts
**MainScreen**
- VM: `MainViewModel` (plain `ViewModel`).
- State: `currency: State<string | null>` (use `?? ''`). The current tab is `ivyWalletCtx().mainTab`.
- Methods: `start(screen)` once, `selectTab(tab)`, `createAccount(data)`.
- Bottom bar consts: `TRN_BUTTON_CLICK_AREA_HEIGHT` (150), `FAB_BUTTON_SIZE` (56).

**Home tab**
- VM: `HomeViewModel`. `uiState(): HomeState`:
  - `theme`, `name`, `period`, `baseData`, `history`, `stats`
  - `balance: BigDecimal`, `buffer`
  - `upcoming`, `overdue`: `LegacyDueSection`
  - `customerJourneyCards`, `hideBalance`, `hideIncome`, `expanded`, `shouldShowAccountSpecificColorInTransactions`
- Events:
  - Sections: `SetUpcomingExpanded`, `SetOverdueExpanded`, `SetExpanded`.
  - Balance/visibility: `BalanceClick`, `HiddenBalanceClick`, `HiddenIncomeClick`.
  - Settings: `SwitchTheme`, `SetBuffer`, `SetCurrency` (no-op, Kotlin bug).
  - Period: `SetPeriod`, `SelectNextMonth`, `SelectPreviousMonth`.
  - Planned payments: `PayOrGetPlanned`, `SkipPlanned`, `SkipAllPlanned`.
  - Cards: `DismissCustomerJourneyCard`.
- UI also uses:
  - More menu: `ivyWalletCtx().moreMenuExpanded` / `setMoreMenuExpanded`, `SWIPE_UP_THRESHOLD_CLOSE_MORE_MENU` (300), and `Constants.SWIPE_HORIZONTAL_THRESHOLD` / `SWIPE_DOWN_THRESHOLD_OPEN_MORE_MENU`.
  - Saved scroll positions: `ivyWalletCtx().transactionsListState` / `accountsListState`.
  - Customer journey cards: a card's `onAction(nav, ivyWalletCtx(), rootScreen())`; `ctaIcon` is a drawable id.

**Accounts tab**
- VM: `AccountsViewModel`. `uiState(): AccountsState` (a hook):
  - `baseCurrency`, `accountsData: AccountData[]`
  - `totalBalanceWithExcluded(+Text)`, `totalBalanceWithoutExcluded(+Text)`
  - `reorderVisible`, `compactAccountsModeEnabled`, `hideTotalBalance`
- Events: `OnReorder({ reorderedList })`, `OnReorderModalVisible({ reorderVisible })`.

## C7: budgets + categories + edit transaction
All three: `screenScopedViewModel(VM)`; `uiState()` is a hook.

**BudgetScreen**
- VM: `BudgetViewModel`. `uiState()` starts loading itself (LaunchedEffect).
- State: `{ baseCurrency, budgets: DisplayBudget[], categories, accounts, categoryBudgetsTotal, appBudgetMax, totalRemainingBudgetText, timeRange: FromToTimeRange | null, reorderModalVisible, budgetModalData }`.
- Events: `OnReorder({ newOrder })`, `OnCreateBudget({ budgetData })`, `OnEditBudget({ budget })`, `OnDeleteBudget({ budget })`, `OnReorderModalVisible({ visible })`, `OnBudgetModalData({ budgetModalData })`.
- Helpers: `determineBudgetType(n)` (BudgetExt), `parseCategoryIds` / `Budget.serialize` (`@ivy/legacy/datamodel/Budget`), `toDisplay(range, timeFormatter)`.
- `BudgetModalData` is in `src/budgets/BudgetModal.tsx` (`id` defaults to a random UUID, `autoFocusKeyboard` to true).

**CategoriesScreen**
- VM: `CategoriesViewModel`.
- State: `{ baseCurrency, categories: CategoryData[], reorderModalVisible, categoryModalData, sortModalVisible, sortOrderItems, sortOrder, compactCategoriesModeEnabled, showCategorySearchBar }`. `categories` is already filtered by the search query.
- Events: `OnReorder({ newOrder, sortOrder? })`, `OnCreateCategory({ createCategoryData })`, `OnReorderModalVisible`, `OnSortOrderModalVisible`, `OnCategoryModalVisible({ categoryModalData })`, `OnSearchQueryUpdate({ queryString })`.
- Kotlin had three card variants: default, compact, and a "spent/added" summary.

**EditTransactionScreen**
- VM: `EditTransactionViewModel`. Call `start(screen)` once.
- State: `{ transactionType, initialTitle, titleSuggestions, currency, description, dateTime, dueDate, accounts, categories, account, toAccount, category, amount, hasChanges, displayLoanHelper, backgroundProcessingStarted, customExchangeRateState, tags, transactionAssociatedTags }`.
- Events:
  - Field edits: `OnAmountChanged`, `OnTitleChanged`, `OnDescriptionChanged`, `OnCategoryChanged`, `OnAccountChanged`, `OnToAccountChanged`, `OnDueDateChanged`, `OnSetTransactionType`.
  - Date/time pickers: `OnChangeDate`, `OnChangeTime`.
  - Actions: `OnPayPlannedPayment`, `Delete`, `Duplicate`, `Save({ closeScreen })`, `SetHasChanges`, `UpdateExchangeRate({ exRate })`.
  - Create/edit inline: `CreateCategory`, `EditCategory`, `CreateAccount`.
  - Tags: `TagEvent.SaveTag/OnTagSelect/OnTagDeSelect/OnTagDelete/OnTagSearch/OnTagEdit`.
- Focus-flow helpers `shouldFocusCategory/Title/Amount` are in `EditTransactionScreen.tsx`.

## C8: settings + Drive backup + exchange rates
**DriveBackupScreen**
- VM: `DriveBackupViewModel`.
- State: `{ connection: Disconnected | Connected{email} | NeedsReconnect{email}, autoBackupEnabled, maxBackups, lastBackup, lastError, backups: {id, createdAt, size}[], backupsLoading, busy, restoreCandidate }`.
- Events: `BackClick`, `ConnectClick`, `ConsentResult{granted, data}`, `DisconnectClick`, `BackupNowClick`, `AutoBackupToggle{enabled}`, `RefreshClick`, `RestoreClick{backup}`, `RestoreConfirm`, `RestoreDismiss`.
- **Consent glue (UI must do it):** collect `viewModel.consentRequests` (`Stream<PendingIntent>`) in `LaunchedEffect([viewModel])`. For each request:
  `pendingIntent.launch().then(r => onEvent(ConsentResult({ granted: r.resultCode === RESULT_OK, data: r.data })))`.
- Show a restore-confirm dialog while `restoreCandidate != null`.

**ExchangeRatesScreen**
- VM: `ExchangeRatesViewModel`.
- State: `{ baseCurrency, manual: RateUi[], automatic: RateUi[] }`, where `RateUi = { from, to, rate }`.
- Events: `Search{query}`, `RemoveOverride{rate}`, `UpdateRate{rate, newRate}`, `AddRate{rate}`.
- Back → `navigation().back()`.

**SettingsScreen**
- VM: `SettingsViewModel`.
- State: `{ currencyCode, name, currentTheme, lockApp, showNotifications, hideCurrentBalance, hideIncome, treatTransfersAsIncomeExpense, startDateOfMonth: string, progressState, languageOptionVisible }`.
- Events:
  - Profile: `SetCurrency{newCurrency}`, `SetName{newName}`, `SwitchTheme`, `SwitchLanguage`.
  - Data: `ExportToCsv{rootScreen}`, `BackupData{rootScreen}`, `DeleteCloudUserData`, `DeleteAllUserData`.
  - Toggles: `SetLockApp{lockApp}`, `SetShowNotifications`, `SetHideCurrentBalance`, `SetHideIncome`, `SetTransfersAsIncomeExpense{…}`.
  - `SetStartDateOfMonth{startDate}`.
- Direct `rootScreen()` calls: review, share, open URLs, build version name/code.
- Navigates to: `ReleasesScreen`, `DriveBackupScreen`, `ImportScreen{launchedFromOnboarding: false}`, `ExchangeRatesScreen`, `FeaturesScreen`, `ContributorsScreen`, `AttributionsScreen`.
