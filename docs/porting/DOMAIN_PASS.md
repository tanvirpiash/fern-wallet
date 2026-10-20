# Domain pass — plan and runbook (iteration 9, phases D + C)

> **Resume here after a context compaction / new session**, right after `STATUS.md`. This file is the plan; STATUS
> is the log. Update the "State" section after every event (agent launched/finished, merge, CI result).

## Goal
Every screen already runs on Expo-native hooks + TanStack Query (`src/features/**`, phase B done). What is left of the
Kotlin port is the **legacy domain layer** the features still reach through `runLegacy(...)` (`src/core/legacy.ts`):
repositories + mappers + models, the `*Act` classes, the `deprecated/` logic, `IvyWalletCtx`, the time services,
backup/CSV export. The domain pass rewrites that as plain TypeScript functions in the feature that owns it, then
phase C deletes the emulation layers. **Behaviour stays identical** — proven by equivalence tests (old vs new on the
same seeded in-memory DB) written *before* the old code is deleted.

Done = no `runLegacy`, no `src/{wallet,legacy,domain,data,base,frp,kotlin,kotlinx,java,compose,di,android,androidx}`
except the parts listed under "Keep", no `effect` / `mobx` / `mobx-react-lite` dependencies.

## State (update me)
- 2026-10-20: phase B merged; CI run 21 (`861c6d0`) 13/21; run 22 (`0ad2f85`) 5/21 — onboarding accounts step at
  opacity 0 (Reanimated `entering`), fixed by `FadeInView` and pushed; next walk verifies.
- **Running (worktrees, not merged yet):**
  - ~~D1~~ **merged** (`906519a`): `src/core/appContext.ts` (zustand: selected period, start day, theme, backup flag),
    `src/core/time/{clock,format,period,pickers}.ts` (`setClock` test seam; `pickDate`/`pickDateOfInstant`/`pickTime`);
    IvyWalletCtx/IvyContext/time services/DateTimePicker/useLegacyValue deleted; 96 files / 883 tests.
    Leftover for D4: `src/base/time/TimeConverter.ts` + `TestTimeConverter` (adapter, only ExportCsvUseCase uses it).
  - ~~D4~~ **merged** (`bfdb993`): `src/features/backup/logic/{backup,backupFormat,csvExport,textEncoding,importResult}.ts`
    — byte-identical to the old code (golden files from the old use cases in `test/resources/`, 44 import cases,
    round trip); CSV export is UTF-16+BOM like Ivy; UTF-8 backups now also import. `src/kotlinx/serialization.ts` +
    entity specs remain only for the Room adapter / legacy `.create()` (go in D2a/C). 94 files / 933 tests.
  - When an agent reports: merge (see "Merge procedure"), run gates, update this section + STATUS.
- ~~D2a~~ **merged** (`2ba864f`): plain repository functions returning table models —
  `src/features/{accounts,categories,tags}/logic/*.ts`, `src/features/transactions/logic/transactionRules.ts`
  (TransactionMapper rules + all TransactionRepository reads), `src/features/settings/logic/currency.ts`,
  `src/core/values.ts`; equivalence-tested on 4 data sets (`test/repositoryDataSets.ts`). No new code uses the old
  repositories/mappers; they remain only as thin adapters for legacy Acts/Logic (bridge `src/data/repository/
  tableModels.ts`). DataObserver/RepositoryMemo/old mappers deleted. 91 files / 941 tests.
