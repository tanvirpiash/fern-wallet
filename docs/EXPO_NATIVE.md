# Expo-native conventions (iteration 9+)

The app moved from a 1:1 Kotlin emulation (Compose-on-MobX ViewModels, Room, Hilt on Effect, `java.*`/`kotlin.*`
shims; removed in phase C) to Expo's / React's own architecture. Behaviour stays identical; the Kotlin code (`..`)
is the functional reference. Reference slice: `src/features/exchange-rates/` (data → logic → hook → screen).

## Stack
- **No Effect, no DI:** `async`/`await`, `try`/`catch`, plain functions and ES modules (the Effect/Hilt runtime is gone
  since phase C). **App start:** `src/app/_layout.tsx` + `@fern/core/startup` (`startApp()`: followers, database open,
  reminders; `useAppTheme()`); headless background tasks open what they need themselves (`openAppDatabase()` is
  idempotent). Background tasks (`expo-background-task`, defined at module scope via `index.ts`): Drive auto-backup
  and the daily reminder refresh (the reminder schedule covers 14 evenings; the task keeps it rolling).
- **Database:** `@fern/core/db/database` — `queryAll` / `queryFirst` / `queryScalar` / `queryColumn` for reads,
  `execute` / `executeMany` / `clearTables` / `transaction` for writes (serialized; they announce the changed table).
  SQL is the Kotlin `@Query` text **verbatim** with `:name` params (lists expand). Never open another connection.
  A flow that writes more than one row / table (delete with its dependents, loan + its transaction, an import) runs
  in one `transaction(async (tx) => …)`: all or nothing, and its tables are announced once, after COMMIT / ROLLBACK.
  **Only what runs through `tx` is part of it** (`tx` is a `Db`: `queryAll` … `execute` / `executeMany` /
  `clearTables` / `transaction`): data and logic functions take an optional last `db: Db = appDb` — pass `tx` down
  (`accounts.save(a, tx)`, `writeTransaction(t, tx)`); a function that may run alone or inside a flow opens its own
  with `db.transaction((tx) => …)` (on a `tx` it joins). Calls through `appDb` (the module-level functions) from
  elsewhere wait until the transaction ended — writes are serialized after it, and reads wait too (one connection:
  SQLite would show them its uncommitted rows) — so an unrelated write is never rolled back with it. Hence an
  `appDb` call *inside* `fn` would wait for its own transaction: never mix them. Such a call fails with a
  `TransactionMisuseError` (logged) instead of hanging: at once when made in `fn`'s synchronous part (any engine);
  in dev / tests (`__DEV__`, vitest) anywhere inside `fn` (V8 async stack traces); otherwise once it has waited 10 s
  on a transaction that ran no statement meanwhile (a long import that keeps writing never trips it; tests use 1.5 s,
  `configureTransactionChecks`). A `tx` used after its transaction ended throws — checked before every native call, also
  between the chunks of an `executeMany` — and COMMIT / ROLLBACK waits for the handle's statements still running
  (e.g. the other writes of a `Promise.all` after one failed), so none of them runs after it, outside the transaction.
  An `appDb` read is several native calls (prepare, execute, step, finalize): a transaction begins only once the reads
  under way are done, so none of them sees its rows. Tests: `simulateNativeCalls()` (`test/db/inMemoryDb.ts`) gives the
  test database the device's call timing (the stub answers at once). The first start creates the tables (Kotlin's schema 130)
  and Fern's indexes; databases of older builds aren't upgraded (no backward compatibility for now).
- **Settings:** `@fern/core/storage/prefs` (`prefs.getBoolean(PrefKey.x, false)`) and
  `@fern/core/storage/jsonStore` (`appDataStore`) — same keys/format as before (existing installs).
