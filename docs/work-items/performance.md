# Work item: performance audit (2026-10-26)

User request (2026-10-26): "audit the full app for scope to improve performance"; code that only mirrors the Kotlin
implementation is not the source of truth — a better Expo / React way replaces it. What stays: stored data, backup /
CSV formats, `BigDecimal` money results (characterization snapshots and golden files pin them).

Audit: four read-only reviews (data / queries, domain logic, rendering, startup / bundle), APIs checked against
`node_modules`; the key claims re-checked by hand. Measured on desktop with the `node:sqlite` test stub (V8
`--jitless` as a stand-in for Hermes): a phone is roughly 2–4× slower, and every expo-sqlite read adds native round
trips the stub doesn't have. Bench harnesses (gitignored): `scripts/tmp/perfaudit/` (10k / 30k rows, statement counts)
and `scripts/tmp/perf-audit/` (50k rows, 20 accounts, 100 categories).

Baseline, 50k transactions, desktop interpreter:

| Load | Time | Queries |
| --- | --- | --- |
| Home (one month) | 1.35 s | 261 |
| Accounts tab | 3.56 s | 479 |
| Report, all time | 3.6 s | |
| Pie chart, all time | 3.1 s | |
| Search (opens with the blank query) | 1.14 s | |
| Category detail, all time (20% of rows) | 1.37 s | 13,658 |
| CSV import, 3,000-row Fern export | 5.55 s | |

Each batch: fix + tests, `bun run typecheck && bun run lint && bun run format:check && bun run test`, bench before /
after, commit, tick here. Unless a line says otherwise, results stay identical (same values, scale, order).

## Batch 1 — data loading (biggest; identical results)

- [ ] **All-time balances rebuilt per account, 2–3× per load** (`accounts/logic/balance.ts:60,108,152`,
      `accountsTab.ts:40-45`, `loadHome.ts:87`, Balance screen): 2 full `SELECT *` per account, rows → 3 `Instant`s →
      `Money`; Home's key has the period, so every month swipe redoes it. → one narrow query
      (`accountId, toAccountId, type, amount, toAmount, dateTime, dueDate`) + one pass → a balance map, shared by Home,
      Accounts tab, Balance, account detail, adjust balance. Keep `allTimeRange()` (= up to now) and today's quirks
      (raw `toAccountId` membership; `accountId == toAccountId` counts twice) unless decision D2 says otherwise.
      Measured: `walletBalance` 1.07 s / 117 queries → ~0.15 s.
- [ ] **Context re-read per call** (`transactionRules.ts:91-93` `mapRows` → accounts + settings every call;
      `exchangeRates.ts:20,77,109`; `findSettings()` in sub-loaders): Home makes 19 accounts + 18 settings queries.
      → each loader builds `{ baseCurrency, accountsById, rates }` once and passes it down (Home ~96 → ~10 statements).
