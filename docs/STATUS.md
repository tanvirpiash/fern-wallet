# Fern Wallet status — single source of truth

> **New session / after a context compaction: read this file first, then continue from "Next steps".**
> Update it after every event (decision made, issue found, release). The porting log up to 2026-10-26 (iterations
> 1–9, every earlier decision in its original wording) is archived unchanged in `docs/history/`.

Expo app: **`/home/tanvir/fern-wallet`** (git `master`, remote `origin` = `git@github.com:tanvirahmed-apex/fern-expo.git`,
private) · Kotlin functional reference: `kotlin-reference/` (untracked symlink to the read-only checkout, see `AGENTS.md`) · Conventions:
`docs/EXPO_NATIVE.md` · UI: `docs/DESIGN.md`, `docs/COMPONENTS.md`.

## Current state (2026-10-28)

- **v1.8.1** (2026-10-28) is the latest release (`package.json` and `app.json` version 1.8.1; tag `v1.8.1`; CI builds
  the APK and publishes the GitHub Release): v1.8.0 with the earlier bottom navigation back (user: the earlier one was
  good). Install it fresh; nothing of it is checked on a device yet.
- **v1.8.0** (2026-10-28): v1.7.2 + the fixes of the 2026-10-27 / 2026-10-28 implementation audits (12, each with
  a test), Advanced features' switches, a Report filter period no longer becomes Home's, Balance's start day, the pie
  chart keeps its order when a category is highlighted, the press ripple takes the pressed thing's shape, the new
  bottom navigation (dark bar, "+" in a notch), a correct ÷ on the amount keypad, Expo SDK 58 patch updates. Install
  it fresh; nothing of it is checked on a device yet.
- **v1.7.2** (2026-10-27):
  v1.7.1 with Fern's own React Native components back (Expo UI only for the date / time pickers; below). Install it
  fresh; nothing of it is checked on a device yet.
- **v1.7.1** (2026-10-27):
  v1.7.0 + the fixes after its first device run (below). Install it fresh like v1.7.0; nothing of it is checked on a
  device yet.
- **v1.7.0** (2026-10-27):
  the start crash of v1.6.1 on Android 14+ fixed (`DETECT_SCREEN_CAPTURE` no longer blocked), performance batches 1–4,
  minimum Android 14, Expo UI everywhere (Material 3 Compose views, Expo UI date / time pickers), `expo-image`,
  `expo-linking`. Install it fresh (no upgrade path from older Fern versions; uninstall first, then import a backup).
  Nothing of it is checked on a device yet: see Open issues. v1.4.1 is the last release checked on a device; v1.6.1
  doesn't open on Android 14+.