- **Screen state:** one `useXxxScreen()` hook per screen (`src/features/<f>/hooks/`):
  - DB-backed data → TanStack Query: `useScreenQuery({ queryKey, meta: { tables: ['accounts', …] }, queryFn })`
    (`@fern/core/screenQuery`: `useQuery` that waits while its screen is covered or its tab hidden). Every
    write to a listed table refetches the query (`@fern/core/query`), so screens never refresh by hand. Settings-backed
    queries: `meta: { settings: true }`. `staleTime` is Infinity (invalidation-driven).
    A refetch keeps the objects that didn't change (structural sharing that also compares js-joda values;
    `sharePrevious`), so memoized rows skip rendering; after a new day or zone the data is new as a whole.
  - Lists: `FlatList` always sets `strictMode` (`test/lists.test.ts`); row components are `memo` with stable
    callbacks that take the item (`onPress(trn)`), and a hook's setters are taken out of its result object before a
    list callback calls them (a call on the object depends on the whole object).
  - UI-local state (search text, open sheets, form drafts) → `useState` / `useReducer` in the hook.
  - App-wide state → a small zustand store in `src/core/` (see `appGate.ts`).
  - Actions are plain `async` functions returned by the hook; validation failures → `showToast(msg)`
    (`@fern/core/toast`). A screen fires them with `runAction('what', s.action())` (`@fern/core/failures`: a failure
    is logged and shown), never a bare `void promise`. Work that ends with `router.back()` (a delete) runs inside
    `useHoldBack()` (`@fern/navigation/routing`): back is ignored meanwhile, so it can't pop two screens.
  - Hooks and components must compile with React Compiler (`test/reactCompiler.test.ts`): `try … finally` and
    `?.` / `&&` inside `try` go in a plain function outside the hook.
- **Errors while rendering:** a screen that throws shows `ScreenError` (the root stack's screen error boundary, with
  "Try again" and back); anything above the screens hits the root layout's `ErrorBoundary`. System links are
  allow-listed in `src/app/+native-intent.tsx` (anything else → `/`).
- **Screens** are plain function components (no `composable`, no MobX, no `screenScopedViewModel`); route files in
  `src/app/` render them directly — **no `RestartOnFocus`** (Query keeps data fresh). Keep the Fern UI design as is.
- **Texts:** `t('key', …args)` from `@fern/core/i18n`. **Navigation:** `router` + `Routes` (`src/navigation/Screens.ts`).
- **Dates:** js-joda stays (`LocalDateTime`/`Instant`); DB columns hold epoch millis — `LocalDateTime` columns are
  UTC-based (`localDateTimeToEpochMilli` / `epochMilliToLocalDateTime` in `@fern/core/time/dbTime`), `Instant`
  columns are plain epoch millis. "Now", zone conversion, texts and periods are plain functions: `@fern/core/time/clock`
  (`nowInstant()`, `today()`, `toLocalDateTime(instant)`, `toUTC(localDateTime)`; tests pin it with `setClock`),
  `…/format` (`formatDateTime(dt, { weekDay, time })`), `…/period` (`TimePeriod`, `toRange`, `toDisplayShort`);
  the date / time dialogs are awaitable: `await pickDate({ initial })` / `pickTime()` (`…/pickers`, null = cancelled;
  Expo UI's Compose dialogs shown by `DateTimeDialogs` in the root layout; tests answer them with
  `test/dateTimeDialogs.ts`).
