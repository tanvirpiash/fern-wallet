# Port status — single source of truth

> **After a context compaction / new session: read this file first, then continue from "Next steps".**
> Update this file after every event (agent finished, decision made, issue found).

Kotlin source: `/home/tanvir/ivy-wallet` (read-only reference) · Expo app: **`/home/tanvir/ivy-wallet/fern-wallet-expo`**
(moved inside the Kotlin project at the user's request; scripts default the Kotlin root to `..` and skip `fern-wallet-expo`).
Conventions: `docs/porting/PORTING.md` · File map: `docs/porting/PKGMAP.tsv` · Work units: `docs/porting/units/*.tsv`

## User decisions (fixed)
- 1:1 ("line to line") port; Expo project lives in `ivy-wallet/fern-wallet-expo`; Kotlin code kept as reference.
- Same SQLite schema + backup format; package `com.fernwallet.app`; DB opened in Room's `databases/` dir.
- Android only. Widgets + Google Drive backup + biometric lock included; no Crashlytics.
- Latest everything: Expo SDK 58, RN 0.88, React 19.3, TS 6 (SDK-pinned), Hermes V1.
- **Effect v4 used fully** (DI, async, errors, Stream, Schema). expo-sqlite (PGlite declined: not RN-supported, breaks schema compat).
- Debug builds: applicationId suffix `.expo` by default (side-by-side, separate data); `FERN_DEBUG_SUFFIX=.debug` replaces the Kotlin debug build.
- Work is iterative: one lead context window per iteration, checkpoint in this file at the end of each.
- Commits: the Expo project has its own git repo (`fern-wallet-expo/.git`, branch master); commit at every iteration checkpoint.

## Iterations
| # | Scope | Exit checkpoint | State |
|---|---|---|---|
| 1 | Foundation runtime + waves A (foundations) and B (legacy) | all A/B reports logged, gaps fixed, tsc count recorded | ✅ **done** — tsc: 1 error (expected, D1), vitest 13/13 |
| 2 | Wave C (9 feature units) | all C reports logged, gaps fixed, tsc count recorded | ⏳ **next** |
| 3 | D1 app shell + widgets + whole-project typecheck to zero errors | `npx tsc --noEmit` clean, `expo export` builds | ⏳ |
| 4 | Wave E: Kotlin unit tests (67 files + 7 model-testing fixtures) → vitest; fix port bugs they expose | vitest green | ⏳ |
| 5 | Verification & polish: prebuild, CI APK, prettier, README | APK artifact from CI | ⏳ |

### How to start the next iteration (for the user)
Start a **new Claude Code session** (or `/clear` in this one) and send:

> Continue the Expo port. Read /home/tanvir/ivy-wallet/fern-wallet-expo/docs/porting/STATUS.md and run the next iteration.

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
| C1-import-data | 25 / 3669 | ⏳ | uses `rootScreen()`, CSV import (B1 CSVImporter) |
| C2-onboarding-disclaimer | 23 / 3358 | ⏳ | |
| C3-loans-balance | 20 / 3250 | ⏳ | **DisplayLoan must attach Reorderable methods** |
| C4-home-main-accounts | 18 / 4288 | ⏳ | HomeTab swipe listener: pass `undefined` for skipped positional callbacks |
| C5-reports-piechart | 15 / 4182 | ⏳ | piechart = Canvas/DrawScope |
| C6-planned-transactions | 16 / 4245 | ⏳ | |
| C7-edit-categories-budgets | 17 / 4268 | ⏳ | **CategoryData, DisplayBudget must attach Reorderable methods** |
| C8-settings-drive-rates | 22 / 3826 | ⏳ | uses `rootScreen()`; Drive = @react-native-google-signin + fetch (needs OAuth client for the new package — report what's needed) |
| C9-small-features | 39 / 2584 | ⏳ | |
| D1-app-widgets | 17 / 1790 | ⏳ lead (iteration 3) | see Iteration 3 plan below |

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
- `rootScreen()` has no real provider yet → D1 must provide a `LocalRootScreen`-style accessor implementing `RootScreen` (openUrlInBrowser, shareCSVFile, shareZipFile, pinWidget, reviewIvyWallet, …).
- Box can't align multiple roots emitted by a component child without a full-size wrapper (B5/EditBottomSheet used measured offsets). Consider `pointerEvents='box-none'` support in ModifiedView later.
- No `Modifier.layout {}`; approximations marked `NOTE(port)` (B3/B4/B5).
- `DecimalFormat(-0.0)` → now prints `-0.00` like Java (FIXED). `KeyboardActions.onAny` (ADDED). `OutlinedIconButton.shape` + `IconButtonDefaults.outlinedIconButtonBorder` + `BorderStroke.copy` (ADDED).
- `@ivy/java/time` lacks ISO_DATE_TIME/ISO_OFFSET_DATE_TIME/ISO_ZONED_DATE_TIME/RFC_1123 (B1 imports from js-joda; RFC_1123 dropped) and AM/PM (`a`) parsing → check with CSV tests in iteration 4.
- `KSerializerImpl.encodeToString` prints JS numbers (backup has its own exact encoder); `Field.map(valueSpec)` missing (local serializer in ExchangeRatesResponse); Charset/UTF-16 + HttpClient live in data files — could move to runtime.
- `ComposeViewModelTest.runTest` = TODO() (no headless renderer) → iteration 4 (consider @testing-library/react-native).
- shared/data/model-testing (7 Kotest `Arb*` files) unassigned → iteration 4 (fast-check).
- colorToHSV duplicated in design + theme; MutableInteractionSource placeholder type in @ivy/design/utils/Compose — dedupe later.
- drawColoredShadow approximated with `shadow` (no custom offsets/blur).

## Next steps — Iteration 2 (wave C)
1. Launch the 9 C agents (C1–C9) in parallel with the prompt template below + the unit's notes from the Units table +
   the "Lessons" list. (Optionally split into two batches if worried about rate limits.)
2. As each finishes: log its report concisely in the Units table / Open issues, fix runtime gaps, apply
   `overlayComposable` if a unit missed it.
3. When all 9 are done: full `npx tsc --noEmit` (record count), `npx vitest run`, update this file → iteration 2 ✅,
   write iteration-3 first action, tell the user how to start iteration 3.

## Iteration 3 plan (lead, D1 + integration)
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
