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

## Batch 1 — data loading (done 2026-10-26)

Measured with `scripts/tmp/perfaudit` (10k rows, statements per load): Home 96 → 11, Accounts tab 125 → 2, account
screen 21 → 6, category / unspecified screen 123 → 7–8, Balance 39 → 2, report 19 → 3, loan details 35 → 4 (23 → 4
ms). In the app the all-time balance scan is cached on top of that.

- [x] **Shared lookups cached until a write to their table** (`core/db/readCache.ts`): valid accounts, account rows,
      the settings row, the base currency, the exchange rates. Keyed by a per-table write version the database bumps
      before any change listener runs (a refetch on that change already reads again); only `appDb` reads (a
      transaction sees its own writes). Replaces passing a context through every loader.
- [x] **All-time balances**: one narrow scan (`accountBalances`, one pass) instead of 2 full reads per account 2–3×
      per load; shared by Home, Accounts tab and Balance as one cached query (`accountBalancesQuery`, D5:
      `meta.now` queries refetch on resume, everything on a new day). D2 fixed (only transfers count in their
      destination; balance and month lists).
- [x] **Indexes** (D1, `core/db/fernIndexes.ts`, created at open, ignored by the Room schema check). Every
      transactions `ORDER BY` ends with `rowid` and the tag joins order by tag id, so rows with the same time keep the
      order they had (an index scan returns ties differently; no golden changed).
- [x] **Month income / expense**: Home and Accounts tab from one month read for all accounts; the account screen
      from the rows it shows (no second read).
- [x] **Report** reads only its period (`dateTime`, else `dueDate`, both ends included) and exports by id.
- [x] **Loans**: loan details checks the record transactions in one query; the loans list reads all records once.
- [x] **Bulk writes**: `executeMany` turns a single-row INSERT into multi-row statements (≤ 900 parameters each).
- [x] Category / unspecified per-row account and rate lookups: covered by the read cache.
- [x] **Settings per key** (user, 2026-10-26: "do them too"): `meta.settings` lists the keys a query reads (`*suffix`
      for a family, e.g. Home's dismissed cards); a change refetches only the queries listing it (data store changes are
      diffed per key). `test/settingKeys.test.ts` runs every such loader on a seeded database, records the prefs / data
      store keys it reads (and the app-wide start day) and fails on a key its query doesn't list.
- [x] **Rate sync reloads only what it affects**: converting screens read `RATES_IN_USE_TABLE` (base currency → a
      currency an account uses) instead of `exchange_rates`; the exchange rates data module announces it (`Db.touched`)
      only when a written / deleted rate is one of those, codes as stored or normalized. Only that module writes the
      table (`test/exchangeRateWrites.test.ts`). The Exchange rates screen still reloads for every rate.
- Not done: planned-rule / CSV-import account validation per row (cached outside transactions; CSV import in batch 2).

## Batch 2 — JS computation (done 2026-10-26)

Measured with `scripts/tmp/perf-audit` (50k rows, V8 `--jitless`), after batch 1 → after batch 2: report (all time)
3254 → 1640 ms, pie chart from the report 2705 → 1112 ms, search blank query 1061 → 417 ms, "title 1" 268 → 141 ms,
wallet balance 508 → 373 ms, Home 550 → 391 ms, Accounts tab 536 → 373 ms; CSV import of 3,000 Fern rows 6018 → 1791
ms. No golden or snapshot changed.

- [x] **`MoneySum`** (`core/money/decimal.ts`): sums `Money.of` values as one safe integer at the running scale (same
      value and scale as `Money.sum`; property-tested, 3,000 runs); amounts it can't hold exactly (exponent forms, > 15
      digits, overflow) and converted `Money` go through `Money` beside it. Used for balances, account / wallet income
      and expenses, report and pie totals (`calcTrnsIncomeExpense`, `itemsIncomeExpense`), history day and due totals
      (`sumInBaseCurrency`); amounts already in the base currency skip conversion (`sameCurrency`: `exchange` returns
      them as they are). `exactSum` uses it too.