- **One time zone (user decision 2026-10-25):** `zone()` (clock) = the Settings "Time zone" (`PrefKey.timeZone`, IANA
  id) when set and valid, else the device's zone. Every conversion between an instant and a calendar day / time /
  day boundary goes through it (`today()`, `nowLocal()`, `toLocalDate`, `toUTC`, `startOfToday()`, periods,
  `incrementDate`) — never `ZoneOffset.UTC` days, `ZoneId.systemDefault()`, `LocalDate.now()` or JS `Date` local
  fields. Stored values never shift: `Instant` columns are absolute; the one legacy `LocalDateTime` column
  (`loans.dateTime`) is a wall clock (read / written / shown as is, `toUTC` only to hand it to a picker). Pickers
  exchange calendar values only (UTC-encoded day / time); callers combine the picked day + time with `toUTC`. CSV
  dates are wall clocks in the app zone (a timestamp with an offset is that moment; `features/import/logic/csvDates`).
  The CSV export writes ISO wall clocks ("2024-11-03T04:00:00"); only a wall clock that occurs twice in the app zone
  (the repeated hour of a fall-back day) gets its UTC offset appended ("2024-11-03T01:30:00-07:00" / "…-08:00", zero
  = "+00:00"; user decision 2026-10-25), so both Fern importers read each 01:30 back to its own moment while other
  apps still read every other date. Planned payments are
  upcoming from today 00:00, overdue before it, on every screen (`isDueUpcoming` / `isDueOverdue`). A setting change refetches every query (`@fern/core/query`), moves a
  current-month selection (`updateTimeZone` in `appContext`) and reschedules the reminders. Tests pin the zone with
  `setClock({ zone })` or `test/timeZoneScenarios.ts` (incl. setting ≠ device). **Money:** amounts are `number` (DB `REAL`); calculations that the Kotlin code did
  with `BigDecimal` use `Money` (`@fern/core/money/decimal`: value + scale, HALF_EVEN division); amount texts:
  `@fern/core/money/format` (`formatAmount(x, code)`), currencies: `@fern/core/money/currency`. Money rules beyond Kotlin
  (2026-10-25): conversions divide with `Money.divPrecise` (34 digits; Kotlin's `/` kept the dividend's scale), sums
  of user amounts that decide a state (exceeded, paid off, remaining) use `exactSum` (no 0.30000000000000004), a state
  like "exceeded" needs at least one displayed cent (`displaysAsZero`), amount texts never show "-0.00", the keypad
  computes in decimal.
  - **Missing exchange rate (user decision 2026-10-25):** an amount that can't be converted to the base currency is
    LEFT OUT of every total, never counted 1:1 — `exchangeOrZero` (`@fern/core/money/exchange`) and the deprecated
    helpers (`exchange-rates/logic/exchangeRates`: `amountInBaseCurrency` / `convertAmount` return null) agree. Totals
    take an optional `missing: MissingRates` set and note the currency (`recordMissingRate` / `noteMissingRate`; a zero
    amount or a blank code notes nothing); every screen loader returns `missingCurrencies` (sorted) — only from the
    numbers the screen shows (e.g. no transfers for Categories / a report's upcoming & overdue, the chart's own type
    for the pie chart) — and the screen shows `MissingRatesBanner` (→ Exchange rates). A loan record in another
    currency without a stored conversion is converted when read (or left out). A report amount filter leaves out the
    transactions it can't convert (and reports them). A transfer between two currencies with no stored rate starts
    with an empty rate: Save is disabled (toast if forced) until the user sets one.
  - **Currency decimals (user decision 2026-10-25):** `decimalPlaces(code)` = the ISO 4217 minor units (table in
    `@fern/core/money/currency`: JPY/KRW/VND… 0, most 2, KWD/BHD/JOD/OMR/TND/LYD/IQD 3; crypto 18, unknown 2).
    `formatAmount` shows them (HALF_EVEN; stored values never change: 1,234.5 JPY shows "1,234"), the keypad accepts
    them (no decimal key for 0), converted amounts are rounded HALF_EVEN to the target currency's decimals when saved
    (transfer `toAmount`, loan record `convertedAmount`). Codes are normalized first (" jpy " = JPY).
  - **CSV export decimals (user decision 2026-10-25):** amounts (Amount, Transfer Amount, Receive Amount) are written
    in their account's currency decimals (`formatCsvNumber(x, code)`): fiat exactly its `decimalPlaces` (JPY "1,500",
    USD "1,500.00", KWD "1.234"), crypto up to 18 without trailing zeros ("0.00012345", "1,500"); HALF_EVEN, `,`
    grouping, `.` decimal — everything else in the format (UTF-16 + BOM, columns, quoting) is unchanged. Both importers
    read these back exactly (a single `.` is decimal, `,` + 3 digits groups); the manual import reads a UTF-16 file
    by its BOM (`decodeText`).
  - **Keypad rounding (user decision 2026-10-25):** a typed / calculated result rounds HALF_UP to the currency's
    decimals (0.25 ÷ 2 = 0.13); an amount handed in to edit and every conversion stay HALF_EVEN. After "=" a digit or
    the decimal key starts a new number, an operator continues from the result (`pressCalcKey`).