- **After the first device run of v1.7.0 (2026-10-27, released as v1.7.1):** no tap registered
  on the onboarding path screen. Fixed at the cause, then the whole v1.5.1..v1.7.0 change audited (Compose ↔ React
  Native interop, gesture-handler, Android config, the performance batches' data paths) and every confirmed finding
  fixed with a test:
  - Touches: no React Native content in a Compose tap area (glyphs drawn by Compose from generated drawables,
    `bun scripts/gen-glyphs.mjs`; Card and ListRow React Native again; chip dots in Compose) and no Compose control
    inside a React Native press (Pay / Skip, the rate override's ×, card buttons / chips beside the press; `Card`
    `actions`); guards `composeTouch.test.tsx`, `test/pressableNesting.test.ts`, `useOutsideTappable`.
  - Label-only chips aren't buttons; Material colors never from the wallpaper (seeded, no surface tint); icon buttons
    touch 48 dp; TalkBack long press on rows / cards; Dialog content has a gesture-handler root; the reorder sheet
    doesn't move with a row's drag (`Sheet draggable`); a digits-only field no longer shows a rejected character.
  - Data: a shared balance read joined after a write includes it (`readSettled`), a fetch that overlapped a write is
    stale afterwards (prefetches, first loads); balances count a transaction dated later today once its time comes;
    rates sync for a restored backup's base currency; a busy CSV import no longer trips the transaction watchdog; a
    hidden screen keeps its data when its query was collected.
  - CI / tests: the APK must keep every permission the libraries use at runtime; blocking a permission a library
    declares needs a reviewed reason (`test/permissions.test.ts`).
- **`master` after v1.7.1: the Expo UI components are undone (user decision 2026-10-27)** — the design system is
  Fern's React Native views again (`src/fern/ui/**` as before Expo UI part 1, the look of v1.5.x / v1.6.x); only the
  date / time picker dialogs stay Expo UI's (through `MaterialHost`: palette seeded from Fern, no surface tint). With
  it the Compose-only fixes of v1.7.1 are gone (generated glyphs, Card `actions`, label chips, the touch guards);
  kept: the data fixes, the permission guard, TalkBack long press on `Tappable`, and new: a dialog's `Modal` has its
  own gesture-handler root (its buttons got no tap without it; `overlays.test.tsx`). Released as v1.7.2.
- Performance work: `docs/work-items/performance.md` (batches 1–4 done); Expo UI migration:
  `docs/work-items/expo-ui.md` (done, then the UI part undone).
- **No upgrade path (batch 4, user decision 2026-10-26):** a new install creates the database; a database of another
  version fails the start with a reinstall message; the old file name / settings names / Room bookkeeping / migrations
  are gone. Install the next release fresh (uninstall first), then import a backup.
- **Fern everywhere done (2026-10-26):** no name of the original app in tracked names or contents outside the allowlist in
  `test/naming.test.ts` (the test fails on anything new). One-time moves on the first start after the update, each
  tested for interruption: database file → `fernwallet.db` (`src/core/db/databaseFileMove.ts`, SQLite copy +
  fsync + check, then the old file is deleted; a failed move keeps using the old file and retries), settings items →
  `prefs:fern_wallet_prefs:*` / `datastore:fern_wallet_datastore_v1` (`src/core/storage/storageKeyMove.ts`).
  Exported files are `FernWalletBackup_*.zip`, `FernWalletExport_*.csv`, `FernWalletReport-*.csv`; Drive keeps
  counting (10 kept, by creation time) and restoring backups with the old names. Import alias `@fern/*`. The icon
  picker's first section is "Classic". The debug keystore password changed (same certificate, same SHA-1).
  Plan and decisions: `docs/history/work-items/fern-naming.md`.

## User decisions (fixed)

- **No backward compatibility for now (user, 2026-10-26):** upgrades from older Fern versions need not work (the
  user uninstalls, then installs the new version); schema, stored settings and migrations may change freely. What must
  keep working: importing the original app's data (backup and CSV, Import screen). The user will say when upgrades matter again.
- **Fern naming (user, 2026-10-26):** the other app's name appears only as the Import screen's source label
  (`ImportType.ORIGINAL_APP`, its Play id); its logo was removed (user, 2026-10-26: no old logo kept; the entry shows a
  neutral wallet glyph); the project lives in `/home/tanvir/fern-wallet`; the porting history is
  archived as-is in `docs/history/`. Only the Expo app matters for data compatibility: renaming the database file
  is fine even though the Kotlin build can't open it any more.
- **Device builds come from GitHub Releases only (user, 2026-10-26):** the user installs only the release APKs, never
  CI artifacts or local builds; a device check of a change happens after it is released.
- **Scope (user, 2026-10-26):** work only inside this folder and `kotlin-reference/`; temporary files in `scripts/tmp/`.
- **Expo's own implementations (user, 2026-10-27):** whatever can move to an Expo module does (expo-image,
  expo-linking). **Not the UI components (user, 2026-10-27, after v1.7.1):** they stay Fern's React Native views
  ("without Expo UI the full implementation looks very clean"); only the date / time picker dialogs are Expo UI's.
  Background: `docs/work-items/expo-ui.md`.
