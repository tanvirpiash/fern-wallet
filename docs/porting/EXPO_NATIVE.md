# Expo-native conventions (iteration 9+)

The app moves from a 1:1 Kotlin emulation (Compose-on-MobX ViewModels, Room, Hilt on Effect, `java.*`/`kotlin.*`
shims) to Expo's / React's own architecture. Behaviour stays identical; the Kotlin code (`..`) and the current TS
remain the functional reference. Reference slice: `src/features/exchange-rates/` (data → logic → hook → screen).

## Stack
- **No Effect** in new code: `async`/`await`, `try`/`catch`, plain functions and ES modules. Old Effect code calls new
  code through a thin adapter (`Effect.promise(() => newFn())`, see `SyncExchangeRatesUseCase.ts`) until it's gone.
- **Database:** `@ivy/core/db/database` — `queryAll` / `queryFirst` / `queryScalar` / `queryColumn` for reads,
  `execute` / `executeMany` / `clearTables` / `transaction` for writes (serialized; they announce the changed table).
  SQL is the Kotlin `@Query` text **verbatim** with `:name` params (lists expand). Never open another connection.
- **Settings:** `@ivy/core/storage/prefs` (`prefs.getBoolean(PrefKey.x, false)`) and
  `@ivy/core/storage/jsonStore` (`appDataStore`) — same keys/format as before (existing installs).
- **Screen state:** one `useXxxScreen()` hook per screen (`src/features/<f>/hooks/`):
  - DB-backed data → TanStack Query: `useQuery({ queryKey, meta: { tables: ['accounts', …] }, queryFn })`. Every
    write to a listed table refetches the query (`@ivy/core/query`), so screens never refresh by hand. Settings-backed
    queries: `meta: { settings: true }`. `staleTime` is Infinity (invalidation-driven).
  - UI-local state (search text, open sheets, form drafts) → `useState` / `useReducer` in the hook.
  - App-wide state → a small zustand store in `src/core/` (see `appGate.ts`).
  - Actions are plain `async` functions returned by the hook; validation failures → `showToast(msg)`
    (`@ivy/core/toast`).
- **Screens** are plain function components (no `composable`, no MobX, no `screenScopedViewModel`); route files in
  `src/app/` render them directly — **no `RestartOnFocus`** (Query keeps data fresh). Keep the Fern UI design as is.
- **Texts:** `t('key', …args)` from `@ivy/core/i18n`. **Navigation:** `router` + `Routes` (`src/navigation/Screens.ts`).
- **Dates:** js-joda stays (`LocalDateTime`/`Instant`); DB columns hold epoch millis — `LocalDateTime` columns are
  UTC-based (`localDateTimeToEpochMilli` / `epochMilliToLocalDateTime` in `@ivy/core/time/dbTime`), `Instant`
  columns are plain epoch millis. "Now", zone conversion, texts and periods are plain functions: `@ivy/core/time/clock`
  (`nowInstant()`, `today()`, `toLocalDateTime(instant)`, `toUTC(localDateTime)`; tests pin it with `setClock`),
  `…/format` (`formatDateTime(dt, { weekDay, time })`), `…/period` (`TimePeriod`, `toRange`, `toDisplayShort`);
  native dialogs are awaitable: `await pickDate({ initial })` / `pickTime()` (`…/pickers`, null = cancelled). **Money:** amounts are `number` (DB `REAL`); calculations that the Kotlin code did
  with `BigDecimal` keep using the existing decimal helpers until `core/money` replaces them.
- **IDs:** UUID strings (`Crypto.randomUUID()` from expo-crypto for new ids).

## Layout
```
src/features/<feature>/
  data/      one module per table: row type, row → model mapping, verbatim SQL (read + write)
  logic/     plain functions (ported from the live Kotlin Acts / *Logic / use cases)
  hooks/     useXxxScreen() — Query + local state + actions
  screens/   the Fern screens (moved from src/fern/screens/**), components local to the feature
src/core/    db, storage, i18n, query, appGate, toast, money, time
```
Shared tables live in the feature that owns them (`accounts`, `categories`, `transactions`, `planned`, `budgets`,
`loans`, `tags`, `settings`, `exchange-rates`); other features import them.

## Rules
- Data compat is not negotiable: same tables/columns/values (booleans 0/1, epoch-ms dates, enum names as TEXT), same
  backup JSON, same CSV formats.
- Port behaviour from the **live** code path (legacy Acts/Logic that the current ViewModels call), including Kotlin
  quirks that users can see; drop dead branches. Write a test for each data module (in-memory DB:
  `test/room/InMemoryRoom.ts`) and for non-trivial logic.
- When a feature is done: delete its ViewModel/state/event files, remove the VM from `IvyAndroidApp.viewModelLayers`
  and `test/viewmodel-imports.test.ts`, run `bun scripts/dead-files.mjs "$PWD"` and delete what it reports.
- Gates before every commit: `bun run typecheck`, `bun run lint` (0 errors), `bun run format`, `bun run test`.
  `bunx expo export` rewrites `tsconfig.json` → `git checkout tsconfig.json` afterwards.

## Bridges to not-yet-migrated code (`@ivy/core/legacy`)
- Shared domain logic that hasn't been ported yet (legacy Acts / `*Logic` in `src/wallet/domain`, `src/legacy`,
  `src/domain`) may be called from a hook or logic module with `await runLegacy(effect)` — resolve the service with
  `Effect.gen(function* () { const act = yield* SomeAct.Tag; return yield* act.invoke(…) })`. Don't copy shared logic
  into a feature; the domain pass ports it once.
- App-wide session state (selected period, start day of month, running theme, backup flag) is the zustand store
  `@ivy/core/appContext` (`useAppContext((s) => s.selectedPeriod)` in components, `useAppContext.getState()` anywhere,
  legacy Effect code included).

## Animations
- **No Reanimated layout animations** (`entering=`, `exiting=`, `layout={…}`): on the emulator they sometimes never
  start and leave content at opacity 0 (CI walks runs 13/16/22). Use explicit shared values (`useSharedValue` +
  `withTiming`/`withSpring` + `useAnimatedStyle`) — for a mount fade use `FadeInView` from `@ivy/fern/ui`.
- Close a `Sheet` (it's a `Modal`) before navigating away from it; a Modal left open on a covered (frozen) screen
  doesn't come back intact.