- [x] **Day grouping** by epoch day (`epochDays`: the zone's offset at the instant + epoch seconds, one `LocalDate` per
      day; outside JS's date range the old conversion, so clamping / throwing stay); property-tested against
      `toLocalDate` in DST and extreme-offset zones. `isDueUpcoming` / `isDueOverdue`: start of the day cached per day.
- [x] **`transactionItem`** builds a decimal only for a non-finite amount (the pinned exception text stays).
- [x] **Pie chart / Categories**: transactions grouped by category once (`categoriesIncomeWithAccountFilters`).
- [x] **CSV import**: strict formatters cached per pattern, each date string parsed once per import, patterns whose
      literals the text lacks skipped without a parse (`mayParse`); rows saved in chunks of 200 with one valid-accounts
      read (progress of the saving half moves per chunk now).
- [x] Budgets parse their account / category filters once (per budget object); Search lower-cases titles and
      descriptions once per load.
- Left (structural): every read builds 3 js-joda `Instant`s per row (`toTransaction`, ~0.5 s for 50k rows on the
  interpreter); the all-time report / search still read every row.

## Batch 3 — lists and rendering (done 2026-10-27)

Measured with `scripts/tmp/render-bench/` (local, gitignored): the real screens on the 50k-row database, compiled by
the React Compiler like the app build, V8 `--jitless`; React Native replaced by a FlatList that copies RN 0.88's cell
memoization (`strictMode`, PureComponent cells) and windowing at offset 0 (`computeWindowedRenderLimits`, estimated row
heights), and counted View / Text renders. Home this month: 457 items, 99 cells mounted by the default window.

- [x] **Every mounted row re-rendered on any list render** (RN 0.88 `FlatList` memoizes `renderItem` only with
      `strictMode`). `strictMode` on every FlatList (`test/lists.test.ts`); `TransactionRow` / `DateDividerRow` are
      `memo` and get their account / to-account / category from Maps the list builds once (was `find` per row). A
      refetch keeps unchanged objects: `sharePrevious` (`core/query.ts`, the query default) = TanStack's structural
      sharing that also compares js-joda values (`equals`) and copies only what changed (135 ms for 50k rows vs 171 ms
      for TanStack's, jitless; property-tested); not across a new day / zone (the React Compiler caches "Today", due
      styles and zone dates per date object). Home's `onScroll` no longer reads `expanded`, and the list callbacks
      take setters out of the hook's result (a call on `s` depended on the whole object, so the swap re-rendered every
      cell). Home: refetch with the same data 26 → 0 ms render (99 → 0 cells), bar collapse 9 → 2 ms (99 → 0 cells),
      one transaction edited 24 → 9 ms (rows skip; cells still run: new list items). Not done: `memo` on the
      category / account / budget / loan / planned cards and the Categories / Exchange rates search header — with
      `strictMode` and shared data their cells already skip unless their item changed (the compiler keeps the list
      items while the data is the same).