- [ ] **Per-row lookups on category / unspecified detail** (`loadTransactionsScreen.ts:232-240`: `findAccountById` per
      row; `convertAmount` / `amountInBaseCurrency` → `findRate` per call, uncached): 13,658 queries for one all-time
      category. → accounts map + per-load rate memo (also Planned payments, Balance's planned amount, Loans).
- [ ] **Report loads the whole table, filters in JS** (`report.ts:124-125`, export `:186` loads it again): range (+
      types) in SQL — `(dateTime BETWEEN :from AND :to) OR (dateTime IS NULL AND dueDate BETWEEN :from AND :to)` with
      the same `ORDER BY`; tags only for the candidate ids (keep their order); export via `findByIds`.
- [ ] **Account detail / Home read the same month twice** (`loadTransactionsScreen.ts:180-197`, `loadHome.ts:86-94`):
      income / expense from the history's rows; one due query split into upcoming / overdue.
- [ ] **Loans N+1**: `loanDetails.ts:84` (full-table scan per record → one `SELECT loanRecordId … WHERE loanId`),
      `loanList.ts:138,149` (records and rate per loan → one read grouped in JS).
- [ ] **`settings: true` refetches on any settings key** (`core/query.ts:52-60`; e.g. dismissing a Home card reloads
      all of Home): `meta.settings` = the keys read (`prefs.subscribe` passes the key).
- [ ] **Daily rate sync reloads every money screen at start** (`syncExchangeRates.ts:23-32`; ~300 rates change daily,
      even for one-currency users): after the balance map, keep native-currency sums out of queries that read
      `exchange_rates`, or announce changed currencies and refetch only queries that read them. Abort the superseded
      fetch.
- [ ] Bulk writes: `executeMany` awaits one native call per row (`database.ts:250`) → multi-row `VALUES` in chunks
      (restore, CSV import); planned-rule generation (`plannedPaymentsGenerator.ts:95,102`) and CSV import validate the
      account once instead of per row.

## Batch 2 — JS computation (identical results)

- [ ] **Exact sums without decimal.js per row** (`core/money/decimal.ts` `Money.of` = doubleToString + regex + parse;
      `incomeExpense.ts:110-113,146-150` adds `+ZERO` three times per row): an `ExactSum` accumulator on safe
      integers at the running max scale (falls back to `Money`); same value, scale and `toString()` (3,000 random
      lists checked; 50k values 289 → 37 ms). Foreign rows keep per-row conversion (`divPrecise` rounds per row).
- [ ] **Day grouping via `atZone` per row** (`history.ts:72,107`): epoch day from `offsetOfEpochMilli` (what
      `LocalDateTime.ofEpochSecond` does), `LocalDate` once per group; 742 → 43 ms / 50k, identical incl. DST.
      `isDueUpcoming` / `isDueOverdue` (`period.ts:165-177`): `startOfDay(now)` once per load / row.
- [ ] **`transactionItem` builds two `Money` to validate** (`transactionItem.ts:35-36`, 349 ms / 50k): call
      `Money.of` only for a non-finite amount (keeps the pinned exception text).
- [ ] **Pie chart / Categories tab: categories × transactions** (`pieChart.ts:112-125`, `categoryIncome.ts:19-24`):
      one pass grouping by category, one rate cache (3.1 s all time).
- [ ] **CSV import dates** (`csvDates.ts:87`, `csvImporter.ts:510-524`: ~30 patterns per row, a new formatter per
      try, exceptions on misses; 94% of the import): cache formatters per (pattern, locale), memoize `mapDate` per
      string within an import. Not "last pattern first" (would change ambiguous rows).
- [ ] Budgets parse their id lists per budget × transaction (`budgetTotals.ts:29-56`) → Sets once per budget; Search
      lowercases titles once in `loadSearchSource`.

## Batch 3 — lists and rendering

- [ ] **Every mounted row re-renders on any list render** (verified: RN 0.88 `FlatList` memoizes `renderItem` only
      with `strictMode`, default false; `CellRenderer` is a PureComponent): `strictMode` on lists, `memo` on
      `TransactionRow` / `DateDividerRow` / `DueSectionHeader` / category, account, budget, loan, planned cards.
      Item identity: TanStack's structural sharing keeps only plain objects, js-joda values make every item new after
      any refetch → `structuralSharing` that compares js-joda values with `.equals()` (or epoch millis in items).
      Home's `onScroll` closes over `expanded` (`HomeTab.tsx:42-45`) → stable; Categories / Exchange rates search
      field in `ListHeaderComponent` re-renders the list per keystroke.
- [ ] **Default windowing on history lists** (`transactions.tsx:646`: windowSize 21 → keeps mounting batches after
      first paint): `windowSize` ~7–9, `initialNumToRender` ~8, `maxToRenderPerBatch` ~5–8.
- [ ] Pickers render every row in a ScrollView (`pickers.tsx:459,555`, `tags.tsx:106`; the category picker opens
      during the amount flow) → FlatList like `CurrencyPicker`, `useDeferredValue` on the query; IconPicker search
      deferred; per-row `accounts.find` / `categories.find` → Maps (`transactions.tsx:196-198`).
- [ ] Import result "Show all" failed rows (`ImportResultView.tsx`) renders all of them → FlatList or a cap.
- [ ] `MoneyText` shrink-to-fit on every amount (Android binary-searches the font size per amount): only where an
      amount can overflow (headlines, long strings, big font scale); rows give the amount `flexShrink: 0`. Needs a
      guard for the "amounts are never cut" rule.
- [ ] Measure first: rows mounting during the push slide (keep the skeleton until `useAfterOpenTransition`); Home bar
      collapse via `useAnimatedScrollHandler`; ReorderSheet drag target in the worklet; inline color row (51
      Touchables).

## Batch 4 — cold start

- [ ] **`@js-joda/timezone` full database unpacked at import** (`clock.ts:25`, `dateTimeFormatter.ts:13`; 742 KB, 13.5%
      of the bundle, all 344 zones unpacked before the first lookup; ~230 ms jitless): lazy provider (register ids,
      unpack in `getRules`), or the 300-year build (357 KB, ~110 ms). Not lifetime-range (planned dates after 2041).
- [ ] Splash fades for 400 ms with an accelerating curve → `SplashScreen.setOptions({ duration: 150 })`.
- [ ] Fonts loaded at runtime gate the splash; `Manrope_400Regular` unused → embed via the `expo-font` plugin, drop
      `useFonts` and the 400 weight.
- [ ] 513 item-icon modules evaluated at the root (`itemIcons.ts:13-527`, via the `@fern/fern/ui` barrel) → lazy
      `require` per glyph; `ALL_ICON_ITEMS` computed on first use.
- [ ] Main imports backup / CSV / Drive / Google Sign-In / fflate via `homeActions.ts:10` → `settingsActions.ts`:
      move `switchTheme` to its own module; heavy actions via `await import()`.
- [ ] Home data starts after the first frame and its loader awaits step by step → prefetch Home's query right after
      the database opens; independent reads in `Promise.all`.
- [ ] Start-time background work (reminder rescheduling, refresh registration, legacy cleanup) → `requestIdleCallback`
      (`InteractionManager` is gone in RN 0.88); legacy cleanup and storage-key moves once (a "done" flag; 4 full
      key scans per start today); theme read twice at start; identity hash written only when it differs; start the
      database open at module scope.
- [ ] Dev showcase ships in release (`src/app/showcase.tsx`) → `__DEV__ ? require(…) : () => null`.
- [ ] Measure first: Main served at `/` (skips the index → `/main` redirect); Metro `inlineRequires`.

## Decisions (user, 2026-10-26)

Backward compatibility is off for now (STATUS): upgrades from older Fern versions need not work; importing the original app's data (backup and
CSV) must.

