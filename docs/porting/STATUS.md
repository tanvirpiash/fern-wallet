# Port status — single source of truth

> **After a context compaction / new session: read this file first, then continue from "Next steps".**
> Update this file after every event (agent finished, decision made, issue found).

Kotlin source: `/home/tanvir/ivy-wallet` (read-only reference) · Expo app: **`/home/tanvir/ivy-wallet/fern-wallet-expo`**
(moved inside the Kotlin project at the user's request; scripts default the Kotlin root to `..` and skip `fern-wallet-expo`).
Conventions: `docs/porting/PORTING.md` · File map: `docs/porting/PKGMAP.tsv` · Work units: `docs/porting/units/*.tsv`

## User decisions (fixed)
- **Former "known limits" (user, 2026-10-25):** CSV export writes each currency's own decimals (KWD 3, crypto
  many, JPY 0); a time that occurs twice (DST fall-back hour) is exported with its UTC offset (only those rows, so
  other apps can still read every other date); deleting an account that has loans first asks which account to move
  the loans (and their records) to.
- **Explicit Save in edit mode (user, 2026-10-25):** editing an existing transaction / planned payment no longer
  auto-saves each change (Kotlin did); edits stay in the form until Save, and "Discard changes?" restores the original.
- **Edge-case product choices (user, 2026-10-25):** amounts with no exchange rate are left out of totals + a
  warning with a link to Exchange rates (never counted 1:1); each currency shows/enters its own decimals (JPY 0,
  KWD 3; crypto keeps its decimals); the calculator keypad rounds half up (0.25 ÷ 2 = 0.13; conversions stay
  HALF_EVEN); deleting an account turns its transfers with other accounts into an expense/income on the other
  account (balances unchanged); back on an edited, unsaved transaction / planned payment asks "Discard changes?".
- **Kotlin is not the correctness reference (user, 2026-10-25):** "the Kotlin app has edge-case bugs too — if it's
  an issue it needs fixing". Kotlin stays the functional reference (what a feature does) and data stays compatible
  (schema, backup, CSV); earlier "Kotlin quirk kept on purpose" notes no longer apply to user-visible bugs.
- **One time zone for every date (user, 2026-10-25; departs from Kotlin's UTC quirks):** Settings → App settings →
  "Time zone" (`PrefKey.timeZone` = `time_zone`, an IANA id; absent = follow the device). Every instant ↔ day / time /
  month conversion uses `zone()` of `@ivy/core/time/clock` (today, now, periods and month stepping, date dividers,
  upcoming / overdue, planned-payment stepping, reports, CSV import / export, Drive backup dates, the 8 PM reminder,
  date texts). Stored data and the backup / CSV formats are unchanged; `loans.dateTime` (the only legacy
  `LocalDateTime` column) is a wall clock, never shifted. Fixes "date select sometimes shows an earlier day" (UTC+6).
- **Item icons = Lucide for all + more (user, 2026-10-25):** every category/account/loan icon is drawn as a Lucide
  glyph (one size per tile; the Kotlin vector artwork had different margins). Stored values unchanged (Kotlin names
  map to glyphs); ~240 extra icons stored as `lucide:<glyph>` (Kotlin Ivy shows its fallback for them — accepted).
- **No emulator walk in CI (user, 2026-10-26; replaces "walk = release gate" of 2026-10-25):** neither master pushes
  nor `v*` tags run it; a tag publishes the GitHub Release right after the APK build. The walk stays available only
  as a manual "Run workflow" with the `e2e` input ticked (default off).
- **UI consistency decisions (user, 2026-10-25):** form field labels in normal case everywhere (uppercase only for
  section headers); delete in description/edit sheets = trash icon in the sheet header; Reports Fab extended with
  "Filter" label like every other screen.
- **App lock confirmation (user, 2026-10-25):** turning "Lock app" on requires the fingerprint / device credential
  (deviation from Kotlin, which just saved the setting); turning it off doesn't ask.
> Since iteration 9 the code is Expo-native (no 1:1 port, no Effect/MobX/PKGMAP); decisions below that mention the
> 1:1 port, Effect, ViewModels, Room or PKGMAP are historical — the Expo-native decision supersedes them.
- **Expo-native architecture (user, 2026-10-20) — SUPERSEDES the "1:1 port of the logic" decision below:** the
  whole codebase moves to Expo's / React Native's own architecture instead of emulating Kotlin/Android (Activity,
  Application, Intents, Compose runtime, ViewModel store, Room, DataStore, WorkManager, Ktor, java.*, kotlin.*, Hilt,
  R resources). Behaviour stays the same (Kotlin code remains the functional reference); the SQLite schema and the Ivy
  backup/CSV formats stay compatible (data compat is not an emulation). PKGMAP 1:1 mapping is retired as code moves.
  Plan + progress: "Iteration 9 — Expo-native re-architecture" below.
- **Fresh UI (2026-10-19, user decision):** never migrate the legacy design. The UI is **not** ported 1:1: every screen,
  component and modal is designed fresh with a new design system ("Fresh UI"), built against the 1:1-ported
  ViewModel/state/event contracts. Kotlin UI files are kept only as a functional reference (what a screen shows/does).
  Wave C ports logic only; UI-only TS files are header-only placeholders (`// UI: not ported 1:1 …`). The legacy UI
  already ported in iteration 1 (src/design, src/ui, legacy theme/components/modals from B3–B6) is **frozen** — don't
  extend it, new screens must not use it; delete what's unused in the polish iteration.
- 1:1 ("line to line") port **of the logic** (ViewModels, state, events, data, domain, DI, backup, widgets logic); Expo project lives in `ivy-wallet/fern-wallet-expo`; Kotlin code kept as reference.
- Same SQLite schema + backup format; package `com.fernwallet.app`; DB opened in Room's `databases/` dir.
- Android only. Google Drive backup + biometric lock included; no Crashlytics.
- **Widgets removed (user, 2026-10-20):** no home-screen widgets. `src/widget/**`, `src/widgets/**`,
  `react-native-android-widget` (dep + app.json plugin), the widget task handler, `refreshWidget` / `pinWidget` /
  `updateBroadcast` calls and the "pin widget" journey card are gone (`NOTE(port)` at each spot); `gen-pkgmap.mjs`
  `DROPPED_MODULES` and `gen-resources.mjs` skip `widget/*`. Expo Go still can't run the app (Google Sign-In, tile,
  config plugins) → dev-client APK for on-device debugging.