- **Date / time dialogs are Expo UI's (user, 2026-10-27):** Material 3 Compose `DatePickerDialog` / `TimePickerDialog`
  (`@expo/ui/jetpack-compose`, like the Kotlin app's Compose pickers), tinted with the app theme; replaces
  `@react-native-community/datetimepicker`. `pickDate` / `pickTime` unchanged for callers (a request store + the
  `DateTimeDialogs` host in the root layout); days travel as UTC midnights, times as wall-clock times in the device zone.
- **js-joda stays; time zones unpacked lazily (user, 2026-10-27):** alternatives use `Intl` for zones (slower on
  Hermes) or only know the device zone; `src/core/time/zoneRules.ts` + generated data (`scripts/gen-tzdb.mjs`).
- **Android 14+ only (user, 2026-10-27):** `minSdkVersion` 34 (`app.json`, expo-build-properties); was 28 (Android 9).
  Phones on Android 9–13 can't install or update the app. targetSdk / compileSdk stay React Native's defaults (36 / 37).
- **Release APKs are arm64-v8a only (user, 2026-10-26):** x86_64 (emulators, Chromebooks) dropped to halve the native
  build; it was only kept for the removed emulator walk.
- **No emulator walk in CI (user, 2026-10-26):** the walk job and `scripts/e2e/` are removed entirely (not even a
  manual run); a tag publishes the GitHub Release right after the APK build.
- **Kotlin is the functional reference, not the correctness reference (user, 2026-10-25):** what a feature does and
  the data formats (schema, backup JSON, CSV, `BigDecimal` money rules) follow the Kotlin app; an edge case that is
  wrong for users is a bug and gets fixed with a test even if Kotlin has it. **(user, 2026-10-26):** code written only
  to match the Kotlin implementation isn't the source of truth either: a better Expo / React way replaces it.
- **Edge-case product choices (user, 2026-10-25):** amounts with no exchange rate are left out of totals + a warning
  linking to Exchange rates (never counted 1:1); each currency shows/enters its own decimals (JPY 0, KWD 3, crypto
  its own); the calculator keypad rounds half up (conversions stay HALF_EVEN); deleting an account turns its
  transfers with other accounts into an expense/income on the other account; deleting an account with loans first
  asks where to move them; CSV export writes each currency's decimals and the DST fall-back hour with its UTC offset.
- **Exchange rates sync (user, 2026-10-26):** once per app start (Main), when the base currency changes in Settings /
  onboarding, and on the Exchange rates screen; no periodic re-sync; only changed rates are written.
- **Daily reminder is a plain notification (user, 2026-10-27):** an inexact alarm (no `SCHEDULE_EXACT_ALARM`, no
  "Alarms & reminders" prompt); in Doze it may come late — fine ("it will be just a notification").
- **Explicit Save in edit mode (user, 2026-10-25):** editing a transaction / planned payment keeps changes in the form
  until Save; back with unsaved changes asks "Discard changes?".
- **One time zone for every date (user, 2026-10-25):** Settings → App settings → "Time zone" (`PrefKey.timeZone`,
  IANA id; absent = device). Every instant ↔ day/time conversion uses `zone()` of `@fern/core/time/clock`; stored
  data and formats are unchanged; `loans.dateTime` is a wall clock.
- **Item icons are Lucide glyphs (user, 2026-10-25):** stored values unchanged (Kotlin names map to glyphs); extra
  icons are stored as `lucide:<glyph>`.
- **UI consistency (user, 2026-10-25):** normal-case form labels (uppercase only for section headers); delete in
  sheets = trash icon in the sheet header; extended Fabs with a label everywhere (Reports "Filter").
- **App lock (user, 2026-10-25):** turning "Lock app" on asks for the fingerprint / device credential first;
  turning it off doesn't ask; the app locks on every new start. **(user, 2026-10-26):** while the lock is on the window
  is always secure (no Recents preview, no screenshots); leaving the app draws a cover at once; restoring a backup
  keeps this phone's lock setting.
- **Expo-native architecture (user, 2026-10-20):** plain TypeScript modules, expo-sqlite, TanStack Query, zustand,
  Expo Router — no emulation of Kotlin/Android structures. **Fresh UI (2026-10-19):** every screen designed new
  (`src/fern`), never copied from a Kotlin layout.
- **Platform and scope:** Android only; package `com.fernwallet.app` (debug `.expo`, `FERN_DEBUG_SUFFIX` to change);
  database in Room's `databases/` directory; Google Drive backup + biometric lock; no Crashlytics/analytics; no
  home-screen widgets (2026-10-20); no poll/Firestore; English only (`src/core/i18n/en.ts`, every currency still
  selectable); no links to the original app's sites, share or rate (2026-10-19); logo = the leaf `BrandMark`; app icon, splash and notification icon are the same Lucide leaf
  (`scripts/gen-app-icon.mjs`, 2026-10-26).
- **React Compiler on (user, 2026-10-26):** `app.json` `experiments.reactCompiler`; every component and hook in `src/`
  must compile (`test/reactCompiler.test.ts`; unsupported code such as `finally` goes in a plain function outside).
- **Tooling:** Expo SDK 58, RN 0.88, React 19.3, Hermes V1, TypeScript 7; oxlint + oxfmt; vitest; **bun only**
  (never npm/npx); no LICENSE file (private repo).

## Drive OAuth (reference)

Google Cloud project **Fern Wallet** (`fern-wallet-512111`, account tanvir.apexdmit@gmail.com): Drive API, scope
`drive.appdata`, consent screen in production; home page + privacy policy on GitHub Pages
(`tanvirahmed-apex/fern-wallet-site`). Android clients: `com.fernwallet.app.expo` + debug SHA-1
`96:27:30:45:…:96:99` (`credentials/debug.jks`), and `com.fernwallet.app` + release SHA-1
`87:D0:BF:D7:7F:C5:EE:BC:49:FB:D3:97:BD:A2:93:20:E2:CB:15:C5`. Debug-key pre-release builds of `com.fernwallet.app`
can't sign in (no client for that pair). `DEVELOPER_ERROR` = unregistered package/SHA-1.

## Open issues

- Not checked on a device yet (audit fixes 2026-10-28, uncommitted): a date / time dialog open when the app locks
  disappears under the lock screen and comes back after unlocking; failed actions show "That didn't work" (Settings,
  Report pay / skip, onboarding, account reorder, Import / CSV import); the suggested currency in onboarding is the
  phone region's (e.g. a region the old table missed).
- Not checked with TalkBack yet (best-practices batch 4): rows and cards read their whole content (no title-only
  labels; amounts inside them are read as part of the row), switch rows are one switch, field labels are linked to the
  inputs, titles are headers, swatches say a color name, the exchange-rate reset is its own element.
- Not checked on a device yet (best-practices batch 3): a big backup / restore / CSV import / export keeps the screen
  responsive (progress moves); Settings → Export to CSV shows the progress dialog.
- Not checked on a device yet (best-practices batch 2): `Tappable` on gesture-handler's `Touchable` (native ripple and
  press-scale; a scroll that takes over the touch must cancel the press in every list); the amount sheet opening after
  Edit transaction's slide; both Main tabs kept mounted; the database in WAL mode.