- **Deleting an account with loans (user decision 2026-10-25):** the user first picks another account
  (`MoveLoansSheet`: same currency first; another currency only notes that amounts aren't converted); `deleteAccount(id,
  moveLoansTo)` moves the loans on it and the loan records on it there (`moveLoansOfAccount`: like editing the loan's /
  record's account — main and record transactions move along, converted record amounts are recalculated) in the
  delete's own transaction; with loans and no valid target it throws `AccountHasLoansError` and deletes nothing.
  Without another account the flow stops at the sheet.
- **IDs:** UUID strings (`Crypto.randomUUID()` from expo-crypto for new ids).

## Layout
```
src/features/<feature>/
  data/      one module per table: row type, row → model mapping, verbatim SQL (read + write)
  logic/     plain functions (ported from the live Kotlin Acts / *Logic / use cases)
  hooks/     useXxxScreen() — Query + local state + actions
  screens/   the Fern screens (moved from src/fern/screens/**), components local to the feature
src/core/    db, storage, i18n, query, appGate, appContext, startup, toast, money, time, csv, files, background,
             text / values (Kotlin string + value rules), colors (stored ARGB colors)
src/fern/    the Fresh UI (ui/ design system incl. the item icon glyphs, components/, showcase/)
```
History / planned-payment / report list items are `TransactionItem` (`features/transactions/logic/transactionItem`:
the row + its tags, `toAmount` defaulted to `amount` like Kotlin's legacy model).
Shared tables live in the feature that owns them (`accounts`, `categories`, `transactions`, `planned`, `budgets`,
`loans`, `tags`, `settings`, `exchange-rates`); other features import them.

## Rules
- Data compat is not negotiable: same tables/columns/values (booleans 0/1, epoch-ms dates, enum names as TEXT), same
  backup JSON, same CSV formats.
- Port behaviour from the **live** code path (legacy Acts/Logic that the current ViewModels call); drop dead branches.
  Kotlin bugs are not kept (user decision 2026-10-25): if a behaviour is wrong for users, fix it with a test. Write a test for each data module (in-memory DB:
  `test/db/inMemoryDb.ts`) and for non-trivial logic.
- After removing code: run `bun scripts/dead-files.mjs "$PWD"` and delete what it reports (DEAD and TEST-ONLY).
- Gates before every commit: `bun run typecheck`, `bun run lint` (0 errors), `bun run format`, `bun run test`.
  `bunx expo export` rewrites `tsconfig.json` → `git checkout tsconfig.json` afterwards.

## App-wide state
- App-wide session state (selected period, start day of month, running theme, backup flag) is the zustand store
  `@fern/core/appContext` (`useAppContext((s) => s.selectedPeriod)` in components, `useAppContext.getState()` anywhere).

## Animations
- Shared values are read and written with `.get()` / `.set()`, never `.value` (React Compiler friendly, one style).
- **No Reanimated layout animations** (`entering=`, `exiting=`, `layout={…}`): on the emulator they sometimes never
  start and leave content at opacity 0 (CI walks runs 13/16/22). Use explicit shared values (`useSharedValue` +
  `withTiming`/`withSpring` + `useAnimatedStyle`) — for a mount fade use `FadeInView` from `@fern/fern/ui`.
- Close a `Sheet` (it's a `Modal`) before navigating away from it; a Modal left open on a covered (frozen) screen
  doesn't come back intact.