- Latest everything: Expo SDK 58, RN 0.88, React 19.3, Hermes V1. **TypeScript 7** (user, 2026-10-19; native `tsc`,
  7.0.2 = npm latest). Expo-compatible because Metro/Babel strips types and Expo CLI only checks `typescript/package.json`
  (only `2g`'s optional typegen CLI loads the old TS JS API, and Expo never runs it). Exclude `typescript` from
  `expo install --check` (`expo.install.exclude`).
- **oxlint + oxfmt** (user, 2026-10-19) for lint/format (no ESLint/Prettier). Type-aware lint via `oxlint-tsgolint` (TS 7).
  Enable react-hooks rules (they catch the Compose `remember`-in-`if` porting bug).
- **Effect v4 used fully** (DI, async, errors, Stream, Schema). expo-sqlite (PGlite declined: not RN-supported, breaks schema compat).
- Debug builds: applicationId suffix `.expo` by default (side-by-side, separate data); `FERN_DEBUG_SUFFIX=.debug` replaces the Kotlin debug build.
- Work is iterative: one lead context window per iteration, checkpoint in this file at the end of each.
- **Poll dropped (user, 2026-10-19):** no Firestore backend; its only entry point (Home vote card) expired 2025-07-28.
  `src/poll/**`, `PollScreen` (route + Fern screen), the vote card and `pollRepository` deps are removed (`NOTE(port)` at
  each spot); `scripts/gen-pkgmap.mjs` skips `feature/poll/*` (`DROPPED_MODULES`), so wave E skips `PollScreenshotTest`.
- **No Ivy links (user, 2026-10-19):** removed from the Fern UI: GitHub repo/issues, Telegram/help/support, T&C and
  privacy (Settings rows, splash "#opensource" + T&C sentence, Disclaimer open-source card, Home more-menu link,
  Attributions' "Github Actions" entry). **Contributors + Releases screens dropped** (they showed Ivy's GitHub data):
  modules, routes, Fern screens, VM deps; pkgmap `DROPPED_MODULES`. **Share + Rate us removed** from Settings and the more
  menu (Share sent Ivy's Play link; Fern isn't on Play). `RootScreen.shareIvyWallet/reviewIvyWallet` and the URL
  `Constants` stay in the ported logic, unused by the UI. Settings version label is plain text now.
- **Logo (user, 2026-10-19):** keep as is — leaf-icon `BrandMark` in onboarding, `assets/*` unchanged.
- **English only (user, 2026-10-19):** the app's only language is English. Texts live in `src/core/i18n/en.ts`
  (source-owned since iteration 9; `t('key', …args)`; 18 translations dropped); `src/wallet/EnglishOnly.ts` (first import in `index.ts`) sets the
  default locale to `en-<device region>` → English texts/month names, while the region still picks the default
  currency; **every currency stays selectable** (user). Settings Language row removed (VM `SwitchLanguage` kept).
- **Fern branding in texts (user, 2026-10-19):** shown English strings that named "Ivy Wallet" say "Fern Wallet"
  (`FERN_REBRAND` in gen-resources: `download_email_file_description`, `review_ivy_wallet_description`,
  `warning_import_csv_file`, `widget_description`) + reminder notification title. Code names (`@ivy/*`, `Ivy*`) stay;
  `from_ivy_or_another_app` / `ImportType` "Ivy Wallet" name the import source and stay.
- **Expo Router, fully (user, 2026-10-19):** Kotlin's own `Navigation` back stack, `NavigationRoot`, `Screen` and
  `IvyNavGraph` are **not ported** (PKGMAP status `expo-router`). One route file per screen in `src/app/` (22, each in
  `<RestartOnFocus>` = Kotlin re-runs "on start" when a screen is shown again); `Routes` + screen argument types in
  `src/navigation/Screens.ts` (URL param codecs; transaction lists via an in-memory payload); helpers `resetTo`,
  `useBackHandler` in `src/navigation/routing.tsx`; VMs/screens use the imperative `router`. Custom back handlers →
  `MainViewModel`/`OnboardingViewModel`/`ImportViewModel.onBackPressed()` + `useBackHandler`. `RootViewModel` replaces
  the blank `index` route with the first screen; deep links still go to it (`+native-intent`). App lock = overlay
  (back exits). ViewModel store stays class-keyed, now never cleared. Mapping table: PORTING.md "Navigation → Expo
  Router". Entry: `index.ts` → `expo-router/entry`; `src/App.tsx` removed.
- **bun only (user, 2026-10-19):** bun 1.4.2 is the package manager, script runner and CI tool (`bun.lock`,
  `package-lock.json` deleted; `bun install --frozen-lockfile`, `bun run …`, `bunx expo …`, `bun scripts/*.mjs`).
  Node stays as a runtime only (Gradle's RN/Expo plugins call `node`; tool shebangs). Never use npm/npx.
- Commits: the Expo project has its own git repo (`fern-wallet-expo/.git`, branch master, remote `origin` =
  `git@github.com:tanvirahmed-apex/fern-expo.git`, private); commit at every iteration checkpoint.

## Iterations
| # | Scope | Exit checkpoint | State |
|---|---|---|---|
| 1 | Foundation runtime + waves A (foundations) and B (legacy) | all A/B reports logged, gaps fixed, tsc count recorded | ✅ **done** — tsc: 1 error (expected, D1), vitest 13/13 |
| 2 | Wave C (9 feature units) — **logic only** (scope changed mid-run to Fresh UI) + TS 7/oxlint/oxfmt | all C reports logged (incl. "UI contract"), gaps fixed, tsc count recorded | ✅ **done** — tsc (TS 7): 4 errors (expected, D1), vitest 13/13, oxlint 0 errors |
| 3 | Fresh design system (`docs/porting/DESIGN.md` + `src/fern/ui/**`) + D1 app shell (logic, nav graph, widgets) + tsc to zero | design system with showcase screen, app boots, `npx tsc --noEmit` clean, `expo export` builds | ✅ **done** — tsc 0 errors, lint 0 errors, vitest 17/17, `expo export --platform android` bundles (2278 modules); not yet run on a device |
| 4 | Fresh screens: all feature screens/modals on the new design system, wired to the ported ViewModels (parallel agents per area) | every Screen in the nav graph renders and works | ✅ **done** (2026-10-19) — all 25 nav-graph branches render Fern screens (22 after dropping Poll, Contributors, Releases) (`src/fern/screens/**`, 63 files ≈ 12.5k lines) + `@ivy/fern/components`; tsc 0, lint 0 errors, vitest 17/17, `expo export` OK; **not yet run on a device** |
| 5 | Wave E: Kotlin unit tests (67 files + 7 model-testing fixtures) → vitest; fix port bugs they expose | vitest green | ✅ **done** (2026-10-19) — 49 PKGMAP test files (Paparazzi dropped) + 3 new regression tests; vitest 46 files / 489 tests green (3 consecutive runs); **0 port bugs found**; runtime: localized date parsing; tsc 0, lint 0 errors, oxfmt clean, `expo export` OK |
| 6 | Verification & polish: delete frozen legacy UI, prebuild, CI APK, README | APK artifact from CI | ✅ **done except the CI run** (2026-10-19) — legacy UI deleted (178 files), Fern UI consolidated, test infra split, prebuild clean, expo-doctor 20/20, CI + README written; typecheck 0 (app + project), lint 0 errors, vitest 47 files / 497 tests, `expo export` OK. **CI/APK not run: no GitHub remote** |
| 7 | Device verification: push to GitHub (CI APK), install, walk the device backlog, fix runtime bugs | APK installs, backlog walked | 🔶 **in progress** — CI ✅; v1.0.0 crashed at start (R8, fixed in `d077d3d`) → v1.0.1/v1.0.2 (2026-10-19); after the Expo-native rewrite (iteration 9) **v1.1.0** tagged 2026-10-25 (CI run 28 21/21); Drive OAuth client for release builds added; English only; Expo Router; CI emulator walk = device substitute; **real-device walk still needs the user** |

### How to start the next iteration (for the user)
Start a **new Claude Code session** (or `/clear` in this one) and send:

> Continue the Fern Wallet Expo app. Read /home/tanvir/ivy-wallet/fern-wallet-expo/docs/porting/STATUS.md and continue from "Next steps — after iteration 9".

Rule for the lead: when the context is getting full, stop starting new work, finish the checkpoint (update this file),
and let compaction happen; resume from "Next steps".

## Units
| Unit | Files/lines | Status | Notes (cross-unit API facts) |
|---|---|---|---|
| A1-base-domain | 53 / 2067 | ✅ | TimeConverter receiver-first (`tc.toLocalDateTime(i)`); `Json` in @ivy/base/di/KotlinxSerializationModule (`json.decodeFromString(Ser, text)`); legacy `Transaction` has `_tag:'Transaction'`; `BoolFeature` ctor takes object, `asEnabledState()` hook; `AppStarter.getRootIntent()` returns deep-link string; `Toaster.show(idOrMsg)`; companion consts via namespace merging; CSV export/escape hand-ported |
| A2-data-core | 98 / 4633 | ✅ | `IvyDataStore` (type+injectable) in @ivy/data/datastore/Datastore; mappers receiver-first methods (`mapper.toDomain(e)`), Account/Transaction mappers return `Effect<Result>`; `DataObserver.writeEvents: Stream`, `post(e): Effect`; DataWriteEvent guards `isAccountChange` etc.; FileSystem → `Result<…, FileSystem.Failure>`; backup JSON byte-compatible |
| A3-ui-core-nav-olddesign | 56 / 4013 | ✅ | Navigation: `currentScreen` getter (observable), `nav.onBackPressed.set(screen, fn)` callable map, `modalBackHandling` array; screens have `isLegacy` field; TimeFormatter receiver-first; `DateTimePicker.Content()` method; `FormatMoneyUseCase.format()` → Effect; augmentations in PORTING.md |
| B1-legacy-domain-deprecated | 33 / 4180 | ✅ | overloads → single methods w/ runtime dispatch; CSVImporter private opencsv-like parser; TransactionReminder = expo-background-task (**TransactionReminderLogic.ts must be imported at startup** — task defs at bottom) |
| B2-legacy-domain-actions | 57 / 2641 | ✅ | `XAct.Input/Output` via namespace merge; `NotificationCompat` mini-builder in src/wallet/android/notification/IvyNotification.ts; `SaveTrnLocallyAct` never saves (Kotlin bug kept) |
| B3-legacy-theme-components | 38 / 6136 | ✅ | `.gradientCutBackgroundTop/Bottom` augmentations (import '@ivy/wallet/ui/theme/IvyColors'); `Gradient` helpers; ReorderModal w/ drag gestures; WrapContentRow ≈ FlowRow |
| B4-legacy-theme-modals | 16 / 4843 | ✅ | IvyModal = overlay holder (matchParentSize, zIndex 1000), slide via offset+onSizeChanged; back handling via nav.modalBackHandling (**app shell's hardware back must call `navigation.onBackPressed()`**); `scrollState` omitted = default, null = no scroll |
| B5-legacy-edit-modals | 11 / 3158 | ✅ | private `Keval.eval` for the calculator; EditBottomSheet pins itself via measured offsets; `OnScreenStart` helper components in modals |
| B6-legacy-ui-components | 20 / 3658 | ✅ | `transactions(scope, {…props})` single props object; `category()`/`account()` plain fns; TransactionHistoryItem by `_tag`/shape |
| B7-legacy-core-utils | 69 / 3661 | ✅ | FRP: `then(…2–10 steps)` typed left fold, `thenMap/thenFilter/thenSum/thenFlatMap`, `thenIfSuccess` (frp/monad/ResComposition), `Res.Ok/Err`; `onScreenStart(start, cleanUp?)`; augmentations `.consumeClicks/.clickableNoIndication/.drawColoredShadow(color, alpha?, …)` (ComposeExt), `.verticalSwipeListener/.horizontalSwipeListener(sensitivity, state, cb1?, cb2?)` (GesturesExt); `lerpInt`/`convertDpToPixelInt` for Int variants; `ivyWalletCtx()`, `rootScreen()` (needs D1 provider) in IvyComposeApp.tsx |
| C1-import-data | 25 / 3669 | ✅ logic (8 ported, 17 UI header-only), 0 tsc errors | `CSVImporterV2` injectable; `CSVViewModel` private state renamed `uiStateValue`; `ImportViewModel` LiveData → `State<T \| null>`; CSVImporterV2 reports failed rows (legacy CSVImporter doesn't, bug kept there) |
| C2-onboarding-disclaimer | 23 / 3358 | ✅ logic (7 ported, 16 UI header-only), 0 tsc errors | `OnboardingViewModel` (14 deps, `start(screen, isSystemDarkMode)`, public `importSkip()`/`importFinished(success)`); `OnboardingRouter` holds the flow; `DisclaimerViewModel.LegalCheckboxes` static; suggestion filtering (case-insensitive name match) lived in UI → fresh UI must reimplement |
| C3-loans-balance | 20 / 3250 | ✅ logic (16 ported, 4 UI stubs; `FAB_BUTTON_SIZE`/`ZINDEX` consts kept), 0 tsc errors | DisplayLoan attaches Reorderable methods; LoanDetails event tags prefixed (`'LoanModalEvent.OnChangeDate'`…) + guards `isLoanModalEvent`/`isLoanRecordModalEvent`/`isDeleteLoanModalEvent`; `LoanDetailsViewModel.screen` setter must be assigned before `uiState()` |
| C4-home-main-accounts | 18 / 4288 | ✅ logic (10 ported, 2 mixed, 6 UI header-only), 1 expected tsc error (D1 `AddTransactionWidgetCompact`) | `MainViewModel` extends plain `ViewModel` (`currency: State<string\|null>`, `start/selectTab/createAccount`); `HomeViewModel` `SetCurrency` is a no-op (Kotlin bug kept); `CustomerJourneyCardsProvider.ACTIVE_CARDS` lazy static, card `onAction(nav, ivyWalletCtx, rootScreen)`; consts `TRN_BUTTON_CLICK_AREA_HEIGHT`, `FAB_BUTTON_SIZE`, `SWIPE_UP_THRESHOLD_CLOSE_MORE_MENU` |
| C5-reports-piechart | 15 / 4182 | ✅ logic (10 ported, 4 UI header-only, PieChart.tsx keeps radius consts), 0 tsc errors | `ReportFilter.emptyFilter(cur)` + free `validate(filter)`; `PieChartAct.Input/Output`; `ReportScreenEvent.OnExport({context})` needs context to be a RootScreen + `ivyContext.createNewFile` (D1) |
| C6-planned-transactions | 16 / 4245 | ✅ logic (9 ported, 3 mixed, 4 UI header-only), 0 tsc errors | `EditPlannedViewModel` field `_loadedRule`; exported helpers `hasRecurringRule`, `shouldFocus*` (EditPlannedScreen.tsx), `onPlannedPaymentClick(nav, listState, rule)`; `TransactionsViewModel.uiState()`/`PlannedPaymentsViewModel.uiState()` are hooks |
| C7-edit-categories-budgets | 17 / 4268 | ✅ logic (10 ported, 3 mixed, 4 UI header-only), 1 expected tsc error (D1 `WalletBalanceWidget`) | CategoryData/DisplayBudget attach Reorderable methods; `EditTransactionViewModel` (`_loadedTransaction`, merged overloads `getDisplayLoanHelper(trans?)`, `associateTagToTransaction(tag, id?)`); `EditTransactionViewEvent.TagEvent` namespace + `isTagEvent`; `BudgetModalData` (in BudgetModal.tsx); `calculateTotalRemainingBudget` exported; category search matches `String(name)` (Kotlin toString quirk kept) |
| C8-settings-drive-rates | 22 / 3826 | ✅ logic (16 ported, 6 UI header-only), 1 expected tsc error (D1 `WalletBalanceWidget`); untested on device | Drive: google-signin v16 (`signInSilently`/`getTokens`, scope drive.appdata, no webClientId), `PendingIntent = { launch(): Promise<ActivityResult> }`, `authorizationFromIntent` → Effect, own fetch `HttpClient` (`DriveHttpClient` key) in DriveBackupModule; auto-backup = expo-background-task 24h (**import `@ivy/drivebackup/work/DriveAutoBackupWorker` at startup**); `noBackupFilesDir` computed locally |
| C9-small-features | 39 / 2584 | ✅ logic (29 ported, 10 UI header-only), 0 tsc errors | `PollId` is a class-enum in `src/poll/data/model/PollModel.ts`; `PollRepositoryImpl.vote` always fails (no Firestore; kept as the Kotlin failure branch); local list serializers `IvyWalletRepositoryDataSource.ContributorDtoList`, `ReleasesDataSource.ReleaseDtoList`; *ScreenImpl not exported yet (fresh UI) |
| D1-app-widgets | 17 / 1790 | ✅ (iteration 3) | `RootActivity.tsx` = app root (`RootActivityHost` in App.tsx): SafeAreaProvider > locals (`LocalRootScreen`, `LocalIvyContext`, `LocalTime*`) > `FernRoot` > AppLockedGate/NavigationRoot(IvyNavGraph); dev deep link `fernwallet://showcase` → DesignShowcase. `RootViewModel.appLocked` = `mutableStateOf`, VM held by the RootActivity object (not the screen store). `IvyAndroidApp.appLayer()` merges all VM deps; **`ensureAppRuntime()`** (idempotent) is awaited by the root, widget task handler and both background tasks (dynamic import to avoid an init cycle). IvyNavGraph renders `FreshPlaceholder` per screen. Widgets: react-native-android-widget, Fern visuals, clicks = `OPEN_URI` deep links. Biometrics: expo-local-authentication. AppLockedScreen = fresh Fern design. PaymentTileService = shape only (tile comes from `plugins/withFernAndroid.js`). |

## Device verification backlog (needs a dev build: `npx expo run:android`; no device was available in iteration 3)
- Showcase (`adb shell am start -a android.intent.action.VIEW -d fernwallet://showcase`): fonts, light/dark/AMOLED, ripple +
  press scale, Segmented thumb, Switch, Sheet drag-to-dismiss, **Sheet + keyboard** (it offsets by the keyboard height;
  if the Modal window also resizes for the IME the offset doubles → drop `useKeyboardHeight`), Dialog, Donut taps.
- App lock (biometric prompt, FLAG_SECURE on blur, 60 s inactivity), back button exits at root, deep links while running.
- **Every Fern screen (iteration 4)**: each agent's "check on a device" list is summarized in the iteration-4 log above.
  Cross-cutting: stacked sheets (picker over edit sheet, AmountSheet over sheet) + back closes only the top one;
  sheet→sheet hand-offs (EditTransaction/EditPlanned create flow: amount → category → title focus, 380 ms delays);
  native date/time pickers from inside sheets; gestures (Main tab swipe vs list scroll, Home header swipe-down);
  light/dark/AMOLED contrast; narrow (360 dp) layouts; `Intl.DisplayNames` on Hermes (Settings language row).
- Reminder + Drive auto-backup headless starts,
  `expo-sharing` with SAF `content://` URIs from `createNewFile`.

## Lessons for every new agent prompt (wave C+)
1. Modals / anything built on IvyModal or EditBottomSheet → declare with **`overlayComposable`** (PORTING.md §7).
2. `yield* Effect.fromResult(r)` inside `Effect.gen` (plain `yield* r` only in `Result.gen`).
3. Nested FRP combinators lose inference → hoist inner compositions into local consts.
4. Formatting: `formatter.format(temporal)`, not `temporal.format(formatter)` (typings).
5. Kotlin Int `lerp` → `lerpInt`; Float → `lerp`.
6. Data classes implementing legacy `Reorderable` attach `getItemOrderNum()`/`withNewOrderNum()` as methods.
7. Kotlin `.background(background: Background)` (old design) → `.backgroundOf(bg)`.
8. Rules of hooks: wrap `onScreenStart`/`remember` used inside modal content into small private components.
9. Positional-arg extension functions with skipped optional middle args → pass `undefined`.

## Open issues / deferred runtime work
- ~~Fern UI consolidation~~ DONE in iteration 6 (leftovers in the iteration-6 log).
- VM gaps found by screen agents (fresh UI works around them): no loading flags (Categories/Budgets/PieChart/Transactions
  guess); `EditPlannedScreenState` lacks `baseCurrency`; PieChart state lacks accounts/categories (loaded locally);
  `LoanDetailsViewModel` `waitModalVisible` never cleared (Kotlin bug).
- ~~Legacy modal data types inside legacy UI files~~ DONE in iteration 6 (files slimmed to the data types).
- **Drive OAuth DONE (iteration 7, user decision: `.expo` only):** Cloud project **Fern Wallet** (`fern-wallet-512111`,
  account tanvir.apexdmit@gmail.com): Drive API enabled; Google Auth Platform External/Testing, scope `drive.appdata`
  (non-sensitive), **In production** (no verification needed; branding unverified = optional), home page + privacy
  policy on GitHub Pages (public repo `tanvirahmed-apex/fern-wallet-site`, local `../fern-wallet-site`, authorised domain
  `tanvirahmed-apex.github.io`); test user tanvir.apexdmit@gmail.com; ONE Android client `com.fernwallet.app.expo` + debug SHA-1
  `96:27:…:96:99`. **2026-10-25: Android client `com.fernwallet.app` + release SHA-1
  `87:D0:BF:D7:7F:C5:EE:BC:49:FB:D3:97:BD:A2:93:20:E2:CB:15:C5`** ("Fern Wallet release (com.fernwallet.app)", client id
  `991081994812-v525k0lqnb08t5fjsul2n4jmgh2o049r…`; Google: up to a few hours to take effect) → release-signed APKs
  (v1.1.0+) can sign in to Drive; debug-key pre-release builds still can't (no client for debug.jks SHA-1). Original setup notes:
- ~~OAuth for Drive (C8, user action needed before Drive works):~~ Google Cloud project → enable Drive API, consent
  screen with scope `drive.appdata`; Android OAuth clients for `com.fernwallet.app` (release + Play signing SHA-1) and
  debug `com.fernwallet.app.expo` (+ `.debug` if used) with the debug keystore SHA-1. No webClientId. app.json plugin
  entry works as is; needs a dev build. `DEVELOPER_ERROR` = unregistered package/SHA-1.
- **Headless background tasks (C8/B1):** FIXED in D1 — tasks and the widget handler await `ensureAppRuntime()`.
  ~~Drive auto-backup loses WorkManager constraints/backoff~~ FIXED (iteration 7b): `src/androidx/work.ts` WorkManager
  runtime (both Drive and the transaction reminder; reminder's 8 PM initial delay restored). Left: battery-not-low
  can't be checked (no `expo-battery`); **device check:** shared-interval rescheduling (see iteration-7b log).
- Runtime gaps (C8): ~~`Context.noBackupFilesDir` missing~~ ADDED (7b); ~~two HttpClients~~ FIXED (polish): one Ktor-like runtime client
  `src/io/ktor/client.ts` (`parameter()`, plugins); DI keys unchanged (`KtorClientModule.HttpClient`, `DriveHttpClient`).
- Runtime gaps (C1): ~~opencsv-like parser exists twice~~ FIXED (polish): shared `src/com/opencsv.ts` (opencsv 5.9,
  like Kotlin everywhere); **port bug fixed:** the old private copy in `CSVImporter` differed from 5.9 in 3 corner cases
  (escape outside a field, embedded quote at index 2, unterminated quote at EOF now throws `CsvMalformedLineException`
  like Kotlin); ~~`MMM` date parsing~~ FIXED in iteration 5 (Intl-based parsing in `src/java/time.ts`);
  `ButtonDefaults.outlinedButtonColors()` = `{}`.
- Runtime gaps (C9): ~~`ListSerializer(T)`~~ / ~~Ktor `parameter(...)`~~ ADDED (polish); no Firebase/Firestore (poll dropped,
  see decisions).
- ~~`rootScreen()` provider~~ FIXED in D1 (`LocalRootScreen` in IvyComposeApp.tsx, provided by RootActivity).
- ~~Box multi-root alignment / no `Modifier.layout {}` (B3–B5 legacy UI)~~ obsolete: that UI was deleted in iteration 6.
- `DecimalFormat(-0.0)` → now prints `-0.00` like Java (FIXED). `KeyboardActions.onAny` (ADDED). `OutlinedIconButton.shape` + `IconButtonDefaults.outlinedIconButtonBorder` + `BorderStroke.copy` (ADDED).
- ~~`@ivy/java/time` lacks ISO_*/RFC_1123 and AM/PM parsing~~ FIXED in iteration 5 (E2).
- ~~`KSerializerImpl.encodeToString` prints JS numbers~~ / ~~`Field.map(valueSpec)`~~ / ~~Charset in data files~~ FIXED (7b):
  kotlinx-style Double printing in the runtime (backup's private encoder removed), `Field.map`, `@ivy/java/nio/charset`.
- ~~`ComposeViewModelTest.runTest` TODO~~ / ~~model-testing fixtures~~ DONE in iteration 5 (react-test-renderer, fast-check).
- ~~Test infra (shared stubs, test tsconfig)~~ DONE in iteration 6. ~~`RoomDatabase.open` schema validation~~ ADDED (7b):
  Room's `onValidateSchema` after migrations (`src/android/room/TableInfo.ts`), `IllegalStateException` + rollback.
- ~~Ivy naming~~ DECIDED (2026-10-19): Fern branding in shown texts, code names unchanged (see decisions).

## Iteration 4 log (screen agents → lead merges nav graph)
Screens live in `src/fern/screens/<area>/` (main, edit, transactions, reports, loans, onboarding, settings, misc).
- ✅ (h) misc: Search, Features, Attributions (Poll, Contributors, Releases built, then dropped by user) — wired. No VM bugs. Search Pay/Get →
  opens the planned trn (Kotlin passed a no-op). Gaps → polish: `TopBar({content})` slot, `TransactionHistoryList.onPayOrGet`
  optional + `emptyIcon`, grouped-list primitive (`GroupedRow` local in misc/shared.tsx), `RadioRow`/non-pressable
  `Radio`, `Avatar`, `Badge`, SkeletonRow variants, icons GitFork/Users/Rocket/Vote/ToggleRight (local `MiscIcons`).
- ✅ (g) settings: Settings, DriveBackup, ExchangeRates — wired. No VM bugs. **Bug to fix (lead, after agents):** 6 English
  strings keep `<![CDATA[…]]>` (e.g. `R.string.import_export`) — `scripts/gen-resources.mjs` / `getString`
  (src/android/content/Context.ts:37) don't strip it; settings uses a local `cleanText` workaround → remove after fix.
  Dropped "delete cloud data" (Kotlin never opens it; `cloudLogout` deletes nothing). Add-rate "from" fixed to base currency
  (VM only lists base rates), "to" via CurrencyPicker, rate keypad 12 decimals (own sheet). Gaps: many icons (local
  `SettingsIcons`), `ProgressDialog`, `ListGroup`/`RowGroup`, `AmountSheet.decimals`.

- ✅ (d) reports: Report, PieChartStatistic — wired. No logic edits. Report pay/skip use the `*Legacy` events (state holds
  legacy trns, like Kotlin). Filter sheet lists ALL accounts (`useAllAccounts()` via AccountsAct) so filters can widen;
  Apply disabled while `validate()` fails. Pie chart loads accounts locally (state lacks them). CDATA also hits
  `transfers_as_income_expense` (local `plainRes`); **check `"percent": "%1$s\\%%"` renders a stray backslash**.
  Gaps: neutral `ItemIcon`, Donut `onLongPress`/a11y labels, Legend 2-decimal %, `BlockingOverlay`, `Chip` 36dp < 48dp.
- ✅ (a) main: MainScreen (+ Home/Accounts tabs, AddTransactionSheet, HomeMoreSheet, CustomerJourneyCards) — wired.
  No logic edits. FAB swipe gestures dropped (add sheet instead); period-button swipe → ‹ › arrows; income hidden when
  `hideIncome` (confirmed: Kotlin HomeHeader.kt:310 still showed the amount, only the tap changed — fresh UI hides it, intended); buffer = plain AmountSheet; Exchange
  rates added to more menu; saved scroll positions skipped (LazyListState ≠ FlatList), Home resets `expanded=true` on mount.
  Gaps: `BottomNav` center swipe, `TransactionHistoryList.loading`, `SunMoon` icon, `MoneyText.compact`.
- ✅ (e) loans: Loans, LoanDetails, Balance (+ LoanEditSheet, LoanRecordSheet) — wired. No logic edits. Kotlin bug kept:
  `LoanDetailsViewModel.tsx:261` `PerformCalculation` sets `waitModalVisible` and never clears it → screen hides the
  overlay once `state.loan` reloads (real fix: clear at end of `editLoan`). `paidOffLoanVisibility` vestigial in VM
  (`LoanViewModel.tsx:508`) → UI uses it to hide the Completed list. Sheets reset by `modal.id` (Kotlin reset edits on
  date pick). Tab swipe + loan list scroll state dropped. Gaps: export `IconNameField`/`FormLabel` from editSheets,
  `DateTimeField`, `AccountField`, `PeriodSelector.showArrows`, `ProgressOverlay`, `Pill`.
- ✅ (c) transactions: Transactions, PlannedPayments, EditPlanned — wired. No logic edits. Screens key content by
  `screenKey(screen)` so detail→detail navigation re-runs `start(screen)` (**lead: check whether NavigationRoot/IvyNavGraph
  should key every screen**). Kotlin UI bug fixed: skip-all got an empty list (DeleteModals never received `overdue`).
  Delete account/category = confirm + type-name dialog. EditPlanned: Save disabled while `validate()` fails; transfer note.
  Kotlin-inherited: `EditPlannedViewModel.save()` errors on null `intervalN` (old one-time rules) silently; activity-scoped
  VMs keep modal flags across visits. Gaps: `Dialog.confirmDisabled`, neutral info chip/`Badge`, `EditPlannedScreenState.baseCurrency`.
- ✅ (f) onboarding: Onboarding (5 steps), Disclaimer, ImportCSV, CSV — wired. No logic edits. Suggestion chips create
  immediately (like Kotlin; edit sheets lack a create-prefill). Splash easter egg dropped; brand text "Fern Wallet" but
  repo/T&C/privacy URLs still Ivy's (`Constants`) — **decide**. Import results list failed rows. CSV result back → `ResetState`
  (re-Continue can duplicate trns; Kotlin had no retry either). CDATA hits `terms_conditions` (local `stripCdata`).
  Gaps: `AccountEditSheet.initial`/`CategoryEditSheet.initial`, icons, untinted `DrawableImage`, `TopBar.bottom`,
  `StepIndicator`, `LinkText`, **no Fern logo asset (assets/* still Ivy logo)**.
- ✅ (b) edit: EditTransaction, Categories, Budgets (+ BudgetEditSheet) — wired. No logic edits. Type switch = Segmented,
  locked for loan records and transfers with a to-account. Categories renumber reorders locally via `withNewOrderNum`
  (VM sorts by orderNum before saving; accounts/loans/budgets VMs renumber themselves — checked). Kotlin quirks kept:
  category search matches `String(name)` (`CategoriesViewModel.tsx:168`); Categories has no edit (Kotlin no-op).
  Loading = guesses (`baseCurrency === ''`, `timeRange == null`). Gaps: `Segmented.disabled`, edit sheets keep last props
  while closing (title flips to "Create" during exit), icons Note/SortBy/Reorder, `FormRow`, shared `GroupedRow`, `ProgressDialog`.
- Lead (merge): `scripts/gen-resources.mjs` now unwraps `<![CDATA[…]]>` and decodes aapt escapes in one pass (`\%` → `%`,
  fixes `percent`); it no longer wipes `assets/fonts/Manrope_*`. Removed the screens' CDATA workarounds. IvyNavGraph body
  is keyed by `screenKey(screen)` (`src/fern/screens/screenKey.ts`) so same-type pushes remount; `FreshPlaceholder` deleted.

## Iteration 5 log (wave E — tests)
Setup (lead): devDeps `fast-check`, `react-test-renderer@19.3.0`, `@types/react-test-renderer`; vitest includes
`*.test.tsx`; PORTING.md §9 (test conventions); `gen-pkgmap.mjs`: **Paparazzi tests dropped** (snapshot the legacy UI,
Fresh UI decision), test-only helpers keep plain names (`src/data/ArbAccountEntity.ts`); `ci-actions/*` tests out of scope
(GitHub CI tooling, not the app). CSV `MMM`/`a` parsing → implement via Intl in `src/java/time.ts` (no `@js-joda/locale`).
Units `docs/porting/units/E*.tsv`. Phase 1 (parallel): E1 model-testing (fixtures + model tests), E2 time/format + CSV
date parsing, E3b data DAO/repos, E5 android DB tests on `node:sqlite` (expo-sqlite stub), E6 ComposeViewModel `runTest`
(react-test-renderer). Phase 2 (after E1 fixtures): E3a data mappers + Arb entities + TransactionRepositoryTest, E4 domain.
- ✅ E6 compose-vm-test: `runTest(vm, [events], verify)` works (react-test-renderer, MobX observer component, `act` +
  one macrotask hop per step; inits `initAppRuntime(Layer.empty)` if needed) — **returns a Promise (await it)**, verify
  gets state as a param; no virtual time (`Effect.sleep`/`delay` won't settle). FakeViewModel + ExtTest 4/4,
  `test/viewmodel-smoke.test.ts` drives the real DisclaimerViewModel (3/3). No port bugs. Real feature VMs pull
  `react-native`/`expo-*` via Context.ts/datastore/`compose/platform.tsx` → VM tests need shared stubs or `vi.mock`.
- ✅ E3b data DAO/repos: 8 test files, 58/58 green, **no port bugs**; backup 450-150 import → export → re-import
  byte-identical. Resource `test/resources/backups/450-150.json`; `src/data/TestResourceUtil.ts` (node:fs, UTF-16 BOM
  like Java). Polish: it uses `/// <reference types="node" />`, which leaks Node types into the app program → split a
  test tsconfig.
- ✅ E1 model-testing: fixtures `src/data/model/testing/*` (fast-check; API listed in `ArbUtils.ts` header; Arrow
  `Option` → `effect/Option` params object) + 15 test files, 67/67 green, **no port bugs**. Kotest↔fast-check diffs
  NOTE(port)'d (no nil-UUID edge case, js-joda Instant range ±1e6 y). Phase 2 (E3a, E4) launched.
- ✅ E5 android-db: 4 androidTests (10 tests) green on real code paths, **no port bugs** (schema, migrations 106→130,
  backup zip import/export match Kotlin; export adds `isSynced: true` + currency like Kotlin's AccountMapper). Test infra:
  stubs `test/stubs/expo-sqlite.ts` (node:sqlite, per-worker tmp sandbox), **`expo-file-system.ts`, `expo-application.ts`**
  (aliased exact-regex in `vitest.config.mts`; needed by anything importing `Context.ts`); `test/room/MigrationTestHelper.ts`
  (Room TableInfo-style validation), `test/room/InMemoryRoom.ts`; resources `test/resources/room-schemas/**` (101–130),
  `test/resources/backups/android/*`. SyncExchangeRates test stubs `fetch` (Kotlin hit the real API).
  Open: production `RoomDatabase.open` doesn't validate the schema after create/migrate (Kotlin Room does) — optional.
  Kotlin schema quirk (113/119 JSONs already contain the migrated column) is Kotlin's, not ours.
- ✅ E2 time-format: 5 tests (81 cases) green, no port bugs (en/de Intl output = JDK CLDR). **Runtime** `src/java/time.ts`
  `DateTimeFormatter`: parses localized text fields (`MMM…`, `LLL…`, `E…`, `a`, `G`) via Intl names with Java `ofPattern`
  semantics (strict, case-sensitive, SMART resolver; lenient falls back); `MMM` formats the format-context month name
  (ru "января", de "Jan."), `LLL` standalone; new statics ISO_* (incl. Java-like `ISO_DATE_TIME` with `[zone]`) and
  `RFC_1123_DATE_TIME`. `Locale.GERMAN` added. CSVImporter (legacy) restored `RFC_1123_DATE_TIME` + uses our ISO statics;
  `ParseFields.isDateTimeParseException` back to plain `instanceof`. New `test/csv-date-parsing.test.ts` (143 cases: every
  V2/legacy pattern round-trips, realistic samples, ISO/RFC, de/ru, ReadCsv→parseDate smoke). → **C1 `MMM` gap closed.**
  Hermes: era names need `Intl` `era` + `formatToParts` (English fallback) — device check. Tests `vi.mock` the Hilt binding
  modules (`IvyUiBindings`, `IvyCoreBindingsModule`) and `@ivy/R` because they eagerly import the UI graph (react-native,
  png/ttf `require`) → consider a shared react-native/asset stub.
- ✅ E4 domain: helpers `ValueUtil.ts`, `ArbTransactionsUtil.ts`, `StatSummaryAssertion.ts` + 4 tests (25 cases) green,
  **no port bugs**; ExportCsv checked vs commons-text escaping, `ISO_LOCAL_DATE_TIME`, `#,##0.00`. `DecimalFormat` rounds
  the shortest decimal half-even (1234.565 → 1,234.56) = Android ICU behavior (desktop JDK would differ) — kept.
  Lead: clamped `arbInstant` (E1 `ArbTransaction.ts`) to `LocalDateTime.MIN/MAX ∓ 1 day` (outermost js-joda year threw).
- ✅ E3a data mappers: helpers `ArbAccountEntity.ts`, `ArbTransactionEntity.ts` (+ port helper `instant()`), Account/
  Transaction mapper (+ property) tests and TransactionRepositoryTest — 81/81 green, **no port bugs** (line-by-line
  compared). One unreproduced failure in ~80 runs while 5 agents loaded the CPU (suspected 5 s timeouts) — watch in CI.
- Lead gate: `.oxfmtrc.json` ignores `test/resources/**` (UTF-16 backups); formatted the new files; vitest 489/489 ×3,
  tsc 0, oxlint 0 errors (2 warnings: empty classes), oxfmt clean, `expo export --platform android` OK.

## Iteration 7 log (2026-10-19)
- Environment: still no device/emulator, no Android SDK, ~2.5 GB disk → device backlog not walked. CI checked via the
  user's browser (private repo, no `gh`).
- ✅ **First CI run green** (run #1, commit e1ce1ed): checks 47/497; `expo prebuild` + `./gradlew assembleRelease`
  OK in ~50 min (4 ABIs, NDK installed on the fly) → artifact `fern-wallet-release-debugkey-<sha>` 43.4 MB. Only
  warnings (AGP 9 legacy-variant API deprecations from libraries, SYSTEM_ALERT_WINDOW remove-marker with no decl).
- Lead: `app.json` drops `useHermesV1` (RN 0.88 always uses Hermes V1, Gradle warned), adds
  `buildArchs: [arm64-v8a, x86_64]` (halves native build time/APK size; armeabi-v7a/x86 devices unsupported).
- ✅ Runtime polish (agent): one Ktor-like `HttpClient` (`src/io/ktor/client.ts`, `parameter()`, ContentNegotiation;
  Drive now sends `Accept: application/json` like Ktor; exchange-rate network/decode failures are defects, caller
  output unchanged), shared opencsv 5.9 reader `src/com/opencsv.ts` (used by ReadCsvUseCase, CSVViewModel,
  legacy CSVImporter), `ListSerializer(T)`. Lead dropped the agent's `CSV_IMPORTER_QUIRKS` compat mode → **port bug
  fixed** (Kotlin uses opencsv 5.9 everywhere; see open issues). Lint warnings 29 → 6 (fast-check/decimal.js imports).
- ✅ **Release job** (user request): `v*` tags → stamp versionName from the tag, versionCode = app.json
  `versionCode` + run number → `release` job publishes a GitHub Release with `fern-wallet-<tag>.apk` (pre-release when
  debug-key signed). README "Publishing a release". User told how to add the 4 `SIGNING_*` secrets (keytool, base64).
- Gates: typecheck 0, lint 0 errors / 6 warnings, oxfmt clean, vitest 50 files / 519 tests.
- ✅ User added the 4 `SIGNING_*` secrets (release key `credentials/sign.jks`, alias `fern`, gitignored; user keeps the
  backup); tag **v1.0.0** → run #3 green → GitHub Release `fern-wallet-v1.0.0.apk` (67.8 MB, release-signed, Latest).
  Run #2 (master, 2 ABIs) green in 27 min. Drive OAuth set up and published (see open issues). Privacy policy + home
  page written for Google (accurate to the code: local DB, drive.appdata only, Drive `about` email, currency-api,
  no analytics; Limited Use statement).

### Iteration 7b (2026-10-19, second session; still no device)
- Found unlogged work: commits `6ec7f0f` (CI emulator smoke walk: `scripts/e2e/*`, uiautomator driver, results to the
  `e2e-results` branch + artifact) and `79fbc97` (Fern gaps: Legend 2-decimal %, BottomNav swipe shortcuts, skeleton
  variants, Keypad ± key, ListRow selected; LICENSE removed), plus an **uncommitted runtime-gaps package**: Room schema
  validation, `Context.noBackupFilesDir`, `@ivy/java/nio/charset` (shared Charset), `Field.map`, kotlinx Double printing in
  `encodeToString`, `TimeUnit`, WorkManager runtime `src/androidx/work.ts` (Drive worker on it). Reviewed, kept.
- **Bug fixed in that package:** expo-background-task (Android) runs ALL registered tasks from one worker with ONE
  interval (last `registerTaskAsync` wins; a new interval only applies when the task count goes 0 → 1). The package
  re-registered per task (15 min first run / backoff), which (a) made the still-raw transaction reminder fire every
  run → repeated notifications, (b) with one task, unregistered the task inside its own run → cancels the running
  worker. Now: `syncSchedule` keeps one interval = delay to the earliest due unique work; outside a run it re-registers
  all tasks (pending worker rescheduled), inside a run it only sets the interval via a no-op anchor task
  (`androidx.work.scheduler`) — executing tasks are never unregistered. Every task skips runs before its due time.
- Reminder ported onto the runtime (`TransactionReminderWorker extends CoroutineWorker`, `setInitialDelay` → **8 PM
  start restored**, KEEP/REPLACE like Kotlin). `test/androidx-work.test.ts` (6 tests) models expo's scheduler.
- Gates: typecheck 0, lint 0 errors / 6 warnings, oxfmt clean, vitest 51 files / 526 tests, `expo export` OK.
- **Device checks added:** reminder fires once at ~8 PM (not repeatedly), Drive auto-backup runs ~15 min after
  enabling, then daily; `adb shell dumpsys jobscheduler | grep EXPO_BACKGROUND_WORKER` shows the expected delay.

### Iteration 7c (2026-10-19, third session; still no device)
- CI: runs #4/#5 were **cancelled** by `concurrency.cancel-in-progress` (each new push cancels the previous master
  run) → the emulator walk never finished, no `e2e-results` branch. Run #7 (`621d1e6`) in progress. **Lesson: don't
  push to master while a run's e2e job is pending**; push batched commits after it finishes.
- 🔴 **First emulator walk (run #7): the release APK crashed at process start** (0/15 steps) —
  `androidx.startup.InitializationProvider`: "Failed to create an instance of class androidx.work.impl.WorkDatabase"
  = AGP 9 / R8 full mode strips the reflective constructor of WorkManager's Room DB (expo/expo#51337). **v1.0.0 is
  affected** (never installed anywhere before). Fix `d077d3d`: `expo-build-properties.android.extraProguardRules`
  `-keep class * extends androidx.room.RoomDatabase { <init>(); }` → pushed, run #8 verifies.
- ✅ **Run #8 (`d077d3d`): the R8 fix works** — app starts, no crash, no JS errors in logcat; disclaimer renders.
  Walk stopped there (4/17): each disclaimer row was a checkbox containing a second tappable `Checkbox`, so the
  driver's taps toggled every row twice (and TalkBack announced two checkboxes per row). Fixed: `Checkbox` without
  `onChange` is display-only (like `Radio`), the row is the only checkbox; driver ticks one box per screen re-read.
- User decisions applied: English only, Fern branding in texts, **navigation fully on Expo Router** (see decisions;
  first a bridge keeping Kotlin's `Navigation`, then the user asked for a full migration — lead: routes/core/root,
  two agents: logic VMs (Navigation removed from 13 DI graphs) + Fern screens). `test/routes.test.ts` (codecs,
  payloads, `resetTo`), `test/stubs/expo-router.ts` (recording router).
- Gates: typecheck 0, lint 0 errors / 6 warnings, oxfmt clean, vitest 52 files / 532 tests, `expo export` OK
  (2852 modules), expo-doctor 20/20.
- **Device checks (router):** native transitions; back at Home exits (Accounts tab → Home first); onboarding back
  steps; back from a pushed screen; Transactions → Transactions (same VM class: the closing screen may flash the
  previous screen's data during the pop animation); `router.back()` with nothing to pop only warns in dev;
  app lock overlay hides the stack (TalkBack too); widget cold start + deep link while running → EditTransaction;
  onboarding → Main reset (no Onboarding under Main); `fernwallet://showcase` (dev) overlay.

### Iteration 8 (2026-10-20; no device attached, `adb` now installed, ~14 GB free disk, /dev/kvm present)
- Run 13 walk (`7bcc44f` = v1.0.2): launch + disclaimer pass, no JS errors; **bug: after accepting the disclaimer the
  onboarding showed only the hero (login position), never the "Offline account" section** → 13 steps failed; back
  then exited the app and the driver kept walking the launcher. Cause: Root pushes Onboarding then the Disclaimer
  (after an async read); Onboarding mounted, its `start()` ran hidden, and it was covered before its first focus event
  → `RestartOnFocus` (focus-event based) never restarted it; SPLASH → LOGIN rendered while frozen (`freezeOnBlur`), the
  login section's reanimated `entering` never played. Fix `cb17b8b`: `RestartOnFocus` driven by navigator state
  (`useSyncExternalStore` on `navigation.addListener('state')` + `isFocused()`): a route covered on its first render
  isn't composed until shown (Kotlin composes only the top screen), remounts when shown again after being covered;
  `RootViewModel` reads the disclaimer flag before navigating (start screen + Disclaimer in one tick).
  `test/restart-on-focus.test.tsx` (stub `navigationStub.setFocused`). Driver: relaunch when the app left the
  foreground, 15 s for the login section, deep-link step asserts the edit screen.
- Gates: typecheck 0, lint 0 errors / 6 warnings, oxfmt clean, vitest 53 files / 534 tests, `expo export` OK.
- **Device check:** first start → disclaimer → accept → splash ~1 s → login section slides in.
- Run 15 (`cb17b8b`): blank screen after the disclaimer — `navigation.isFocused()` (stale during render, warns) +
  `addListener('state')` never saw the route regain focus → `6bc0c82`: `RestartOnFocus` on expo-router's
  `useIsFocused()` (focused-route context). Run 16 (`6bc0c82`): onboarding renders after the disclaimer again, but
  still **no login section** (hero at its login position) → the in-place SPLASH → LOGIN transition is broken, not the
  hidden start: a reanimated `entering` (springify + delay) mounted while the hero ran a `LinearTransition` never
  shows; a fresh mount straight into LOGIN shows it. `de2e2a0`: `SplashLoginStep` uses explicit shared values only
  (login section always mounted, hidden + out of the a11y tree during the splash; hero centered by a measured offset).
  **Watch other `entering`/`layout` animations** (OnboardingScreen step FadeIn, Main tab FadeIn) if screens come up blank.
- Open (runs 15/16): after a back-exit + relaunch in the same process (new React root, `RootActivity.create()` →
  new `RootViewModel`, activity-wide VM store kept) the screen is often **empty** (UI dump = 2 nodes = nothing rendered),
  sometimes fine. Suspects: start navigation before the new navigator is ready, or `RestartOnFocus`. Needs a device.
- **Lesson:** `bunx expo export` rewrites `tsconfig.json` (drops `expo-env.d.ts`, unformats) → `git checkout
  tsconfig.json` after exporting; it slipped into `de2e2a0` (CI format check failed; fixed in `204e13e`).
- CI: on-demand **dev-client APK** job (`7a1892e`): "Run workflow" with `dev_client`, or `[dev-apk]` in a pushed commit
  message → artifact `fern-wallet-dev-client-<sha>` (com.fernwallet.app.expo, debug key = Drive OAuth client). User
  wants to debug on their phone via the Expo QR: Expo Go can't run this app (custom native modules) — install the
  dev-client APK, then `bunx expo start` + scan the QR (same Wi-Fi).

## Iteration 6 log (done 2026-10-19)
- Environment: **no device, no Android SDK, no `gh`, no git remote, ~2.4 GB free disk** → device run and local APK build
  impossible; CI config is written but can't be run until the repo has a GitHub remote.
- Parallel agents: (1) Fern UI consolidation (`src/fern/**`), (2) test infra (stubs, `tsconfig.test.json`),
  (3) prebuild check + `.github/workflows/ci.yml` + README. Lead: legacy UI deletion.
- Legacy UI analysis (import graph): 183 legacy files (incl. 56 header-only placeholders); only 17 directly needed by
  kept code (modal data types, color constants, `IvyContext`/`IvyUI` locals, `IvyColorPicker` colors) → slim those to
  data/logic only, delete the rest.
- ✅ Lead: legacy UI deleted (user approved; `git rm` of 178 files: `src/design/**` except below, `src/wallet/ui/**`
  except `applocked/` + slim modal data files, `src/legacy/ui/**`, `src/legacy/legacy/ui/**`, `src/domain/legacy/ui/**`,
  `src/ui/component/**`, `RememberScrollPosition`, `PaparazziScreenshotTest`, `navigation/IvyPreview`, and the 56
  header-only placeholders). Slimmed to data/logic (same paths, `.ts`): modal data types (`ChoosePeriodModal` (+
  `MonthYear`), `edit/AccountModal`, `edit/CategoryModal`, `LoanModal`, `LoanRecordModal`, `RecurringRuleModal`),
  `design/l0_system/Colors.ts` + `wallet/ui/theme/IvyColors.ts` (theme-dependent `Gradient.black()`, `pureBlur`,
  `mediumBlur`, `gradientExpenses`, `gradientCutBackground*` augmentations removed), `design/api/IvyUI.ts` (only the
  composition locals + `ivyContext()`); kept as is: `design/IvyContext.ts`, `design/IvyColorPicker.ts`.
  `IvyComposeApp.appDesign()` removed; `ComposeExt` got the `MutableInteractionSource`/`Insets`/`WindowInsets*` types
  inline. `unicorn/no-empty-file` re-enabled. **PKGMAP has a `status` column** (`ported` 549 / `fresh-ui` 172 /
  `missing` 0; `fresh-ui` = @Composable or `com.ivy.design.*` file without a TS counterpart).
- ✅ Lead: **runtime bug fixed** (found by the test agent): `src/compose/material3.tsx` `MaterialTheme =
  Object.assign(fn, { get colorScheme() … })` evaluated the getters at module load (composition local read outside
  render → throws on Node; on device it froze/threw depending on import order) → `Object.defineProperties`. The 3 test
  workaround mocks removed; smoke test now also imports Home + Settings VMs.
- ✅ (1) Fern UI consolidation: promoted into `@ivy/fern/ui` (`icons.ts` +20 icons, `lists.tsx` `GroupedRow`/
  `groupPosition`/`ListGroup`, `ItemIcon.neutral/tint`, `MoneyText.compact`; `primitives.tsx` `Badge`, `Avatar`;
  `selection.tsx` `Chip.onLongPress` + 48 dp, `Segmented.disabled`, `RadioRow`; `navigation.tsx` `TopBar.content/bottom`,
  `PeriodSelector.showArrows`; `overlays.tsx` `Dialog.confirmDisabled`, `ProgressDialog`; `charts.tsx` Donut
  long-press/a11y) and `@ivy/fern/components` (`fields.tsx` `FormLabel`/`IconNameField`/`AmountField`/`AccountField`/
  `DateTimeField`, `useStickyValue`, `AmountSheet.decimals/requirePositive`, edit sheets `initial` + keep props while
  closing, `TransactionHistoryList.loading/onPayOrGet?/emptyIcon`). Local copies deleted (`settings/shared.tsx`,
  `onboarding/shared/icons.ts`, most of `misc/shared`, `edit/parts`, `loans/shared`). Behaviour: Transactions' type-name
  delete dialog disables Delete until the name matches (Kotlin parity); Home amounts `compact` (Kotlin parity).
  Left: `Legend` 2-decimal %, `BottomNav` center swipe, `SkeletonRow` variants, `Keypad` ± key, `ListRow` selected look;
  local `ToggleRow`/`FieldRow`/`AppLogo` kept on purpose. DESIGN.md + COMPONENTS.md updated.
- ✅ (2) Test infra: shared stubs in `test/stubs/*` (react-native + svg/safe-area/reanimated/gesture-handler/worklets/
  android-widget/datetimepicker/google-signin, expo-linking/local-auth/background-task/task-manager/notifications,
  `expo-misc.ts`, `expo-ui.ts`), vite plugin for asset `require`s, `__DEV__`; vite plugin renames the FRP `then` export
  in tests only (vite's module runner treats a module exporting `then` as a thenable → hang). **tsconfig split:**
  `tsconfig.json` = whole project (app + tests, Node types; editors + type-aware lint), `tsconfig.app.json` = app only
  (`types: []`, excludes tests/test helpers); `npm run typecheck` runs both. `test/**` is now type-checked. PORTING §9.
- ✅ (3) Prebuild/CI/README: prebuild clean (applicationId, `.expo` debug suffix, minSdk 28, Hermes V1, widgets, tile,
  shortcuts). Fixes in `app.json`/`plugins/withFernAndroid.js`: release builds now use the SIGNING_* key (they always
  used the debug key) and fall back to the debug key with a warning; signing mod idempotent; debug-variant
  `shortcuts.xml` with the suffixed package; `jsEngine` removed (SDK 58 schema); `expo-notifications` plugin + new
  `assets/notification-icon.png`; `blockedPermissions: SYSTEM_ALERT_WINDOW`. expo-doctor 20/20, `expo install --check`
  OK. `.github/workflows/ci.yml` (replaces `apk.yml`): checks job (Node 24) + android job (JDK 17, prebuild,
  `assembleRelease`, APK artifact; secrets `SIGNING_KEYSTORE` (base64), `SIGNING_STORE_PASSWORD`, `SIGNING_KEY_ALIAS`,
  `SIGNING_KEY_PASSWORD`; without them a debug-key-signed release APK `…-debugkey-<sha>`). actionlint clean.
  `README.md` written (no Ivy links).

## Iteration 9 — Expo-native re-architecture (start here)
**Current work: the domain pass — plan, state and runbook in `docs/porting/DOMAIN_PASS.md` (read it next).**
Helper scripts: `scripts/dead-files.mjs`, `scripts/dev/{resolve-merge,fix-unused-imports,legacy-graph}.py`.

User decisions (2026-10-20): **drop Effect** (async/await + try/catch, plain ES modules + one composition root,
AbortController where "latest wins"), **TanStack Query + zustand + one `useXxxScreen` hook per screen** (DB-backed data
via Query, invalidated by the expo-sqlite change listener; app-wide state in zustand; no ViewModels/MobX/RestartOnFocus),
**feature-first layout**. Audit results (5 agents, 2026-10-20) are summarized in the phases below.

Target layout:
```
src/app/            expo-router routes (thin: route → feature screen)
src/core/db/        expo-sqlite: open (Room's databases/ dir, same name), user_version migrations 101→130 (+ keep
                    room_master_table identity hash: Kotlin Fern uses the same package/key → in-place upgrade possible),
                    change listener → query invalidation, exclusive transactions for multi-statement writes
src/core/storage/   typed settings on expo-sqlite/kv-store — SAME keys as today (`prefs:<file>:<key>` {t,v},
                    `datastore:ivy_wallet_datastore_v1` blob) or a one-time migration
src/core/{i18n,money,time,files,notifications,background}/   t() over en.ts; decimal.js money with Java scale +
                    HALF_EVEN; js-joda kept; pick/save/share as awaitable fns; expo-notifications; expo-background-task
src/core/backup/    Ivy backup JSON byte-compat (UTF-16BE+BOM, encodeDefaults=false, Kotlin Double.toString,
                    ignoreUnknownKeys) — only rewritten behind golden tests
src/features/<x>/{data,logic,hooks,screens,components}/   x = accounts, transactions, categories, budgets, loans,
                    planned, reports, home, settings, onboarding, import-export (ONE csv importer), backup (drive),
                    exchange-rates, search, disclaimer, about
src/shared/ui/      Fern design system (from src/fern/ui + components)
```
Keep (data compat / money correctness): js-joda, decimal.js (slim money module, Java scale/HALF_EVEN), opencsv parser
core (as `parseCsv`), migrations' SQL, schema JSONs + migration tests, backup format, CSV export number format.

Phases (each step: typecheck/lint/tests green, commit; delete what the dead-file scan reports):
- **A. Core + shell (coexisting with the old code):** A1 `core/db` (old Room port delegates to it) · A2 `core/storage`
  (old SharedPrefs/DataStore delegate) · A3 `core/i18n` · A4 money/time slim · A5 app shell: root layout with
  `Stack.Protected` (disclaimer → onboarding → main, `redirectTo`), startup hook + splash, `useAppLock` (AppState
  timestamp, 60 s), theme in zustand, deep links in `+native-intent` (→ `/edit-transaction?type=`), QueryClient +
  db-change bridge; delete RootActivity/RootViewModel/IvyAppStarter/Intent.
- **B. Features, smallest first** (attributions, features, disclaimer, search, exchange-rates, balance, planned,
  categories, budgets, loans, settings, drive backup, import-export, reports/piechart, transactions, edit transaction,
  home/main, onboarding): queries (plain fns over core/db, verbatim SQL), logic (plain async fns from the live
  Acts/Logic — the unused "new" domain use cases are test-only), `useXxxScreen` hook, screen moved from src/fern.
  Characterization tests before converting a large VM.
- **C. Remove the emulation:** compose, ViewModel store, kotlin/*, java/* (except kept parts), androidx/*, android/*,
  io/ktor, frp, di (Hilt/Effect), WorkManager runtime → `effect`, `mobx`, `mobx-react-lite` uninstalled.

Progress log:
- 2026-10-20: **A5 shell** (`fd45767`): `Stack.Protected` guards + zustand gate store, index `<Redirect>`, deep links in
  `+native-intent`, TanStack Query + invalidation bridge; **exchange-rates** reference slice (`984a89f`); conventions
  `docs/porting/EXPO_NATIVE.md`; **background work** (`c4b325e`): reminder = scheduled expo-notifications (8 PM ×14
  days, rescheduled on transaction/setting changes), Drive auto-backup = expo-background-task (same task name),
  WorkManager emulation deleted + one-time cleanup of its native registrations; **app lock** feature (`24c3aad`),
  RootViewModel + MigrationsManager removed; **core/files** (`0819c98`); attributions feature (credits now list the
  Expo stack); **table modules** for all 9 tables merged (`489b657`, 69 tests incl. equivalence with old DAOs);
  bridges `runLegacy` / `useLegacyValue` (`b146774`). Wave 1 feature agents (worktrees): categories+budgets,
  loans+balance, planned, settings+flags+disclaimer, reports+piechart, transactions+search. Wave 2 (after merge):
  edit transaction, home/main/accounts (+customer journey), onboarding, import/CSV (one importer), Drive backup.
  Then the domain pass (legacy Acts/Logic → plain functions) and phase C.
- 2026-10-20: **phase B complete** — wave 1 (categories+budgets, loans+balance, planned, settings+flags+disclaimer,
  reports+piechart, transactions+search) and wave 2 (edit transaction, main+home+accounts+customer journey,
  onboarding+import+CSV with **one CSV importer** (13 sample imports identical to both old importers → golden file
  `test/resources/csv/expected.json`), Drive backup on fetch + google-signin directly) merged; **no ViewModels left**
  (`viewModelLayers` removed); Ktor port deleted; RepositoryMemo self-invalidates on table changes; 94 test files /
  845 tests. CI walk run 20 (`fd45767`): disclaimer → login → start fresh → currency pass (driver fixed for the accounts
  step's Skip/Next).
- **Domain pass (next):** model decision — the table-module models (`src/features/*/data`) are THE model layer;
  `legacy/datamodel`, `data/model`, mappers and repositories go. D1 app context + time (`IvyWalletCtx` → zustand,
  TimeProvider/Converter/Formatter → `core/time`, DateTimePicker → awaitable pickers); D4 backup + CSV export without
  kotlinx (byte-exact golden tests); then D2 read-side Acts/Logic and D3 write-side creators/logic → plain functions,
  `runLegacy` calls replaced; then phase C deletes compose/kotlin/java/di/frp/Effect/mobx.
- 2026-10-20: **D2b + D3 merged** (`b36f2e9`, `7ddb07e`): every read Act and all `deprecated/` logic are plain
  functions in their features (equivalence-tested, details in DOMAIN_PASS.md); no production `runLegacy` caller left;
  101 files / 1062 tests; CI run 24 (`9b1b167`) 21/21. Next: phase C.
- 2026-10-20: **C1 merged** — legacy runtime gone (Effect/Hilt DI, Room port, compose runtime, mobx; deps
  uninstalled), app shell = `src/core/startup.ts` + root layout; fixes the D3-merge start bug (DB never opened).
  83 files / 891 tests. Next: C2 (models/helpers), see DOMAIN_PASS.md.
- 2026-10-20: **C2 merged — iteration 9 (Expo-native re-architecture) complete.** No Kotlin-shaped code left: `src/`
  = `app`, `core`, `features`, `fern`, `navigation`; no Effect/mobx/DI/compose/Room port; 80 files / 866 tests; CI
  run 26 (C1) 21/21. 1:1-port docs archived (`docs/porting/archive/`). Next steps: see "Next steps — after iteration 9".
- Device checks added: reminder notifications at 8 PM (permission: Kotlin only declares POST_NOTIFICATIONS, never
  requests — kept), auto-backup task registered after enabling Drive auto-backup, lock after 60 s background.
- 2026-10-20: **A1** `core/db` (`0318e9c`), **A2** `core/storage` (`598d95f`), **A3** `core/i18n`: `t()` over a
  typed `en` table; 630 `stringResource/stringRes/getString(R.string.x)` calls codemodded to `t('x')`; gen-resources
  no longer emits strings (`R.string` gone).
- 2026-10-20: audits done; dead code deleted (`baab043` widgets, then 47 files / 2.1k lines with no importers;
  scanner: import graph from index.ts + src/app, tests as extra roots). Generated `Schema101..129.ts` (except 122) are
  unreferenced → drop with A1 (generator change).

## Next steps — after iteration 9
- 2026-10-25: CI run 27 (`db46e69`, C2): **21/21**, no app errors in logcat. Follow-ups done: a failed `startApp`
  shows "Fern Wallet couldn't start" + **Try again** (root layout `StartFailed`, system theme; `useAppStarted` returns
  `starting | started | failed{error, retry}`, test `src/core/startup.test.tsx`) instead of an endless splash;
  `expo-store-review` removed; `UI_CONTRACTS.md` → `archive/` (ViewModel-era); DESIGN.md / COMPONENTS.md describe
  hooks + current types. SDK 58 patch updates applied (`bunx expo install --fix`, 18 packages incl. expo 58.0.19,
  expo-router 58.0.26, expo-sqlite 58.0.14; `expo-status-bar` config plugin added by it) → expo-doctor 20/20; needs
  a new dev client.
- 2026-10-25 **first real-device report (user, v1.1.0):** Drive sign-in works (release OAuth client); **Drive backup
  failed** — "FileSystemDirectory.create rejected: Missing 'WRITE' permission": the work dir was Kotlin's
  `no_backup/drive_backup`, but expo-file-system only writes in `files/` + `cache/`. Fixed → `files/drive_backup`;
  the expo-file-system test stub now enforces the same rule (it reproduced the error before the fix). CI run 29 (docs
  only) 0/15 = emulator "Pixel Launcher isn't responding" dialog over the app → driver presses Wait (`851dde7`).
  **App lock** (user, device): reopening after closing from Recents didn't lock — Kotlin locks every new activity
  (new RootViewModel), but the JS state survives the activity; `AppLockGate` now locks on mount (`lockIfEnabled`,
  test `AppLockGate.test.tsx`). **User decision:** turning "Lock app" on asks for the fingerprint / device
  credential first (Kotlin only saved the setting); cancelled → stays off; no device screen lock → toast, stays off;
  turning it off doesn't ask (`setLockApp`, `confirmEnableAppLock`).
- 2026-10-25 **UI consistency pass** (user: "rounded in some places, square in others"; 5 worktree agents: design
  system + 3 screen groups + adoption). Root causes fixed in the primitives: Fabric **view flattening** (a View whose
  background appears later loses its borderRadius → `collapsable={false}`: tab highlight, static ListRow/Card/
  GroupedRow/Checkbox/Radio); **unclipped ripples** (Card always clips; ListRow full-bleed inside cards via
  CardContext); **GroupedRow seams** (fractional row heights → rows overlap 1 physical px). New: `IconTile`,
  `tileRadius`, `SwitchRow`, `ListRow titleLines`, Card tones, `ProgressBar color/animateIn`, `fieldHeight`,
  `space.fabClearance`, `rippleOnPrimary`/`knob` colors; DESIGN.md radius-by-role table + Android rendering rules;
  top-bar title = `h3` (doc fixed). Screens moved to the primitives (hand-made tiles/cards/switch rows/bars gone).
  User decisions applied (normal-case form labels, header trash icon, Reports "Filter" Fab); Loans/Planned show
  skeletons while loading. Left: EditTransaction amount area + InstructionsStep link cards stay `Tappable` (Card has
  no `disabled` / `accessibilityRole`). Not yet seen on a device — CI walk screenshots next.
- 2026-10-25 **CI speed-ups:** docs-only pushes (`docs/**`, `*.md`) skip CI (`paths-ignore`; tags always build);
  e2e boots from a cached AVD snapshot (`avd-v1-…` key; first run creates it). Per push before: ~1 min checks,
  20–29 min release APK, 3–5 min emulator boot, 8–11 min walk.
- 2026-10-25 **Onboarding "Restore from Google Drive"** (user request; Fern addition, not in Kotlin): third path card
  next to "Import backup file" / "Start fresh" → Drive backup screen with `launchedFromOnboarding` (route open in
  every state like Import; restore-only: no auto backup / "back up now", so an empty wallet's backup can't push a
  real one out of the 10 kept) → a restore with data hands back like a file import (`importFinished(true)` →
  currency step, which completes onboarding for a wallet with accounts) and closes; an empty backup keeps the screen.
- 2026-10-25 **Keyboard over sheets** (user: does the keyboard push edit sheets out of view?): `Sheet` sat on the
  keyboard (`bottom: keyboard`) but kept `maxHeight: 92%` of the window → tall sheets (New loan, budgets, accounts)
  were pushed off the top. Now max height = window − keyboard − top inset. RN's Modal window is edge-to-edge
  (`navigationBarTranslucent` → decorFitsSystemWindows false), so Android doesn't also resize it (no double offset).
  Unverified until the walk: whether `keyboardDidShow` fires for a keyboard over a Modal window, and whether
  `Screen` forms (Edit transaction) resize edge-to-edge. The walk now taps a text field in New account / Create
  category / Create budget / New loan / Edit transaction and fails when the focused field, the title or the
  Add/Save button is off screen or under the keyboard (IME position from `dumpsys window`; undetected → warning).
- 2026-10-25 **Item icons → Lucide** (user: icons in the icon picker render bigger/smaller): `ItemIcon` draws Lucide
  glyphs (`src/fern/ui/itemIcons.ts`: 80 `ic_custom_*` + 305 `ic_vue_*` names → glyphs, `lucide:<glyph>` extras);
  `IconPicker` got a search field and 17 extra sections; the generated `drawables.ts` (794 KB of SVG strings, all
  vector drawables) and the 8 bitmaps only it referenced are gone; `gen-resources.mjs` only copies the bitmaps `src/`
  requires. Picker drops the Brands/Crypto sections and duplicate glyphs (stored values still draw).
- 2026-10-25 **Keyboard walk run 37 (`454ceb2`)**: sheets (New account, Create category, Create budget, New loan)
  keep title + field visible, but the Add button sat 62 px (= nav bar, 24 dp) under the keyboard: RN's keyboard
  height excludes the navigation bar, edge-to-edge windows start behind it. Edit transaction (Screen): window not
  resized at all (adjustResize is a no-op edge-to-edge) → Add button under the keyboard. Fix: `useKeyboardInset`
  (`src/fern/ui/keyboard.ts`, height + bottom inset) used by `Sheet` (bottom + max height) and `Screen` (bottom
  padding; no nav inset while open). Verify with the next walk.
- 2026-10-25 **Time zone setting + one zone everywhere** (user decision above; bug: "date select sometimes shows an
  earlier day" in Asia/Dhaka). Cause: `pickDateOfInstant` opened the UTC dialog on the raw instant (00:00–05:59 in
  UTC+6 = the previous UTC day) and read the picked moment back with the device zone (+1 day for some picks); plus
  UTC "today"/"now" in periods, account/report upcoming-overdue, closeDay, month arrows, period chooser year, and
  UTC month stepping for planned payments. Now: pickers exchange calendar values only (day = UTC midnight, time =
  1970-01-01 UTC; `encodeDay`/`decodeDay`/`encodeTime`/`decodeTime`), `todayUtc`/`nowUtc`/`formatInstantUtc` deleted,
  `incrementDate` steps calendar units in the app zone (one copy, `period.ts`), CSV import reads wall clocks in the
  app zone (Kotlin's `convertLocalToUTC` double shift dropped → `test/resources/csv/expected.json` pattern-parsed
  dates +6 h, re-recorded). Changing the setting refetches every query, moves a "current month" selection, and
  reschedules reminders. Tests: `src/core/time/timeZone.test.ts`, `test/time-zone.test.ts` (Dhaka, Los Angeles,
  Kiritimati, UTC, setting ≠ device; 00:30 / 23:30 local), `pickers.test.ts` (every day of 2024, every minute),
  `settings/logic/timeZones.test.ts`. Needs a device check of the native pickers with `timeZoneName: 'UTC'` in time
  mode.
- 2026-10-25 **Edge-case pass** (user: "check every edge case"; Kotlin is not the correctness reference). Round 1:
  5 agents (time, money, data, UI/keyboard, lifecycle) → ~64 real bugs fixed with failing-first tests; round 2:
  decided follow-ups (one due-by-day rule, skipped planned payments kept as deleted rows, CSV date order per file +
  failed rows + ISO + de-dup by ID + tab files, missing-rate banner + left out of totals, ISO currency decimals,
  half-up keypad, overpaid loans, explicit Save + "Discard changes?", onboarding resume, notification permission
  once, lock prompt on return, transaction handle `tx` + fail-fast misuse/watchdog, deleted-account transfers →
  income/expense, case-insensitive backup merge, size-scaled Drive timeouts, Delete all data disconnects Drive,
  "Already up to date" imports). v1.3.0 walk (run 40): 26/26 incl. 5 keyboard checks. 118 files / 1508 tests.
  Former known limits (CSV decimals, DST fall-back hour in CSV, loans on a deleted account) → user decisions, see
  "User decisions". The walk's 11 new UI checks haven't run yet.
- 2026-10-25 **v1.4.1 released** (GitHub Release, Latest, `fern-wallet-v1.4.1.apk` 66.2 MB, release-signed; run #49:
  walk 37/37). v1.2.0 / v1.3.0 / v1.4.0 were tagged but never published: since the walk became the release gate the
  release job downloaded 2 artifacts into sub-folders, because `needs.android.outputs.artifact` was blanked by GitHub
  ("Skip output … may contain secret": the artifact name contains the signing alias "fern"). Fixed in `c3a0060`: the
  walk and release jobs download `fern-wallet-release-*-<sha>` by pattern. Tag runs can't restore other tags' caches,
  so each release rebuilds the AVD snapshot (~2 min) — optional: create it on master.
- **NEXT WORK ITEM (user starts 2026-10-26): Fern everywhere — remove every "Ivy" name** (code, import alias,
  file/folder names, stored keys with migration, exported file names, texts, docs, project folder). Plan, decisions
  and done-criteria: `docs/work-items/fern-naming.md`.
1. ~~Push → CI walk~~ run 28 (`b640d79`): **21/21**. Next release: **v1.0.1 / v1.0.2 already exist** (tagged
   2026-10-19, pre-iteration 9) → **v1.1.0** tagged on `b640d79` (user choice; 93 commits since v1.0.2: the Expo-native rewrite) → CI release job publishes the signed GitHub Release.
2. **Needs the user:** real-device walk of the device backlog above (dev-client APK from CI job `dev-client`); Drive
   OAuth client for `com.fernwallet.app` (release SHA-1) if Drive should work in CI/release APKs.

## Next steps — Iteration 7 (done/superseded — kept for reference)
**Remote:** `git@github.com:tanvirahmed-apex/fern-expo.git` (private; `origin`, master pushed 2026-10-19 → first CI run).
**Needs the user first:** (a) ~~GitHub remote + push~~ done; the 4 signing secrets (optional);
(b) a device/emulator (or the CI APK); (c) Drive OAuth clients (see open issues); (d) ~~LICENSE decision~~ user (2026-10-19): **no LICENSE file** (the Expo template's MIT was removed; private repo).
1. ~~Watch the first CI run~~ ✅ green (iteration 7). Check the run for the iteration-7 commit (first release job run
   only on the first `v*` tag — watch it then).
1b. Run #9 (Expo Router + disclaimer fix) pushed — review its walk (`git fetch origin e2e-results`). Don't push
   while a run's e2e job is pending. **v1.0.1** tagged on `45824bd` (user, 2026-10-19; fixes v1.0.0's start crash,
   includes English only + Expo Router) → **its run failed at `npm ci`** (ERESOLVE: expo-router's web-only Radix
   tabs pulled an implicit peer `react-dom@19.3.1` needing `react@^19.3.1`; `npm install` tolerated it, `npm ci`
   doesn't) → fixed: `react-dom@19.3.0` as a direct dependency (`expo install`). **Check `npm ci --dry-run` after
   every dependency change** (no disk needed). Release still to be re-run (see below).
   **v1.0.2** tagged on `7bcc44f` (user: new tag instead of moving v1.0.1; first bun-based CI, checks job green in
   59 s) → check the release published `fern-wallet-v1.0.2.apk`; v1.0.1 has no release (left as is).
2. Review the CI emulator walk (`git fetch origin e2e-results`: `report.json`, screenshots, `logcat-errors.txt`), fix
   what it shows. Then install the APK (or `npx expo run:android`), walk the device backlog above, fix runtime bugs.
3. ~~Remaining polish~~ done (7b: runtime gaps; Fern gaps in `79fbc97`). Left: 6 lint warnings (Kotlin-shaped empty
   ctors), battery-not-low constraint. ~~Ivy naming decision~~ done (7c).
4. Gate: APK installs and the backlog is walked. Commit, update this file.

## Iteration 6 plan (done — kept for reference)
1. **Device run first** if a device/emulator is available: `npx expo run:android`, walk the device backlog above.
2. **Polish:** move legacy modal data types out of `src/wallet/ui/theme/modal/**` into non-UI files, then delete the
   frozen legacy UI (`src/design`, `src/ui` legacy components, legacy theme/components/modals) and the header-only
   `// UI: not ported 1:1` placeholders; re-enable `unicorn/no-empty-file`; Fern UI consolidation list (open issues).
   Re-run the full test suite after every deletion step (tests import logic only, they must stay green).
3. Test infra polish (shared RN/asset stub, test tsconfig) — see open issues.
4. `npx expo prebuild` check, GitHub Actions CI (typecheck, lint, fmt, vitest, `assembleRelease` APK artifact), README.
5. Gate: CI APK artifact. Commit, update this file.

## Iteration 5 plan (done — kept for reference)
1. Wave E: Kotlin unit tests + `model-testing` fixtures → vitest, one agent per test area; CSV tests (`MMM`, AM/PM, ISO);
   decide `ComposeViewModelTest.runTest`. Gate: vitest/typecheck/lint/export green. Commit.

## Iteration 4 plan (done — kept for reference)

Iteration 3 closed 2026-10-19: Fern design system (`docs/porting/DESIGN.md`, `src/fern/ui/**` ≈ 35 components, barrel
`@ivy/fern/ui`, showcase `src/fern/showcase/DesignShowcase.tsx`, calculator tests `test/fern-calc.test.ts`); D1 app shell
✅; AppLockedScreen in Fern. Gates: `npm run typecheck` 0, `npm run lint` 0 errors (≈11 legacy warnings), `npm test`
17/17, `npx expo export --platform android` OK. New deps: `@expo-google-fonts/manrope` (deep imports per weight),
`lucide-react-native` (deep imports `lucide-react-native/icons/<name>` in `src/fern/ui/icons.ts` — **check the `.mjs` exists
in `dist/esm/icons`, some `.d.ts` names are stale aliases**).

Fern decisions to keep: plain RN components (no `src/compose` Modifier layer in fresh UI; screens are still
`composable(...)` for MobX); sheets/dialogs = RN `Modal` (context kept, back closes them); Reanimated shared values are
written with `.set()` (React-compiler lint rule); hooks only, no `remember` in new UI code except where a VM API needs it.

1. **Shared domain components first** (one agent, `src/fern/components/**`): TransactionRow (+ upcoming/overdue
   section with pay/skip), AccountCard/AccountRow, CategoryRow, BudgetCard, LoanCard, CurrencyPicker sheet, IconPicker +
   ColorPicker sheets, AccountPicker/CategoryPicker sheets, PeriodChooser sheet (replaces `ChoosePeriodModalData`
   flows), AmountSheet (AmountDisplay + Keypad), TagPicker. Inputs: data models in `src/data/model/**` /
   `src/legacy/datamodel/**`, the VM states in UI_CONTRACTS.md. Add each to the showcase.
2. **Screen agents in parallel** (after 1), one per area, each replacing its `FreshPlaceholder` branches in
   `src/IvyNavGraph.tsx` (lead merges the nav graph edits — tell agents to only report the branch line): (a) Main + Home +
   Accounts (C4), (b) EditTransaction + Categories + Budgets (C7), (c) Transactions + Planned (C6), (d) Reports + PieChart
   (C5), (e) Loans + Balance (C3), (f) Onboarding + Disclaimer + Import/CSV (C2/C1), (g) Settings + Drive + ExchangeRates
   (C8), (h) small features (C9). Prompt = DESIGN.md (binding) + the area's UI_CONTRACTS.md section + Kotlin screen paths
   as functional reference + "don't touch src/fern/ui (report gaps), no legacy UI imports".
3. Re-enable `unicorn/no-empty-file` when the UI-only header placeholders are filled or deleted.
4. Gate: typecheck/lint/test/export green; every nav-graph branch renders its fresh screen. Commit, update this file.

## Iteration 3 plan (done — kept for reference)
- **Design system first** (Fresh UI decision): write `docs/porting/DESIGN.md` (visual direction, tokens: color light/dark,
  type scale, spacing, radii, elevation, motion; component inventory derived from what the Kotlin screens need —
  buttons, inputs, amount keypad/calculator, list rows, cards, chips, bottom sheets/dialogs, pickers, top bars, tab bar,
  empty states, charts) and implement it in `src/fern/ui/**` on top of the `src/compose` runtime (so screens plug into
  ComposeViewModel/MobX and navigation unchanged). Add a showcase screen. Collect the "UI contract" sections from the
  C reports into `docs/porting/UI_CONTRACTS.md` — iteration 4 agents build screens from those.
- D1 then as below, with the nav graph pointing at fresh screens (placeholders until iteration 4).
- `src/wallet/RootActivity.tsx` → app root component (`src/App.tsx` mounts it; delete the TEMPORARY smoke test):
  fonts via `fontAssets` (expo-font `useFonts`), `IvyAndroidApp` builds the AppLayer (merge every ViewModel class's
  `deps` + RootActivity/RootViewModel injections; find VMs with `grep -rl "viewModelFactory" src`) → `initAppRuntime`;
  `Intent.fromUrl(await Linking.getInitialURL())` + `Linking.addEventListener('url')`; `AppState` for onResume/onPause;
  `expo-screen-capture` (FLAG_SECURE when locked), `expo-local-authentication` for AppLockedScreen; `BackHandler`
  → `navigation.onBackPressed()`; RootScreen implementation (Linking/Share/expo-sharing/expo-store-review/
  react-native-android-widget `requestPinWidget`); ivyContext date/time pickers via `DateTimePickerAndroid.open`;
  createNewFile/openFile via expo-file-system pickers; import `TransactionReminderLogic` at startup.
- Widgets: port widget/* with react-native-android-widget (`registerWidgetTaskHandler` in `index.ts`; widget names
  AddTransactionWidget, AddTransactionWidgetCompact, WalletBalanceWidget in app.json); clicks open
  `fernwallet://add-transaction?add_transaction_type_extra=…`.
- `src/wallet/di/AppBindingsModule.ts` (fixes the last tsc error), IvyNavGraph.tsx, AppLockedScreen, migrations.
- Then drive `npx tsc --noEmit` to zero across the project; `npx expo export --platform android`.

## Agent prompt template (wave C)
Use the B-wave prompt structure (it worked well): paths (Kotlin `/home/tanvir/ivy-wallet`, TS
`/home/tanvir/ivy-wallet/fern-wallet-expo`); unit tsv `docs/porting/units/<UNIT>.tsv`; read PORTING.md (binding) +
the compose layer (src/compose/**) + runtime headers; dependencies already ported live in src/wallet/**, src/legacy/**,
src/design/**, src/frp/**, src/base/**, src/data/**, src/domain/**, src/navigation/**, src/ui/** — read their TS
exports (they're done) rather than guessing; port every file 1:1; typecheck with
`npx tsc --noEmit 2>&1 | grep -F -f <(cut -f2 docs/porting/units/<UNIT>.tsv | tail -n +2)`; don't edit outside the
unit or the runtime (report gaps); final concise report: files, deviations, runtime gaps, non-predictable exports,
remaining errors. Feature specifics: screens are `@Composable fun XScreen(screen: XScreen)` + `XViewModel`
(`static make = viewModelFactory(...)`, `static deps = viewModelDeps(...)`, used via `screenScopedViewModel(XViewModel)`).
Include the "Lessons" list verbatim.