- [x] **History list windowing** (`TransactionHistoryList`: Home, Transactions, Search, Report): `windowSize` 21 → 9
      (4 screens ahead instead of 10), `maxToRenderPerBatch` 10 → 8; `initialNumToRender` stays 10 (8 rows of 76 dp
      don't fill a list-only screen on the first frame). Home: filling the window 143 → 50 ms render, 99 → 43 cells
      mounted; one edit 9 → 6 ms. Blank space during a very fast fling: check on the device.
- [x] **Pickers.** The category picker (opens in a new transaction's amount flow) is a FlatList in the sheet
      (`scroll={false}`; search field in the header, "Add category" in the footer: looks the same): the first render
      has 15 rows (enough for the tallest sheet, so it opens at its final height), about 3 screens stay mounted. Open
      with 100 categories 65 → 13 ms first frame (26 ms with the later batches), 30 categories 19 → 12 ms; a key in
      its search 4 → 9 ms (filtering shifts the rows' indexes). Category, icon and currency searches filter a
      `useDeferredValue` of the text: the field updates first, the list in an interruptible render (icon picker:
      13–37 → 1 ms before the field shows the key). Per-row `find` → Maps: part 1. Not changed: the account picker
      (20 accounts: no gain, 12 → 12 ms first frame), the tag picker (wrapping chips: a list would change the layout).
- [x] **Import result "Show all"**: the screen is one FlatList (counts in the header, failed rows as `GroupedRow`s,
      the manual-import card in the footer; looks the same). 5,000 failed rows: "Show all" 879 → 6 ms first frame
      (48 ms with the batches), 9,983 → 327 views.
- [x] **`MoneyText` shrinks only when needed** (user, 2026-10-27): headlines (XL / L) always shrink to fit; row and
      card amounts (M / S) keep their width (`flexShrink: 0`, the title gives way) and turn on Android's font-size
      search only for a long text (≥ 10 characters, "−12,345.67") or a font scale above 1.3 — still never cut
      (`text.test.tsx`). Home: 16 → 2 amounts with the search on the first render, 33 → 0 in the next batches (the
      cost is native text layout: check on the device).
- [x] **Measured** (no change needed): a Home scroll event that keeps the bar renders nothing, a swap 2 ms (no cells)
      — a `useAnimatedScrollHandler` wouldn't pay off; the inline color row (51 swatches) mounts in 6 ms. Left for the
      device (native frame timing, not visible here): rows mounting during the push slide (the first render is 10
      rows now) and the ReorderSheet drag target. FlashList (D3) only if scrolling is still heavy there.

Batch 3 done 2026-10-27. JS numbers above: desktop interpreter; the phone is roughly 2–4× slower.

## Batch 4 — cold start (done 2026-10-27)

Measured with `scripts/tmp/startup-bench/` (local, gitignored): the production bundle (`expo export`, composition from
its source map), the modules a cold start evaluates (index.ts, root layout, `/`, Main; React Compiler, `--jitless`),
the database open and `startApp` on the `node:sqlite` stub, and the time-zone package in plain `node --jitless`.
Before: bundle 6.68 MB bytecode, 2,846 modules; cold start evaluates 175 app modules + 559 Lucide icon modules
(128 ms); `@js-joda/timezone` 207 ms at import; database open 0.6 ms (stub: no native round trips).

- [x] **Legacy upgrade code removed** (user decision 2026-10-26): database file move, settings-key moves (4 key scans
      per start), old background-work cleanup (native task lookups per start), Room bookkeeping (identity hash written
      every start, schema check) and migrations 1→130 with their tests and 30 schema JSONs. A new database gets the
      tables (Kotlin's schema 130, generated statements unchanged) and Fern's indexes in one transaction; a version-130
      database opens as it is (no statement); any other version fails the start with "reinstall" (not upgraded). A
      v1.6.1 database updated in place has no indexes (upgrades don't matter for now). Cold start: 175 → 169 app modules.
- [x] **Time zones unpacked one at a time** (user, 2026-10-27; js-joda kept, see Decisions): `@js-joda/timezone`'s
      empty build + `core/time/zoneRules.ts`, which hands it a zone's packed data on first use; the data is
      `tzdb.generated.ts` (`scripts/gen-tzdb.mjs`, from the installed package). Same zone list and rules as the full
      build (`zoneRules.test.ts`: every zone and link, 1850–2250 and DST gaps / overlaps; the data equals the
      package's). Start: 207 → 21 ms (+ ≈ 3 ms on the first lookups), jitless.
- [x] **Splash fade 400 → 150 ms** (`SplashScreen.setOptions({ duration: 150 })`, module scope, SDK 58 docs).
- [x] **Fonts embedded at build time** (`expo-font` plugin, the four weights the type scale uses; on Android the file
      name is the family, so tokens and styles are unchanged; `test/fonts.test.ts`): no `useFonts`, the splash waits
      only for the app start; Manrope 400 dropped (unused). Needs a native rebuild (dev build too).
- [x] **Item icons load on first draw**: `ITEM_GLYPH_MODULES` maps each glyph to `() => require(…)` (Metro bundles
      every listed module and runs it on the call; cached per glyph); tests turn those requires into static imports
      (vitest plugin: the react-native-svg stub). The icon picker's rows are built when it first shows. Cold start:
      559 → 97 Lucide modules evaluated, 131 → 61 ms (jitless); the export still bundles all 559.
- [x] **Main no longer imports backup / CSV / Drive / Google Sign-In / fflate**: Home's theme switch lives in
      `settings/logic/theme.ts` (it came from `settingsActions`, which imports the export / backup / logout → Drive
      chain); the auto-backup task already loads its work with `import()`. Cold start: 171 → 155 app modules.
- [x] **Start sequence**: the database open starts as the bundle loads (`index.ts` → `db/openAtLaunch`; `startApp` and
      the tasks await the same open); after the theme, Home's query is prefetched with the screen's own options
      (`homeQuery` / `prefetchHome`, onboarding done) while Main mounts; Home's independent reads run at once (modeled
      one native worker, 3 ms per read: 37 → 34 ms at 10k rows; the database still runs them one by one); reminder
      scheduling, the refresh registration and the permission prompt wait for `requestIdleCallback`; the theme is
      read once (the layout's effect skips the system theme the start read). Test: `startupHome.test.tsx`. Already
      gone with part 1: legacy cleanup, storage-key scans, identity hash. The overlap is native: check on the device.
- [x] **Dev showcase out of release**: the route `require`s it behind `__DEV__` (Metro folds it and drops the module).
      Export: 6.68 → 6.60 MB bytecode, 2,846 → 2,822 modules (with parts 2–4), no font modules / assets.
- [x] **Measured / left for the device**: Metro `inlineRequires` — Expo's default config sets it to `false` on purpose
      (it changes when every module runs); try it only with a device start trace, release build with and without.
      Main served at `/` (skips the index → `/main` redirect: one extra navigation in Expo Router) — not modeled by
      the test stubs; same, device trace first. Neither changed.

Batch 4 done 2026-10-27. Cold start, jitless: JS evaluated before the first screen ≈ 335 → 78 ms (app modules 175 →
154, Lucide modules 559 → 97, 128 → 57 ms; time-zone data 207 → 21 ms); bundle 6.68 → 6.60 MB bytecode. The native
parts (database open during bundle load, embedded fonts, 150 ms splash fade, deferred native calls, no per-start
legacy work) only show on the device.

## Decisions (user, 2026-10-26)

- **MoneyText shrink-to-fit only where needed (user, 2026-10-27)** — see batch 3.
- **Keep js-joda; time zones lazy (user, 2026-10-27).** Checked first: 50k instants → day in a named zone (jitless)
  js-joda 138 ms, `Intl` (what Luxon / date-fns-tz / Day.js / the Temporal polyfills use for zones) 186 ms in Node —
  slower still on Hermes, whose Android `Intl` calls into Java per call — and plain `Date` 25 ms but only in the
  device zone (no "Time zone" setting). js-joda also carries the CSV import's Java date patterns and Java's month
  math (goldens); its own start cost is ≈ 19 ms. The cost was the time-zone unpack: lazy provider (batch 4).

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
