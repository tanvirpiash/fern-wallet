# Work item: React Native / Expo best-practices pass (2026-10-26)

User request (2026-10-26): "go over my entire app; every implementation should follow best practices of React Native
and Expo." Audit: five read-only reviews (app shell + config, design system, core platform, money feature screens,
other feature screens), APIs checked against the installed `node_modules`; the key claims re-checked by hand.
Baseline: `expo-doctor` 20/20, `expo install --check` up to date, React Compiler on (all 302 functions compile).

Each batch: fix + tests, `bun run typecheck && bun run lint && bun run format:check && bun run test`, commit, tick
the items here. Device-only checks go to STATUS "Open issues". User decisions in STATUS stay as they are.

## Batch 1 — bugs users hit

- [x] **Share after export never opens** (`core/files.ts` `createFile` → SAF `content://`; `expo-sharing` accepts
      only `file://`, the error is swallowed). Settings → Export to CSV, Backup data, Report export. Write to a
      `Paths.cache` file, copy to the picked folder, share the `file://` copy; toast when sharing fails.
- [x] **Crash on bad deep links / render errors**: no `ErrorBoundary` anywhere; `+native-intent.tsx` passes unknown
      paths through, `decodeURIComponent` unguarded; `Param` decoding throws during render (`routing.tsx:52`).
      Root `ErrorBoundary` with a way home, allow-list routes in `redirectSystemPath`, `+not-found.tsx` → `/`,
      expo-router `sitemap: false`.
- [x] **Manual CSV import imports twice on a double tap** (`csvImportStore.continueImport` stays `Idle` until the
      first progress). Guard + set `Processing` before the first await.
- [x] **Import stuck on LOADING after an unexpected error** (`useImportScreen.uploadFile`, `importFile.ts:34-35`).
- [x] **Stale "today" after the app resumes on a later day** (`staleTime: Infinity`, no AppState hook): on `active`,
      when the day changed, invalidate all queries and move a "current month" period.
- [x] **Device time zone frozen at JS start** (`ZoneId.systemDefault()` cached by `@js-joda/timezone`): read the
      zone from `expo-localization` `getCalendars()`, re-check on `active`, same path as a Time zone setting change.
- [x] **Loans don't refresh on exchange-rate changes**: add `EXCHANGE_RATES_TABLE` (and `TRANSACTIONS_TABLE` if
      read) to the loans / loan-details queries.
- [x] **Failed writes are silent** (Edit transaction / planned save, Transactions, Budgets, Categories, Loans,
      `void promise` without catch): one helper = log + toast.
- [x] **Deletes can pop two screens** (back during an awaited delete: Transactions, Loan details): closing guard.
- [x] **Wrong theme flashes after the splash** (theme loaded after `ready`): load it during start.
- [x] **Navigation bar follows the system theme, not the app's** (`expo-navigation-bar` installed, unused).

## Batch 2 — slow taps / JS thread

- [x] **Exchange-rate sync on every Main focus**: once per app start (user decision), only changed rates written.
- [x] **`Tappable` on gesture-handler `Touchable`** (native ripple + `activeScale`, no JS round trip, no reanimated
      mapper per row). Device check inside lists.
- [x] **Hidden sheets/dialogs run all hooks** (gesture handler + animated styles + a presence animation on mount):
      thin outer gate, body mounted only while shown (Edit transaction mounts ~19 overlays).
- [x] **Title suggestions**: skip when the setting is off, debounce + sequence guard, one `GROUP BY` count query.
- [x] **Search**: debounce / `useDeferredValue`, filter one cached list, no blank-query full load on open.
- [x] **Per-row queries in history building** (`findTagsByIds` per row, `findRate` per amount): batch tags, cache
      rates per load.
- [x] **Covered screens refetch on every write**: `subscribed: isFocused` for heavy screen queries.
- [x] **Main tabs remount on switch** (`FadeInView key={tab}`): keep both mounted.
- [x] **Edit transaction start**: one state update instead of three; open the amount sheet after `transitionEnd`.
- [x] **Home balance tap awaits a DB query before navigating** (`hasTransactions()`).
- [x] **IconPicker grid**: `windowSize` / batch size (no `getItemLayout`: title rows change height with the font size).
- [x] **ProgressBar animates `width`**: animate `scaleX` with `transformOrigin: 'left'`.
- [x] **Skeletons: one pulse per list**, not one endless animation per block.
- [x] **Segmented thumb slides in on mount**: set without animation on first layout.
- [x] **ReorderRow re-sends gesture config each render**: stable per-row callbacks.
- [x] **Keyboard inset**: start from `Keyboard.metrics()`, subscribe only where needed.
- [x] **Money division at 1000 digits** (`decimal.ts`): `divPrecise` (every conversion) divides at DECIMAL128 directly;
      `div` keeps 1000 digits (an exact HALF_EVEN to a scale needs them; rarely on a hot path).