- Not checked on a device yet (best-practices batch 1): the share sheet after Export to CSV / Backup data / report
  export (cache copy of the picked-folder file); the navigation bar following the app theme; the away cover and the
  always-secure window with the lock on; a screen's error view (`ScreenError`).
- Not checked on a device yet (Expo UI pickers; needs the native rebuild): the date dialog opens on the right day and
  answers the tapped day, the time dialog on the right time (12/24 h from the device), both in the app's colors (light,
  dark, AMOLED), above an open sheet; cancel changes nothing; the transaction, planned payment, loan and period
  pickers.
- Not checked on a device yet: the keyboard inset
  over sheets and the Edit transaction screen; Drive auto-backup and reminder headless starts; shared-interval
  rescheduling of background tasks.
- Drive auto-backup can't wait for "battery not low": expo-background-task's worker has only a network constraint.
- The daily reminder refresh (`reminderRefreshTask.ts`) needs no network, but expo-background-task runs all tasks in
  one network-constrained worker: a phone that stays offline doesn't refresh (the schedule covers 14 evenings).
- Not checked on a device yet (best-practices batch 5): the APK without storage / media / screen-capture-detection
  permissions (export, backup, CSV import, app lock's secure window); the folder picker opening in the last export
  folder; Drive connect with the Drive box unticked (toast, then a fresh account chooser on the next tap).
- Not checked on a device yet (performance batches 1–2; after the next release, fresh install): the indexes created at
  open; balances cached and refreshed after a write / on resume / on a new day; settings refresh only their screens
  (Hide balance / Hide income / start day of month / transfers as income-expense / dismissing a Home card / feature
  switches each update the right screens); the daily rate sync doesn't reload Home for currencies no account uses;
  backup restore and CSV import (multi-row writes; import progress moves per 200 rows while saving); report, pie
  chart, search and long histories (same numbers, faster).
- Not checked on a device yet (performance batch 3; after the next release): lists scroll and refresh as before with
  `strictMode` + memo rows (a write updates only its row; "Today" / due colors after midnight and after a time-zone
  change); history lists keep 4 screens ahead (blank space on a very fast fling?); the category picker opens at its
  final height with many categories; picker searches with deferred filtering; Import result "Show all" with many failed
  rows; amounts in rows without shrink-to-fit (never cut, also at font scale 1.3–2.0); rows mounting during the push
  slide; ReorderSheet drag.
- Not checked on a device yet (performance batch 4; fresh install of the next release): first start creates the
  database (tables + indexes); fonts look the same (embedded, no runtime loading; needs the native rebuild); the
  splash fades in 150 ms; Home shows its data sooner (prefetched during the start); reminders still scheduled after
  the start (idle callback) and the notification prompt still once after unlocking; time zones / dates unchanged
  (lazy zone rules); item icons draw on first use; the "Time zone" sheet lists every zone. Device start trace for
  Metro `inlineRequires` and Main at `/` (left unchanged).
- EditTransaction amount area and InstructionsStep link cards use `Tappable` (Card has no `disabled` /
  `accessibilityRole`).

- Not checked on a device yet (v1.7.2, the Fern components back): every tap in sheets and dialogs (dialog
  buttons in their own gesture-handler root), nested pressables (Pay / Skip in a row, a card's buttons and chips —
  gesture-handler gives the inner one the touch), TalkBack long press on rows / cards, the date / time dialogs'
  colors with a colorful wallpaper.
- Open from the v1.7.0 audit (not changed): on Android 16 a ≥ 600 dp screen ignores the portrait lock (layouts not
  made for landscape); the APK is arm64-only (32-bit-only phones can't install it).

## Next steps

1. Device check of v1.8.1 on a fresh install (the user installs the release APK): importing a backup / CSV of the original app, every "Not checked on a device yet" item under Open issues.
2. Walk the older open device checks above.

Measuring (all local, gitignored): `scripts/tmp/startup-bench/` (cold start: `modules` / `start` / `icons` /
`homeload` benches with `--config scripts/tmp/startup-bench/vitest.config.mts`, `tz*.mjs` under `node --jitless`,
`bundle-share.mjs <export dir>` after `bunx expo export --platform android --dump-sourcemap`), `scripts/tmp/perfaudit/` (statements per loader, 10k rows), `scripts/tmp/perf-audit/` (50k rows,
`--jitless`; `loaders.bench.test.ts`, `import.bench.test.ts`, results in `out.txt` / `import.txt`) and
`scripts/tmp/render-bench/` (rendering: real screens compiled by the React Compiler, a FlatList copying RN 0.88's cell
memoization and windowing, counted views; `home` / `pickers` / `icons` / `importresult` / `share` benches, results in
`out.txt`; run with `--config scripts/tmp/render-bench/vitest.config.mts`) are local, gitignored harnesses; run e.g. `bunx vitest run --config scripts/tmp/perf-audit/vitest.jitless.mts --root .
scripts/tmp/perf-audit/loaders.bench.test.ts`.

## Log

- 2026-10-28: the earlier bottom navigation is back (user, after v1.8.0: "my earlier nav implementation was good"):
  `BottomNav` (light bar, Home / Accounts with labels and the green pill, the raised "+"), tokens and contrast test as
  before v1.8.0; the dark notched bar and its tokens / test removed. The shaped ripple and the ÷ fix stay. Released
  as v1.8.1.
- 2026-10-28: the ÷ on the amount keypad / in the amount looked wrong (user): Manrope's ÷ is broken in every weight —
  a composite whose lower dot is placed over the bar (Bold: bar 626–815, dots 902–1149 and 418–665 units). First the
  operators were drawn in the system font; the user objected to mixing fonts, so the font itself is fixed instead:
  `scripts/gen-fonts.mjs` writes `assets/fonts/` (the package's Manrope, the lower dot moved to the upper dot's gap
  below the bar — Bold 292–539 — box and checksums updated), embedded by `app.json`; every operator stays Manrope.
  Test `test/fonts.test.ts` (÷ symmetric in each weight, only that glyph differs from the package, checksums valid).
  Needs the native build (fonts are embedded); not checked on a device yet.
- 2026-10-28: new bottom navigation (user's design reference: a dark bar with a notched, raised bubble; user choices:
  the bubble is the fixed center "+", Home / Accounts are icons that turn green when selected, Fern theme colors): a
  floating dark bar (`navBar` tokens in light / dark / AMOLED), the "+" raised in a round notch, icon tabs with a dot,
  cross-faded on switch; swipe shortcuts unchanged. Tests `bottomNav.test.tsx`, contrast of the new tokens. Not checked
  on a device yet.
- 2026-10-28: the press ripple takes the shape of what is pressed (user): `Tappable` drew it in the foreground, which
  Android paints as a rectangle (no rounded clip) — rounded buttons, chips, fields, keypad keys and tappable cards got
  square corners. Now drawn under the content, clipped to the pressable's `borderRadius`; the name field's icon button
  is the tile itself (`ItemIcon onPress`) so the tile's fill doesn't cover it. Test `src/fern/ui/ripple.test.tsx`.
  Not checked on a device yet.
- 2026-10-28: Pie chart: a highlighted category no longer moves to the top (user: "wrong and confusing"; Kotlin's
  `onCategoryClicked` re-sorted the list, and the chart's slices with it). The list and the chart stay by amount;
  test `usePieChartScreen.test.tsx`. The other pie chart differences from Kotlin confirmed by the user.
- 2026-10-28: a period chosen in the Report filter became Home's period (user report: Home showed the report's
  "last year" after an export). The shared `PeriodChooser` stored every choice as the app-wide period (Kotlin's
  `ChoosePeriodModal` did too). Now it only hands the period to its screen; Home, an account / category, Balance and
  the Pie chart store theirs (`setSelectedPeriod`), the report filter keeps its own. Tests:
  `src/fern/components/period.test.tsx`, `test/selectedPeriod.test.tsx`.
- 2026-10-28: Advanced features' switches didn't move when tapped (user report; right after reopening the screen):
  `useFeatureFlagsScreen` subscribed to the data store but dropped the snapshot, and React Compiler memoized the
  sections it read through `isFeatureEnabled` — worked out once per mount. The sections now come from the snapshot
  (`isFeatureEnabledIn`); guard in `test/reactCompiler.test.ts` (a `useSyncExternalStore` result must be used).
  Whole-app check of the same class (every component / hook compiled like the release build; each cached call traced
  through the call graph to reads of state outside React): one more — Balance read the start day of the month through
  `useAppContext.getState()` during render (cached per mount); now a store selector. Locale reads are fixed per process
  (`englishOnly`); clock / zone reads are cached on query data or the selected period, which change after a new day /
  zone (by design); the period chooser and sheets read "today" / the window size per open. Not changed (product
  question): a new transaction's editor shows the time it opened, Save stores the time of saving.
- 2026-10-28: the 12 findings of the 2026-10-27 and 2026-10-28 implementation audits fixed, each with a test that
  failed before (`docs/audits/2026-10-28-implementation.md`, "Fixes"); not committed. Database: COMMIT / ROLLBACK
  waits for the transaction's statements still running and the handle is checked before every chunk (a failed
  restore no longer leaves rows), a transaction begins after the reads under way (`simulateNativeCalls()` in tests);
  loan flows let failures through and an invalid edit writes nothing; the editor saves a loan transaction, its tags
  and its loan in one transaction (`saveEditedTransaction`); backup / CSV accounts merge by name **and currency**
  (golden files updated: the merged amounts had changed currency); CSV rows the repository rules drop are failed rows;
  the report filter reads every account's currency; Drive lists every page; the date / time dialogs are inside the
  lock gate; user actions show failures and a failed import rejects; the default currency is the device region's;
  `bunx expo install --fix` (expo-doctor 20/20). Cleanup: one `importBackup`, which rejects an invalid file (the
  never-throwing variant only tests used is gone; 28 invalid-file goldens record `"rejected": true`).
- 2026-10-27: Expo UI components undone (user, after v1.7.1 on the device: "without Expo UI the full implementation
  looks very clean"): `src/fern/ui/**` and the screens the migration touched back to before part 1; the date / time
  pickers stay Expo UI's; a dialog's `Modal` gets its own gesture-handler root. In-app messages stay Android toasts
  (user: Expo UI snackbars not needed). **v1.7.2** tagged and pushed (user).
- 2026-10-27: v1.7.0 on the device: no tap registered on the onboarding path screen (Expo UI's `RNHostView` takes
  every touch on hosted React Native content). Fixed at the cause and the v1.5.1..v1.7.0 change audited; the
  confirmed findings fixed with tests (see Current state). **v1.7.1** tagged and pushed (user).
- 2026-10-27: **v1.7.0** tagged and pushed (user): the v1.6.1 start-crash fix, performance batches 1–4, Expo UI.
- 2026-10-27: **v1.6.1 doesn't open on Android 14+** (user report): app.json blocked `DETECT_SCREEN_CAPTURE`, but
  expo-screen-capture (app lock) calls `Activity.registerScreenCaptureCallback` when its module is created, which
  throws a SecurityException without it — at every start. Carried into master (with minSdk 34: every device). Fixed:
  the permission is no longer blocked; CI fails an APK without it; `test/permissions.test.ts`. Not confirmed with a
  device log (no phone connected).
- 2026-10-27: migrated to Expo's own implementations (user): Expo UI (Material 3 Compose) sheets, dialogs, snackbars,
  switches, spinners, buttons, chips, segmented buttons, checkboxes, radios, progress bars, text fields, top bar,
  navigation bar, cards, list rows, dividers; `expo-linking`, `expo-image`. Lucide icons stay. Pushed (no tag).
- 2026-10-27: date / time pickers switched to Expo UI's Material 3 Compose dialogs (user); the community picker
  removed. Pushed (no tag).
- 2026-10-27: performance batch 4 (cold start + legacy removal) committed, not pushed: upgrade code removed, time
  zones unpacked lazily (js-joda kept after checking the alternatives), item icons on first draw, Main without the
  backup / Drive chain, database open during bundle load + Home prefetch + deferred native calls + one theme read,
  fonts embedded, splash 150 ms, showcase out of release. Cold-start JS ≈ 335 → 78 ms (jitless), bundle 6.68 → 6.60
  MB. Next: the date-picker question, then a release when the user says.
- 2026-10-27: performance batch 3 (lists and rendering) committed, not pushed: `strictMode` on every FlatList + memo
  history rows + structural sharing with js-joda values (Home refetch with the same data 26 → 0 ms render, bar swap 9 →
  2 ms, one edit 24 → 6 ms), history windows 21 → 9 (99 → 43 rows mounted), category picker as a FlatList (100
  categories 65 → 13 ms to open), deferred picker searches, Import result as one list (Show all of 5,000 rows 879 → 6
  ms), MoneyText shrink-to-fit only where needed (user). Next: batch 4 when the user says.
- 2026-10-27: minimum Android raised to 14 (minSdk 34, user); the payment tile's pre-Android-14 branch removed.
- 2026-10-26: performance batches 1–2 pushed to `master` (no release): read cache, one-pass shared balances, indexes,
  balance bug (D2) fixed, settings / rate-sync refetch only what they affect, MoneySum, epoch-day grouping, CSV import
  3.4× faster. Next: batches 3–4 (see Next steps).

- 2026-10-26: performance audit (four reviews, measured at 10k–50k rows): `docs/work-items/performance.md`.
- 2026-10-26: v1.6.0 got no GitHub Release: the new APK certificate check expected a `Signer #1` label (the APK has
  a v3.1 block: `Signer (minSdkVersion=…)`); fixed. Release APKs built for arm64-v8a only (Gradle took 27 min for two
  ABIs). Re-released as v1.6.1.
- 2026-10-26: CI emulator walk removed entirely (job, `e2e` input, `scripts/e2e/`); it had been kept as a manual
  opt-in, which the user never wanted.
- 2026-10-26: best-practices batch 5 (config, deps, CI, types): storage / media / screen-capture-detection permissions
  blocked, the redundant `permissions` list removed (USE_FINGERPRINT kept for Android 9 biometrics); expo-clipboard,
  expo-intent-launcher, expo-web-browser, react-dom removed; signing plugin throws on a template mismatch; CI runs
  expo-doctor + install check, pins actions to SHAs, checks the APK certificate SHA-1 and blocked permissions;
  route-file test instead of typed routes; `noUncheckedIndexedAccess`; no DOM lib; shared values via get/set;
  background-task comments corrected; folder picker starts in the last export folder; Drive consent asked once.

- 2026-10-26: best-practices batch 4 (accessibility): rows / cards without title-only labels (`InTappable`: an amount
  in a row describes itself), display-only `Switch` in switch rows, `expanded` on due sections, header roles on screen /
  sheet titles, button role on scrims, color names for swatches, `accessibilityLabelledBy` on text fields, FieldRow's
  trailing control outside the row.
- 2026-10-26: best-practices batch 3 (big files): async file reads / writes everywhere (backup, restore, CSV import /
  export, Drive), the UI gets a turn between the heavy steps and every 200 rows, progress updated per whole percent,
  backup read in one transaction (consistent), restore parses the JSON once (merged ids replaced on the data: an
  upper-case id no longer creates a duplicate account — `import-lenient-merge.json` golden updated), only the picked
  file's copy is deleted (not the whole cache), CSV export with progress dialog and one export at a time.
- 2026-10-26: best-practices batch 2 (slow taps): rates sync once per start (unchanged rates not written), native
  `Touchable` for every tap, closed sheets / dialogs mount nothing heavy, title suggestions debounced + grouped queries,
  search loads once and filters in memory, history tags in one query, per-computation rate cache, covered screens and
  the hidden tab don't refetch (`useScreenQuery`), tabs stay mounted, Edit transaction loads in one update, balance tap
  without a DB read, lighter icon grid / progress bars / skeletons, DECIMAL128 conversions, cached `Intl`, WAL.
- 2026-10-26: best-practices batch 1 (`docs/work-items/best-practices.md`): share after export, error boundaries +
  allow-listed deep links, CSV double import, import stuck on LOADING, new day / device zone on resume, loans refresh
  on rate changes, failed writes shown (`runAction`), deletes can't pop two screens, theme read during start, navigation
  bar follows the app theme, app lock: always-secure window, away cover, restore keeps the lock setting.
- 2026-10-26: v1.5.1 tagged: app icon, splash and notification icon = the Lucide leaf; the original app's logo removed
  (Import screen shows a wallet glyph); React Compiler.
- 2026-10-26: React Compiler enabled (302 functions compiled, 0 skipped; guard test) as the first step on slow taps;
  next: keep both main tabs mounted, mount sheet contents only when open, trim animations (press-scale, tab fade).
- 2026-10-26: v1.5.0 tagged (Fern everywhere); the upgrade check moved after the release (Releases-only installs).
- 2026-10-26: Fern everywhere (commits `21afd9c`…): alias, identifiers, file names, stored-name moves, exported file
  names, 112 unused English texts deleted (test: every key is used), docs moved (live docs to `docs/`, history to
  `docs/history/`), naming guard test, project moved to `/home/tanvir/fern-wallet`. CI walk removed from pushes/tags.