- CI run 23 (`3521d8b`): **20/21** — only `search` failed (driver didn't open the More sheet; fixed). Everything
  through D2a pushed; check the next walk (`git fetch origin e2e-results`).
- 2026-10-20: **D2b ∥ D3 running** (worktree agents, launched from `9b1b167`). D2b owns `src/wallet/domain/action/**`
  (Acts still used by `deprecated/` stay as thin adapters); D3 owns both `deprecated/` folders, LogoutLogic,
  IvyFeatures, SharedPrefs and calls `AccountDataAct` via `runLegacy` with `// TODO(D2b)` markers. Neither deletes the
  old repositories/mappers. **After both merge (lead):** switch the TODO(D2b) spots to D2b's balance functions, delete
  the leftover Act adapters + repositories/mappers/`tableModels.ts` bridge, dead-file scan; then C.
- ~~D2b~~ **merged** (`b36f2e9`): `src/core/money/{decimal,exchange}.ts` (`Money` = Kotlin BigDecimal value+scale,
  HALF_EVEN div), `src/features/transactions/logic/{incomeExpense,history}.ts`, `src/features/accounts/logic/balance.ts`
  (acc trns/balance/income-expense, `accountsData`, `walletBalance`, `walletIncomeExpense`),
  `src/features/home/logic/dueTransactions.ts`, `src/features/categories/logic/categoryIncome.ts`; equivalence-tested
  on 5 data sets (`test/readActs.test.ts` + snapshot; new `DUE_AND_RANGES` set). All Acts deleted except
  **`AccountDataAct`** (plain adapter over `accountsData`, for `WalletAccountLogic`). 93 files / 984 tests.
  Leftovers for after D3: unused `TransactionRepository` methods (`findAll`, `findAllBetween`,
  `findAllByAccountAndBetween`, `findAllToAccountAndBetween`, `findAllDueToBetween`); `src/wallet/domain/pure/**`,
  `TrnDateDividers`, `TransactionHistoryDateDivider` (also used by `fern/components/transactions.tsx`) used only by
  D3 code. **For C:** history items are still legacy `Transaction` (BigDecimal) — UI components, `Screens.ts` and
  the reports→transactions hand-off consume it (`legacyAmount` bridges to `Money`); `decimal.test.ts` /
  `readActs.test.ts` import `@ivy/java/math`.
- CI run 24 (`9b1b167`): **21/21**.
- ~~D3~~ **merged** (`7ddb07e`): `accounts/logic/{accountCreator,walletAccount}.ts`,
  `categories/logic/{categoryCreator,categoryLogic}.ts`, `planned/logic/{plannedPayments,plannedPaymentsGenerator}.ts`,
  `loans/logic/loanTransactions.ts` (replaces `legacyBridge.ts`), `onboarding/logic/preloadData.ts`,
  `settings/logic/logout.ts`, `exchange-rates/logic/exchangeRates.ts` (ExchangeRatesLogic); IvyFeatures was already
  `features/feature-flags`. Equivalence: old vs new on identical seeds, return values + all 12 tables dumped
  (`test/tableDump.ts`, `test/sequentialUuid.ts` mocks `expo-crypto`), `plannedAndLoans(now)` data set,
  transactions-screen golden (80 cases, `test/resources/transactionsScreen/golden.json`). **Intended differences:**
  multi-row writes are atomic now (a rule with null startDate/intervalN/intervalType still throws but leaves the
  tables unchanged); loans base currency read fresh (Kotlin cached per process); `editCategory` ignores a blank name /
  drops an icon with a space instead of throwing; `payOrGet` returns the paid row (`toAmount` may be null);
  `CreateAccountData`/`CreateCategoryData.color` = ARGB int. Lead at merge: the 3 `TODO(D2b)` spots switched
  (`calculateAccountBalance` → `accountBalance`; onboarding accounts → `findAll`; category history →
  `legacyWithDateDividers(…, exchanger)` with the deprecated `convertAmount` exchange — golden still green), unused
  `legacyService` removed, 23+ dead files deleted. **No production `runLegacy` caller is left** (only tests + the
  `IvyAndroidApp` layer). 101 files / 1062 tests.
- **Next: phase C.** Production code still imports (files under `src/features|fern|app|core|navigation`):
  `legacy` 52, `base` 47, `navigation` 32 (keep), `wallet` 30, `data` 23, `kotlin` 22, `java` 20, `di` 15,
  `design` 4, `com` 4 (keep: opencsv), `compose` 2; `domain`, `kotlinx`, `frp`, `android`, `androidx`, `ui`, `R`
  0 (test-only → delete with their tests or move the tests). Dead-file scan: 0 dead, 79 test-only files (4.9k lines).
  Biggest model shift left: history items / screens still use the legacy `Transaction` (BigDecimal) — move to table
  models + `Money` (UI components, `Screens.ts` payload, reports→transactions hand-off).
- 2026-10-20: **phase C split in two sequential packages** (they'd collide on the same test files):
  **C1** (worktree agent, launched after the D3 merge): remove the Effect/Hilt runtime (`di`,
  `IvyAndroidApp`, `core/legacy.ts`), app shell `RootActivity` → root layout + `src/core/startup.ts`, free the tests
  from the old runtime (equivalence → characterization, snapshots unchanged), delete test-only legacy code
  (domain, ui, android, androidx, kotlinx, frp, R, Room port, repositories), uninstall effect/mobx if unused.
  **C2 next** (after C1 merges): production models/helpers — legacy `Transaction`/`TransactionHistoryItem`/BigDecimal →
  table models + `Money`; `base`, `legacy/{utils,data,datamodel}`, `wallet/{domain,ui}`, `data/model`,
  `tableModels.ts`, `kotlin`, `java` (except what core absorbs), `design`, compose leftovers → core/features; then
  retire PKGMAP/PORTING (archive), README.
- ~~C1~~ **merged** (`5510abb`): app shell → `src/core/startup.ts` (`startApp`/`useAppStarted`/`useAppTheme`) + root
  layout (splash until started + fonts; QueryClient → SafeArea → FernRoot → AppLockGate → `Stack.Protected`);
  `EnglishOnly` → `src/core/i18n/englishOnly.ts`. **Bug fixed by it:** after the D3 merge (`7ddb07e`, pushed as
  `a6d7feb`) nothing opened the DB on the UI start path (only the deleted Room layer did) → every screen would fail
  with "database is not open yet"; `startApp` awaits `openAppDatabase()`. Deleted 153 files / 9.8k lines: `di`,
  `domain`, `ui`, `android` (Room port, Context, Intent, Toast…), `androidx`, `frp`, `kotlinx`, `data/{db,di,dao}`,
  old repositories/mappers, `IvyAndroidApp`/`IvyAppStarter`/`RootActivity`, `core/legacy.ts`, compose runtime,
  legacy fonts. **`effect`, `mobx`, `mobx-react-lite` uninstalled.** Tests 83 files / 891 (−18 files whose only
  subject was deleted code; old-vs-new sides dropped; no snapshot/golden changed; migration tests now in
  `src/core/db/*.test.ts` via `test/db/MigrationTestHelper.ts`; in-memory DB `test/db/inMemoryDb.ts`). Shims added
  in C2-owned files: `src/data/model/exact/Result.ts`, `kEquals` plain structural equality,
  `src/compose/compositionLocal.ts`. Not kept: the unused RootActivity helpers (share app, store review, open URL) →
  `expo-store-review` now unused (still installed). Follow-up: a failed start keeps the splash forever (logged only).
- **C2** (worktree agent, from `9eb975b`) — was still reachable legacy (importers in features/fern/app/core/navigation): `legacy` 47, `base` 41,
  `kotlin` 22, `wallet` 15, `java` 15, `data` 6 (`data/model` value classes, `tableModels.ts`), `design` 3,
  `compose` 2 (`image`, `text`, `ui`, `compositionLocal` for fern lists/editSheets), `R/drawables.ts`, `com` (keep);
  22 test files import them; `test/stubs/expo-router.ts` `setFocused` unused; `scripts/dev/*.py` mention old files.
- Find agents' branches: `git branch --list 'worktree-*'`, `git worktree list`.

## Decisions (fixed)
- **Models:** the table-module models in `src/features/*/data/*.ts` are THE model layer (plain interfaces, ids =
  strings, amounts = `number`, dates = js-joda `Instant`/`LocalDateTime` as in the DB). `src/legacy/datamodel/*`,
  `src/data/model/*` (value classes `AssetCode`, `NotBlankTrimmedString`, `ColorInt`, `IconAsset`, `PositiveDouble`…),
  `src/base/legacy/Transaction` and the mappers go away. Derived UI types (history item with date dividers, account
  with balance, category amount) live next to the logic that builds them (`src/features/<f>/logic/`).
  Validation that the old value classes did (blank names, positive amounts, upper-case currency) becomes plain
  functions (`src/core/money/currency.ts` style) applied exactly where the old mapper applied it.
- **Money:** where Kotlin computed with `BigDecimal` (sums, exchange, balances), use a small decimal helper in
  `src/core/money/` on decimal.js with the same scale/HALF_EVEN rules as `src/java/math.ts` (port the parts used,
  don't keep the Java class shape). Equivalence tests compare old vs new results exactly.
- **Time:** js-joda stays; "now" and the zone come from `src/core/time` (D1) so tests can pin them.
- **No Effect, no DI** in new code: plain modules, `async`/`await`. Shared state = zustand stores in `src/core/`.
- **Data compat:** same tables/values, same backup bytes (D4 golden tests), same CSV formats.

## Dependency graph (bottom-up; `*` = called by new code today)
Regenerate: `python3 scripts/dev/legacy-graph.py "$PWD"` (56 services, ~7.9k lines on 2026-10-20).
```
repositories  CurrencyRepository*, AccountMapper ← CurrencyRepository, DataObserver*, RepositoryMemoFactory,
              AccountRepository* ← AccountMapper+Memo, TransactionMapper* ← AccountRepository, TagMapper*,
              TagRepository*, TransactionRepository* ← TransactionMapper+TagRepository, CategoryMapper,
              CategoryRepository*, ExchangeRateMapper, ExchangeRatesRepository, SharedPrefs, FileSystem
read Acts     AccTrnsAct*, ExchangeAct*, CalcAccBalanceAct*, CalcAccIncomeExpenseAct*, AccountDataAct*,
              AccountsAct*, AllTrnsAct*, CalcIncomeExpenseAct*, CalcTrnsIncomeExpenseAct* (+Legacy*),
              CalcWalletBalanceAct*, CategoryIncomeWithAccountFiltersAct* (+Legacy*), HistoryTrnsAct*,
              TrnsWithDateDivsAct* (+Legacy*), HistoryWithDateDivsAct*, DueTrnsAct, AccountByIdAct, DueTrnsInfoAct,
              OverdueAct*, UpcomingAct*, TrnsWithRangeAndAccFiltersAct*
deprecated/   ExchangeRatesLogic*, CategoryCreator*, WalletAccountLogic* (← AccountDataAct), AccountCreator*
              (← WalletAccountLogic), WalletCategoryLogic*, PlannedPaymentsGenerator*, PlannedPaymentsLogic*,
              LoanTransactionsCore → LTLoanMapper/LTLoanRecordMapper → LoanTransactionsLogic*, PreloadDataLogic*
other         LogoutLogic*, UpdateStartDayOfMonthAct*, IvyWalletCtx* (D1), IvyFeatures*, BackupDataUseCase* (D4),
              ExportCsvUseCase* (D4)
```

## Work packages (order)
1. **D1** app context + time (running). **D4** backup + CSV export (running).
2. **D2a repositories layer** (one agent; everything above depends on it): plain read functions over the table
   modules that reproduce each repository/mapper exactly — incl. `TransactionMapper` validity rules (reuse the edit
   transaction port `repositoryForm` in `src/features/transactions/edit/logic/editTransaction.ts`), memo semantics
   don't matter any more (Query caches). Then turn the old repositories into thin adapters over them so legacy Acts
   keep working, and switch every **new-code** caller (`runLegacy(… Repository …)`, `TransactionMapper`) to the plain
   functions. Owns `src/data/repository/**`, `src/data/DataObserver.ts`, `src/data/model/**` usages in features.
3. **D2b read-side Acts** (one agent) ∥ **D3 deprecated/ + writers** (one or two agents, split by file ownership):
   - D2b: every `*Act` above → plain functions (`src/features/transactions/logic/history.ts`, `…/balance.ts`,
     `src/features/home/logic/dueTransactions.ts`, exchange → `src/core/money/exchange.ts` or
     `src/features/exchange-rates/logic/exchange.ts`); replace the `runLegacy` calls; delete the Acts.
   - D3: `src/wallet/domain/deprecated/**` + `src/legacy/domain/deprecated/**` + `LogoutLogic` +
     `UpdateStartDayOfMonthAct` + `PreloadDataLogic` → feature logic (`accounts/logic/accountCreator.ts`,
     `categories/logic/categoryCreator.ts`, `planned/logic/plannedPayments*.ts`, `loans/logic/loanTransactions.ts`,
     `onboarding/logic/preloadData.ts`, `settings/logic/logout.ts`…); delete both `deprecated` folders.
     WalletAccountLogic needs AccountDataAct (D2b) — D3 takes it after D2b's balance functions land, or ports both.
4. **C — delete the emulation**: `src/compose/**`, `src/kotlin/**`, `src/java/**` (keep only what `core/money` /
   `core/time` absorbed), `src/kotlinx/**` (after D4), `src/frp/**`, `src/di/**` + `IvyAndroidApp` (→ a plain
   `src/core/startup.ts`), `src/base/**`, `src/legacy/**`, `src/wallet/**`, `src/domain/**`, old `src/data/**`
   (entities only if D4 didn't absorb them), `src/android/**`, `src/androidx/**`, `src/ui/**`, `src/design/**`,
   `src/R/strings` remnants, `RootActivity` → root layout hooks/providers, `core/legacy.ts`; uninstall `effect`,
   `mobx`, `mobx-react-lite`; retire `PKGMAP.tsv`/`PORTING.md` (archive), update `AGENTS.md`, README.
   **Keep:** `src/com/opencsv.ts` (CSV parser core), js-joda, decimal.js, `src/core/**`, `src/features/**`,
   `src/fern/**`, `src/app/**`, `src/navigation/**` (Screens/routing; drop `RestartOnFocus` leftovers if unused).

## Per-package procedure (every agent)
1. Read `EXPO_NATIVE.md`, this file, `STATUS.md`. Work in a worktree; `bun install --frozen-lockfile` first.
2. For each legacy unit: write an **equivalence test** that seeds an in-memory DB (`test/room/InMemoryRoom.ts`), runs
   the old unit through the real app runtime (`IvyAndroidApp.appLayer()`) and the new function, and compares results
   exactly (several realistic data sets: multi-currency, transfers, excluded accounts, planned payments, loans, deleted
   rows, null dates). Then switch callers, then delete the old unit; keep the test as a characterization test of the
   new function (with the expected values inlined or a golden file).
3. `bun scripts/dead-files.mjs "$PWD"` → delete what your work made dead (not `src/core/**`).
4. Gates: `bun run typecheck` (0), `bun run lint` (0 errors), `bun run format`, `bun run test`;
   `bunx expo export --platform android` then `git checkout tsconfig.json`. Commit in the worktree; don't push; don't
   edit STATUS.md / DOMAIN_PASS.md.
5. Report: files created/deleted, units ported, equivalence evidence, behaviour differences, commit + branch.

## Merge procedure (lead)
```
git merge --no-edit <branch>
python3 scripts/dev/resolve-merge.py "$PWD" $(git diff --name-only --diff-filter=U)   # list-like files only
python3 scripts/dev/fix-unused-imports.py "$PWD"
bun run typecheck && bun run lint && bun run format && bun run test && bun scripts/dead-files.mjs "$PWD"
git add -A && git commit -m "Merge …" && git worktree remove --force .claude/worktrees/<agent> && git branch -D <branch>
```
Other conflicts: resolve by hand (both sides usually delete/replace different lines). Check a duplicated `return` /
list after resolution. CI: don't push while an emulator walk runs (`git fetch origin e2e-results`, commit subject
names the tested sha); each push cancels the running one.

## Risks / watch
- Money rounding (BigDecimal scale/HALF_EVEN) — exact equivalence tests, never "close enough".
- Time zone / "now" — pin with the D1 clock in tests; the Kotlin "local vs UTC now" quirks are kept on purpose.
- Repository caches are gone after D2a — anything that relied on stale-but-fast memo reads now hits SQLite (fine).
- Emulator walk (`scripts/e2e/drive.mjs`) after each merged package; the device backlog in STATUS still needs a real
  device (the user can use the dev-client APK: CI job `dev-client`, see STATUS).
- CI run 26 (`9eb975b`, C1): **21/21** — confirms the start fix on the emulator.
- ~~C2~~ **merged** (2026-10-20): `src/` = `app`, `core`, `features`, `fern`, `navigation` only. Legacy `Transaction` /
  `TransactionHistoryItem` / `LegacyTag` / `tableModels.ts` → `features/transactions/logic/transactionItem.ts`
  (`TransactionItem` = table row + `Tag[]`, `toAmount ?? amount` like Kotlin `toLegacyDomain`); helpers →
  `core/money/{format,currency}.ts`, `core/i18n/locale.ts`, `core/time/{dateTimeFormatter,format,period}.ts`,
  `core/text.ts`, `core/colors.ts`, `core/csv/` (opencsv); enums in their table modules; drawables generated into
  `src/fern/ui/drawables.ts`. Old helpers checked identical to the new ones (temporary test: 40 numbers × 15
  currencies × 10 locales). **Shape-only snapshot changes** (proved by mapping new → old legacy objects against the
  unchanged files first): `test/__snapshots__/readActs.test.ts.snap`, `test/resources/transactionsScreen/golden.json`.
  PKGMAP/PORTING/units → `docs/porting/archive/`; gen-pkgmap + legacy-graph scripts deleted; AGENTS.md/README/
  EXPO_NATIVE describe the Expo-native layout. 80 files / 866 tests; expo-doctor 20/20.
- **Domain pass + phase C: DONE.** Leftovers: unused `expo-store-review` dependency; a failed `startApp` keeps the
  splash forever (logged only) — show an error/retry; `scripts/gen-room-schema.mjs` still needed for schema JSONs.