- [x] **`Intl` objects rebuilt per format call** (`format.ts`, `currency.ts`): cache per language.
- [x] **SQLite WAL + `synchronous = NORMAL`** at open.

## Batch 3 — big files off the JS thread

- [x] Backup / restore / CSV import / export: async `File.bytes()` / `write()`, yield between phases and every N rows,
      parse the backup JSON once (no text-level id remapping).
- [x] Drive upload / download: async `bytes()` / `write()` (the global `fetch` is `expo/fetch`, which sends binary
      bodies natively — no base64; native `File.upload` not needed).
- [x] Settings → Export to CSV: progress dialog + busy guard.
- [x] Backup reads in one transaction (consistent snapshot).
- [x] `clearCacheDir` deletes only our own temp files.

## Batch 4 — accessibility

- [x] Row labels that hide content (`ListRow`, PeriodChooser rows, `TransactionRow`, account/category/loan cards).
- [x] Duplicate focus stops (`SwitchRow`, AccountEditSheet include row).
- [x] `DueSectionHeader` → `expanded`; scrim role; `header` role on titles; swatch labels; `TextField` label link;
      exchange-rate reset button outside its row.

## Batch 5 — config, deps, CI, types

- [x] (Corrected 2026-10-27: `DETECT_SCREEN_CAPTURE` must not be blocked — expo-screen-capture registers a screen
      capture callback when its module is created on Android 14+, which throws without it: v1.6.1 crashed at start.)
      `blockedPermissions`: storage / media permissions (Expo template, expo-file-system, expo-screen-capture) and
      `DETECT_SCREEN_CAPTURE` (only `preventScreenCaptureAsync` is used) blocked; the `permissions` list removed (every
      entry came from a module: notifications, local-authentication, haptics, WorkManager, the template).
      **`USE_FINGERPRINT` kept:** minSdk is 28, and androidx.biometric checks / falls back to `FingerprintManager` on
      Android 9, which needs it (a normal install-time permission, no prompt).
- [x] Unused deps removed: `expo-clipboard`, `expo-intent-launcher`, `expo-web-browser` (+ its plugin entry),
      `react-dom` (only optional web peers want it); `expo-status-bar` plugin entry without props (a no-op) removed;
      test stubs for intent-launcher / store-review removed.
- [x] `withFernAndroid.js`: every signing rewrite throws when its pattern doesn't match (checked against the SDK 58
      template); CI checks the APK certificate SHA-1 (release key, or the debug key without secrets) and that no
      blocked permission is requested.
- [x] CI: `expo-doctor` + `expo install --check` in the checks job; every action pinned to a commit SHA (version in a
      comment).
- [x] Typed routes → `test/routeFiles.test.ts` (every route has its file and vice versa, argument routes read
      `useScreen()`, the root layout lists every screen so none escapes the gates; typed routes' types only exist
      after `expo start`); `noUncheckedIndexedAccess` on (133 sites); `lib: ["ESNext"]` (no DOM types: the
      Drive upload uses fflate's `strToU8`, RN's own `BodyInit_`).
- [x] `.value` → `.get()/.set()` (the last ones, `overlays.tsx`); convention in `docs/EXPO_NATIVE.md`.
- [x] Drive auto-backup comments fixed: expo-background-task waits only for network (no battery constraint) and
      ignores the result (no retry before the next daily run).
- [x] Reminder refresh runs in the same network-constrained worker → STATUS open issue.
- [x] SAF folder grants: the folder picker opens in the last picked folder (`PrefKey.lastExportFolder`, not backed
      up), so re-picking it reuses one grant (expo-file-system has no API to release a grant).
- [x] Drive consent asked once per tap: an account that signs in without the Drive scope is signed out (the old
      recursion re-opened the UI until cancelled, or looped without UI — the test worker crashed on the old code).

## User decisions (2026-10-26) — in batch 1

- [x] **Recents thumbnail**: `FLAG_SECURE` on the whole time the app lock is enabled (set at start / on enable,
      cleared on disable); screenshots are blocked while the lock is on. Replaces the async set on blur.
- [x] **Cover on leave**: with the lock enabled, a plain cover (leaf logo) is drawn as soon as the app goes to the
      background; on return it becomes the lock screen or disappears.
- [x] **Restore keeps this phone's lock setting**: a backup's `lockApp` is not restored (turning the lock on stays in
      Settings, with its confirmation).
