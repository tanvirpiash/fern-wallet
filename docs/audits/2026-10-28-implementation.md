# Implementation audit — 2026-10-28

Second pass after [the 2026-10-27 audit](2026-10-27-implementation.md). Audit only; no implementation changed.

## Scope and method

Gates: typecheck, lint, format check, the full test suite, the dead-file scan, `expo-doctor`, `expo install --check`.
Manual review against `AGENTS.md`, `docs/EXPO_NATIVE.md` and the user decisions in `docs/STATUS.md`, with the Kotlin
checkout used for what a feature does: the database layer (serialization, transactions, read isolation,
`executeMany`), query invalidation and the read cache, `Money` / `MoneySum` / exchange / currency decimals / amount
formatting, periods and start day of month, transactions and the editor, loans, planned payments (generator,
pay / skip), balances, account deletion, budgets, CSV import, backup restore, Drive backup, reminders, startup, app
lock, deep links, the date / time dialogs (`@expo/ui` 58 types), the keypad, every screen query's table list, app.json
and CI. Each finding below was reproduced with a probe test or traced end to end in the code. Not a device test, and
not a line-by-line certification of all 72k lines (screens' layout code was sampled, not read in full).

## Gates

| Check | Result |
| --- | --- |
| `bun run typecheck`, `bun run lint`, `bun run format:check` | pass |
| `bun run test` | 1,617 / 1,617 pass (146 files) |
| `bun scripts/dead-files.mjs` | 0 dead, 0 test-only |
| `bunx expo-doctor` | **fails** (finding 4) |
| `bunx expo install --check` | **fails** (finding 4) |
| Probes of the 2026-10-27 findings | all 6 still reproduce (nothing fixed yet) |

## New findings

### 1. High — a failed backup restore commits rows after its ROLLBACK

Locations: `src/features/backup/logic/backup.ts:398-416` (`insertData`), `src/core/db/database.ts:188-206`
(`rawExecuteMany`) and `:406-411` (handle `executeMany`).

`insertData` runs table writes in parallel inside the restore's transaction (`Promise.all` of `saveMany` calls). When
one fails, the transaction rolls back immediately while the others are still writing. `rawExecuteMany` writes in
chunks of up to 900 parameters and checks only once, before the first chunk, that the transaction is still open. The
chunks still queued then run after ROLLBACK, in autocommit, and are committed.

Reproduced: a restore with 1 loan and 500 loan records, with the loan insert failing (SQLite trigger,
"disk I/O error"; native calls made asynchronous as on the device). The restore rejected, as it should, but **419 loan
records of it were committed afterwards**, pointing at a loan that doesn't exist. Any failure in one of the parallel
groups does the same (accounts / budgets / categories; loans / records; planned rules / settings / tags /
associations).

Fix: run the writes one after another inside a transaction (no `Promise.all` on a `tx`). In the database layer, check
that the transaction is still open before every chunk / statement, and have `runTransaction` wait for its own
statements still in flight before COMMIT / ROLLBACK, so no caller can reintroduce this.

### 2. Medium — CSV import reports rows it dropped as imported

Location: `src/features/import/logic/importStore.ts:115-122` (`saveTransactions`), counted in
`src/features/import/logic/csvImporter.ts:198-205`.

A mapped row the repository rules reject on save (a transfer to the same account, a transfer whose destination name
is blank) is "skipped silently", but it is still counted in `transactionsImported` and isn't listed in `failedRows`.

Reproduced with the original app's CSV format: 3 rows (1 expense, 1 transfer Cash → Cash, 1 transfer without a
destination). The result was "3 imported, 0 failed", but only 1 transaction was stored.