- **D1 indexes: add to the schema** — `transactions` `(dateTime)`, `(accountId, dateTime)`, `(toAccountId, dateTime)`,
  `(categoryId, dateTime)`, `(dueDate)`, `(loanRecordId)`, `(recurringRuleId)`; `tags_association(associatedId)`.
  Batch 1.
- **D2 balance bug: fix** — only transfers count toward their target account; income / expense count once, in their
  own account (a leftover `toAccountId` is ignored). `test/repositoryDataSets.ts` golden updated, with a test.
- **D3 FlashList v2: after batch 3, only if scrolling is still heavy** on the device.
- **D4 icon font: profile first** (after batches 1–3, release build).
- **D5 Home balance: its own cached query** — no recompute on a month swipe; refreshes on writes, rate changes, resume
  and day change.
- **Legacy upgrade code: remove** — database file move, settings-key moves, legacy background-work cleanup, Room
  bookkeeping (identity hash, `room_master_table`, migrations 1→130): a fresh install creates the current schema.
  Batch 4 (with the start-time items).

Not findings (checked): R8 is on (`android.enableMinifyInReleaseBuilds=true` from the template); open path, WAL,
covered-screen unsubscribe, multi-write transactions, Budgets / Categories / Planned loaders, theme context, zustand
selectors, freezeOnBlur, route lazy loading, i18n, Hermes V1 profile — fine.