Fix: check the repository rules while mapping a row (`toRepositoryForm` with the import's accounts); a rejected row
goes to `failedRows`, and the count is the rows actually written.

### 3. Medium — reads can see a transaction's uncommitted (even rolled-back) rows

Location: `src/core/db/database.ts:372-380` (`afterTransactions`).

An `appDb` read waits only for a transaction that is already running when the read starts. expo-sqlite's
`getAllAsync` / `getFirstAsync` are four awaited native calls (prepare, execute, step, finalize;
`node_modules/expo-sqlite/src/SQLiteDatabase.ts:473`), and Expo documents that a shared-connection transaction "can be
interrupted by other async queries". A transaction that starts between a read's prepare and its execute runs BEGIN and
its writes first, and the read then sees them. The test stub runs each call atomically, so the suite can't catch this.

Reproduced (the stub given the real call order): a read issued just before a transaction that inserts a row and then
rolls back returned that row, which never existed.

Impact is limited: after the transaction its tables are announced, `cachedRead` misses, and an overlapping fetch is
marked stale, so screens correct themselves. It contradicts the guarantee in `docs/EXPO_NATIVE.md` ("no read sees its
uncommitted rows"), though, and code that reads outside a transaction and then acts on the result can act on rows
that are never committed.

Fix: make the read gate cover the whole read. Count in-flight `appDb` reads and have `runTransaction` wait for them
before BEGIN (reads still wait for a running transaction). Give the test stub the same asynchronous call order so a
test pins it.

### 4. Medium (release process) — `expo-doctor` fails, so the next CI run fails

`bunx expo-doctor` reports 5 packages a patch behind SDK 58: `@expo/ui` 58.0.23 → ~58.0.24, `expo` 58.0.19 →
~58.0.20, `expo-dev-client` 58.0.15 → ~58.0.16, `expo-file-system` 58.0.11 → ~58.0.12, `expo-router` 58.0.26 →
~58.0.27. `expo install --check` fails the same way. The CI `checks` job runs both (`.github/workflows/ci.yml`), so the
next push or tag fails before any APK is built. Nothing in the code is wrong; the SDK's expected versions moved.

Fix: `bunx expo install --fix`, then `bun install --frozen-lockfile` and the gates; commit `package.json` + `bun.lock`.

### 5. Low — failed user actions often say nothing

`docs/EXPO_NATIVE.md` says actions run through `runAction` (logged and shown). These only log a failure, so the tap
seems to do nothing:

- Report: pay / get, skip, skip all (`useReportScreen.ts:251-253`). (Correction during the fixes: Home's actions
  already show their failures — its `logFailure` is `actionFailed`.)
- Settings: set currency, name, theme, app lock, delete all data (`useSettingsScreen.ts:90-105`). CSV export and backup
  already show their own error.
- Main and onboarding: create account / category, edit account / category (`useMainScreen.ts:48`,
  `useOnboardingScreen.ts:211-222`); the accounts reorder (`useAccountsTab.ts:49`).
- Import and CSV import: an unexpected failure ends on an empty result ("0 imported") with no error, which looks like
  an empty file (`useImportScreen.ts:59-64`, `useCsvScreen.ts:117`).

Fix: `runAction(…)` for each (the hooks' `logFailure` becomes `actionFailed`); the import result gets an error state.

### 6. Low — default currency missing for many regions

Location: `src/core/money/currency.ts:105-190` (`REGION_CURRENCY`), used by onboarding's suggested currency.

About 90 regions are listed by hand; every other region (e.g. ET, KZ, DO, VE, LB, UZ) suggests USD. Kotlin used
`Currency.getInstance(locale)`, which covers every region. `expo-localization`'s `getLocales()[0].currencyCode` gives
the region's currency directly (prefer Expo's own implementation).

## Checked and found correct

- `MoneySum` fast path (exact: every float step guarded by `isSafeInteger`; same scale as `Money.of`), `exactSum`,
  HALF_EVEN / `divPrecise`, no "-0.00", crypto display trimming; ISO 4217 minor units (17 × 0, 7 × 3, CLF / UYW 4).
- Periods with start day 29 / 30 / 31 in leap and non-leap Februaries: contiguous, no gaps or overlaps;
  `currentMonthPeriod` on clamped days.
- Planned payments generator (slots from the start date, month-end clamping, DST, paid / skipped matching); planned
  transfers blocked in the editor with a message.
- Balances (transfers counted once per side, rejected rows left out), account deletion (atomic, transfers detached,
  loans moved; orphan loan records already filtered), budgets don't widen when an account is deleted.
- Every screen query's `meta.tables` matches the tables its loader reads.
- Exchange conversion formulas and the missing-rate rule; the keypad (decimal arithmetic, HALF_UP results, "=" rules).
- App lock gate (first frame covered, accessibility hidden, overlays suppressed, prompts don't loop), deep-link
  allow-list, startup order, reminders (serialized, app zone, permission once), Drive token retry / retention /
  silent authorize on disconnect.
- Date / time dialogs' props match `@expo/ui` 58's types; day / time encoding is zone-safe.
- CI: actions pinned to SHAs, APK signature and permission checks, version stamped from the tag.

## Probes

Local, gitignored: `scripts/tmp/audit-2026-10-28/` (`restore.test.ts` finding 1, `csvcount.test.ts` finding 2,
`db.test.ts` finding 3). They assert the current, wrong behavior. Run:
`bunx vitest run --config scripts/tmp/audit-2026-10-28/vitest.config.mts scripts/tmp/audit-2026-10-28/`.

## Recommended order

1. Finding 1 together with the 2026-10-27 findings 1–3: all are about the money data a write leaves behind; fixing the
   database layer's transaction rules (finding 1 and 3) first gives the others a safe base.
2. Finding 4 before the next push (CI).
3. Finding 2, then the 2026-10-27 findings 4–6, then findings 5–6.

Each fix needs a regression test asserting the correct behavior (the probes assert the bug).

## Fixes (2026-10-28, not committed)

All twelve findings (this report's 1–6 and the 2026-10-27 report's 1–6) are fixed. Each has a regression test that
failed on the old code and passes now; every audit probe (they assert the bugs) now fails. Gates: typecheck, lint,
format, 1,643 tests, 0 dead files, `expo-doctor` 20/20, `expo install --check` clean.

| Finding | Fix | Test |
| --- | --- | --- |
| This 1 — failed restore commits rows | The handle tracks its statements; COMMIT / ROLLBACK waits for them; open checked before every `executeMany` chunk; restore writes one after the other | `database.test.ts`, `backup.edge.test.ts` (device timing) |
| This 3 — reads see uncommitted rows | A transaction begins once the `appDb` reads under way are done | `database.test.ts`; `simulateNativeCalls()` in `test/db/inMemoryDb.ts` |
| 10-27 1 — loan writes swallow errors | Failures propagate; an invalid edit writes nothing; `removeLoan` rejects (screen stays open, toast) | `loanWrites.failures.test.ts`, `loanWrites.test.ts`, `atomicWrites.test.ts` |
| 10-27 2 — editor commits loan sync separately | `saveEditedTransaction`: loan / record, transaction and tags in one transaction; loan sync works on the handle | `saveEditedTransaction.test.ts`; loan-sync snapshots (only callback values gone) |
| This 4 — expo-doctor | `bunx expo install --fix` (5 patch updates) | `expo-doctor`, `expo install --check` |
| This 2 — CSV dropped rows counted | Repository rules applied after mapping; rejected rows are failed rows; count = rows written | `csvImporter.test.ts`; golden `original-app-v1.csv` (row 10, a self-transfer) |
| 10-27 3 — name-only account merge | Backup and CSV accounts merge by name and currency; another currency is an account of its own | `backup.edge.test.ts`, `csvImporter.test.ts`; goldens `import-lenient-merge`, `import-android-450-150-zip-merge`, 3 CSV apps |
| 10-27 4 — report amount filter currency | `ReportQuery.accounts` removed; the filter reads every account's currency | `report.test.ts` (screen = export) |
| 10-27 5 — Drive pagination | `listFiles` follows `nextPageToken` (a repeated token stops) | `googleDriveApi.test.ts`, `driveBackup.edge.test.ts` |
| 10-27 6 — dialogs ignore the lock | The host is inside `AppLockGate` and hidden while overlays are (`useOverlaysHidden`); it comes back after unlocking | `pickers.test.tsx`, `AppLockGate.test.tsx` |
| This 5 — silent failures | User actions use `actionFailed` / `runAction`; a failed import rejects and is shown | `csvImporter.test.ts` (import contract) |
| This 6 — default currency | expo-localization's `currencyCode` (Android `Currency.getInstance(locale)`), then the table, then USD | `currency.test.ts` |

Golden / snapshot changes, each the bug's own output: the CSV and backup goldens where an account of another currency
had been merged by name (now its own account, its rows follow it), `original-app-v1.csv` row 10 (now a failed row),
the loan-sync snapshots (the removed start / end callbacks; every recorded data change identical).

Cleanup after the fixes: the never-throwing `importBackup` (only tests used it) is gone; the rejecting variant is now
`importBackup` (was `importBackupOrThrow`). The 28 backup goldens of invalid files record `"rejected": true` in place
of the zero-count result; their progress steps and data snapshots are byte-identical (checked by script), the other
14 goldens unchanged.

Still for a device: the dialog under the lock screen (native windows), the failure toasts, the suggested currency.

