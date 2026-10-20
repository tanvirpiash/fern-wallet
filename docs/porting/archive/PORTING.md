# Porting guide: Kotlin (Ivy/Fern Wallet) → Expo / TypeScript

> **Archived (phase C2, 2026-10-20).** This guide, `PKGMAP.tsv` and `units/` describe the 1:1 port (iterations 1–8:
> one TS file per Kotlin file, `java.*`/`kotlin.*`/Compose emulation). That code is gone; the app is Expo-native —
> see `docs/porting/EXPO_NATIVE.md` and `AGENTS.md`. Kept for history only; paths below no longer exist.

> **Fresh UI (user decision, 2026-10-19):** the 1:1 rules below apply to **logic** (ViewModels, state, events, data,
> domain, DI). UI (`@Composable` screens/components/modals) is **not** ported 1:1 — it is designed fresh on the new
> design system (`docs/porting/DESIGN.md`, `src/fern/ui/**`, from iteration 3). Never migrate the legacy design; the
> already-ported legacy UI (`src/design`, `src/ui`, legacy theme/components/modals) is frozen. §7 below still describes
> the `src/compose` runtime the fresh UI is built on.

This project is a **1:1 port** of the Kotlin Android app in the parent folder (`..`, i.e. `/home/tanvir/ivy-wallet`). Every Kotlin source file has
exactly one TypeScript counterpart. Its path is listed in [`PKGMAP.tsv`](./PKGMAP.tsv), and that file is the
source of truth for file locations and import paths.

> **Goal: same behavior, same structure, same names.** A reviewer should be able to read a Kotlin file and its
> TS twin side by side, top to bottom. Keep declaration order, names, comments and `@Deprecated` notes
> (as `/** @deprecated … */`). Port logic exactly, quirks included. Do not "improve", refactor or simplify
> behavior. If the Kotlin code has a bug, port the bug and add a `// NOTE(port): …` comment.

The runtime that makes this possible already exists. **Read these files before porting:**

| Kotlin / Android | TypeScript runtime |
|---|---|
| kotlin stdlib helpers | `src/kotlin/Kotlin.ts`, `collections.ts`, `math.ts`, `equals.ts`, `UUID.ts`, `ValueClass.ts` |
| kotlinx.coroutines | Effect + `src/kotlin/coroutines.ts` (`CoroutineScope`) |
| java.time | `src/java/time.ts` (js-joda + locale-aware `DateTimeFormatter`) |
| java.math.BigDecimal | `src/java/math.ts` (Java scale semantics, Kotlin operators) |
| java.text / String.format | `src/java/text.ts` (`DecimalFormat`, `jFormat`) |
| java.util.Locale/Currency | `src/java/util.ts` |
| Hilt / Dagger | `src/di/Hilt.ts` (Effect `Context.Service` + `Layer`), `src/di/AppRuntime.ts` |
| Room | `src/android/room/Room.ts` (expo-sqlite) |
| kotlinx.serialization | `src/kotlinx/serialization.ts` (Effect `Schema`; `ListSerializer(T)` for top-level arrays) |
| Ktor client (`io.ktor.client`) | `src/io/ktor/client.ts` (`fetch`; plugins ContentNegotiation/Logging/HttpTimeout, `parameter`, `bearerAuth`, `setBody`, `submitForm`) |
| opencsv (`com.opencsv`) | `src/com/opencsv.ts` (`CSVReaderBuilder(StringReader(csv))…build().readAll()`) |
| DataStore | `src/androidx/datastore/preferences.ts` |
| Context / SharedPreferences / Toast / Log | `src/android/content/*`, `src/android/widget/Toast.ts`, `src/android/util/Log.ts` |
| Jetpack Compose | `src/compose/**` (see the Compose section) |
| `R.string` / `R.drawable` / `R.font` | `src/R` (generated from the Kotlin resources) |

Reference ports to imitate: `src/data/model/**` (complete), `src/data/db/entity/AccountEntity.ts`,
`src/data/db/dao/read/AccountDao.ts`, `src/data/db/dao/write/WriteAccountDao.ts`,
`src/data/db/IvyRoomDatabase.ts` and `src/data/di/RoomDbModule.ts`.

---

## 1. Files and imports

- `package com.ivy.a.b` + `Foo.kt` → `src/a/b/Foo.ts`, or `.tsx` if the file declares a `@Composable`. Always use the path in `PKGMAP.tsv`.
- Import with the alias: `import com.ivy.a.b.Foo` → `import { Foo } from '@ivy/a/b/Foo'`. Inside the same package, relative imports are fine.
- A Kotlin import of a **top-level function or extension** comes from the file that declares it. Find it by grepping the Kotlin sources (`grep -rn "fun .*\bname(" .. --include=*.kt --exclude-dir=fern-wallet-expo`), then map that file through PKGMAP.
- Use `import type` for type-only imports. This avoids runtime import cycles.
- Every `R` (`com.ivy.ui.R`, `com.ivy.design.R`, …) is the single merged `import { R } from '@ivy/R'`.
- Drop `@Preview` composables and preview-only helpers. Leave `// @Preview <Name> omitted` in their place.
- Don't port `@file:Suppress`, `@Keep`, `@Stable` or `@Immutable` (keep them as comments if useful).

## 2. Types and values

| Kotlin | TypeScript |
|---|---|
| `Int`, `Long`, `Double`, `Float` | `number` |
| `String`, `Char` | `string` |
| `Boolean` | `boolean` |
| `Unit` | `void` |
| `T?` | `T \| null`. Always use `null`, never `undefined`, for Kotlin nulls |
| `List<T>` / `MutableList<T>` | `readonly T[]` / `T[]` |
| `ImmutableList<T>` (kotlinx.collections) | `ImmutableList<T>` from `@ivy/kotlin/collections` (= `readonly T[]`) |
| `Set<T>` | `ReadonlySet<T>` / `Set<T>` |
| `Map<K, V>` | `ReadonlyMap<K, V>` / `Map<K, V>`. Use a real `Map`, not an object, unless keys are serialized JSON |
| `Pair<A,B>` / `a to b` | `readonly [A, B]` / `[a, b]` |
| `UUID` | `UUID` from `@ivy/kotlin/UUID` (lowercase string). `UUID.randomUUID()` and `UUID.fromString()` exist |
| `BigDecimal` | `BigDecimal` from `@ivy/java/math`. Operators: `a + b` → `a.plus(b)`, `a / b` → `a.div(b)` (keeps the dividend's scale!), `x.toBigDecimal()` → `toBigDecimal(x)` |
| `LocalDateTime`, `Instant`, `LocalDate`, `ZoneOffset`, `ChronoUnit`, … | same names from `@ivy/java/time` (js-joda, same API: `plusDays`, `isBefore`, `atZone`, …). Formatting: `dt.format(f)` → **`f.format(dt)`** (typings) |
| `kotlin.Result` / `runCatching {}` | `KResult` / `runCatching` from `@ivy/kotlin/Kotlin` (**non-suspend code only**) |

Numbers and strings:
- Integer division `a / b` on Ints → `idiv(a, b)`. `Double.toInt()` → `toInt(x)` and `roundToInt()` → `roundToInt(x)` from `@ivy/kotlin/math`.
- `Double.toString()`, when the text is shown or persisted → `doubleToString(x)` (`1.0`, not `1`). `toDoubleOrNull()` → `toDoubleOrNull(s)`.
- `"%.2f".format(x)` / `String.format(...)` → `jFormat('%.2f', x)`. With an explicit locale → `jFormatLocale(locale, …)`.
- `DecimalFormat("#,##0.00").format(x)` → `new DecimalFormat('#,##0.00').format(x)`.
- `s.isBlank()` / `isNotBlank()` / `isNullOrBlank()` → `isBlank(s)` / `isNotBlank(s)`. `uppercase()` → `toUpperCase()`.
- String templates → template literals.

Null handling:
- `a ?: b` → `a ?? b`. `a?.b` → `a?.b ?? null`, but only when the value is stored or returned, so `undefined` never leaks.
- `x!!` → `nn(x)` (it throws like Kotlin). Don't use TS `!` (it doesn't throw).
- `x?.let { f(it) }` → `x != null ? f(x) : null`. `also`/`apply`/`run`/`with`: inline the code.
- `require(c) { msg }`, `check`, `error(msg)`, `requireNotNull`, `TODO()` → the same names from `@ivy/kotlin/Kotlin`.

Collections: use native array methods when they match exactly (`map`, `filter`, `some`=`any`, `every`=`all`,
`find`=`firstOrNull{}`, `flatMap`, `includes`=`contains` for primitives). Otherwise use the helpers in
`@ivy/kotlin/collections`: `sumOf`, `groupBy` (returns a `Map`), `associateBy`, `sortedBy` (stable),
`sortedByDescending`, `maxByOrNull`, `firstOrNull`, `mapNotNull`, `filterNotNull`, `distinctBy`, `partition`,
`chunked`, `zip`, `takeLast`, `joinToString`, `getOrPut`, `until`/`rangeTo` (for `0 until n` loops).
**Data-class equality**: `a == b` on data classes/lists → `kEquals(a, b)`; `list.contains(dataObj)` → `kContains`;
`distinct()` → `kDistinct`. Kotlin `==` on value classes, primitives, strings and enums → `===`.

## 3. Declarations

### Data classes → `interface` + same-named factory
```ts
// data class Foo(val a: Int, val b: String? = null)
export interface Foo { readonly a: number; readonly b: string | null }
export function Foo(p: Omit<Foo, 'b'> & { b?: string | null }): Foo { return { b: null, ...p }; }   // defaults
export function Bar(p: Bar): Bar { return p; }                                                      // no defaults
```
- Constructor call `Foo(a = 1)` / `Foo(1)` → `Foo({ a: 1 })`, always with named fields.
- `foo.copy(a = 2)` → `{ ...foo, a: 2 }`.
- **Members declared in a data class body** (methods, and computed `val`s with getters) → exported functions in
  the same file, named like the member, taking `self` first: `foo.total()` → `total(foo)`, `foo.isEmpty` →
  `isEmpty(foo)`. This rule is deterministic, so callers in other modules can rely on it. (A data class body
  `val x = expr` *stored* property → a normal field computed in the factory.)
- **Exception — interface methods:** if a data class *implements an interface whose members are methods* (e.g. legacy
  `com.ivy.wallet.domain.data.Reorderable` with `getItemOrderNum()` / `withNewOrderNum(n)`), the factory must also attach
  those overriding methods to the returned object (callers use them polymorphically through the interface). Keep the
  free-function exports too.
- Regular (non-data) classes stay `class`es: `Foo(a)` → `new Foo(a)`, and members stay methods.

### Value classes → interned objects (`@ivy/kotlin/ValueClass`)
`@JvmInline value class AccountId(val value: UUID)` → interface plus `valueClass<AccountId, UUID>('AccountId', 'value')`.
Equal values give the **same object**, so `===`, `Map` keys and `.value` access behave like Kotlin. Value classes
with a private constructor and an `Exact` companion follow `src/data/model/primitive/*`.

### Sealed classes/interfaces → tagged unions (`_tag`, Effect convention)
```ts
// sealed interface AccountsEvent { data class OnReorder(val list: List<X>) : AccountsEvent; data object Close : AccountsEvent }
export type AccountsEvent = AccountsEvent.OnReorder | AccountsEvent.Close;
export namespace AccountsEvent {
  export interface OnReorder { readonly _tag: 'OnReorder'; readonly list: readonly X[] }
  export function OnReorder(p: Omit<OnReorder, '_tag'>): OnReorder { return { _tag: 'OnReorder', ...p }; }
  export interface Close { readonly _tag: 'Close' }
  export const Close: Close = { _tag: 'Close' };
}
// when (e) { is AccountsEvent.OnReorder -> … }  →  switch (e._tag) { case 'OnReorder': … }
// e is AccountsEvent.Close                      →  e._tag === 'Close'
```
For top-level sealed hierarchies (variants declared at file top level, like `Transaction`), export the variants
at top level (see `src/data/model/Transaction.ts`). Use `_tag` values equal to the Kotlin class name. If two
different sealed hierarchies would be mixed in one union, prefix the tag (`'Screen.Main'`).

### Enums → string enums named exactly like Kotlin (persisted by `name`)
```ts
export enum TransactionType { INCOME = 'INCOME', EXPENSE = 'EXPENSE', TRANSFER = 'TRANSFER' }
```
- `.name` → the value itself.
- `.ordinal` → `Object.values(E).indexOf(v)`.
- `values()`/`entries` → `Object.values(E)`.
- `valueOf(s)` → `E[s as keyof typeof E]` (throw if undefined).

Enums with constructor properties or methods → a `class` with `static readonly` instances plus `name`,
`ordinal` and `values()`. Keep the same member names.

### Objects, companions, interfaces
- `object Foo { … }` → `export const Foo = { … }`, or a class with `static` members if it has state or inheritance.
- `companion object` → `static` members.
- `const val X = …` → `static readonly X` or `export const X`.
- `interface` → TS `interface`. If it's injected, also export an `Injectable` with the same name (see DI).
- `abstract class` / `open class` → `class`. Use `override` where Kotlin does (`noImplicitOverride` is on).

### Extension functions/properties → plain functions with the receiver first, named `self`
```ts
// fun Double.format(currency: String): String      →  export function format(self: number, currency: string): string
// call: amount.format(cur)                          →  format(amount, cur)
// val Transaction.isIncome get() = …                →  export function isIncome(self: Transaction): boolean
```
- Kotlin **overloads with the same name in the same file** → one TS function with overload signatures and runtime dispatch (`typeof`, `instanceof`, `._tag`).
- Same name in **different files** → keep the name in each file. Callers import from the file matching the receiver type.
- **Exception, `Modifier` extensions**: `fun Modifier.foo(…): Modifier` is added to `ModifierImpl.prototype` with module augmentation, so the call syntax stays `.foo(…)` (see the Compose section).

### Operators
`operator fun invoke(x)` → method `invoke(x)`; call sites `act(x)` → `act.invoke(x)` (e.g. FRP `Action`s:
`accountDataAct(input)` → `yield* this.accountDataAct.invoke(input)`). Other operators become methods with the
Kotlin operator name: `a + b` → `a.plus(b)`, `a[i]` → `a.get(i)`, `x in c` → `c.contains(x)`, `a < b` → `a.compareTo(b) < 0`.

### Legacy FRP (`com.ivy.frp`) — cross-unit contract
- `suspend () -> O` → `() => Effect.Effect<O>`; `suspend (A) -> B` → `(a: A) => Effect.Effect<B>`; non-suspend `(A) -> B` stays `(a: A) => B`.
- `abstract class Action<I, O>`: `abstract willDo(input: I): Effect.Effect<O>` (Kotlin receiver `I.willDo()` becomes a parameter) and `invoke(input: I): Effect.Effect<O>`. `io/computation/ui/asyncIo` helpers just run their argument.
- `abstract class FPAction<I, O> extends Action<I, O>`: `protected abstract compose(input: I): () => Effect.Effect<O>`. Inside `compose`, receiver-implicit member access (`x`, `this.x` meaning the input) becomes `input.x`.
- Infix composition chains (Composition*.kt): `a then b then c` → `then(a, b, c)`. `then` is **variadic and left-folding**. Each step may be an `Action` (invoked with `.invoke`), a function returning an `Effect`, or a plain function returning a value. Other infix combinators keep their names as plain functions, nested left to right: `a thenMap f then g` → `then(thenMap(a, f), g)`. `suspend { body }` → `() => Effect.gen(function* () { body })`. A function reference `::foo` → `foo` (or `(x) => this.foo(x)` for members).

### Prototype-augmented extensions (cross-unit contract)
Only two kinds of Kotlin extension keep their method-call syntax. Callers must add the **side-effect import** of
the declaring file:
- `fun Modifier.xyz(…)` (any file) → `.xyz(…)`. Kotlin `import com.ivy.foo.xyz` → `import '@ivy/foo/<DeclaringFile>';`
- `TextStyle.style(color = …, fontWeight = …, textAlign = …)` and `TextStyle.colorAs(c)` from
  `com.ivy.design.l0_system` (TypographyExt.kt) → `UI.typo.b1.style({ color: …, fontWeight: … })`, with
  `import '@ivy/design/l0_system/TypographyExt';`

Augmentations that exist (import the declaring file for its side effect):
| Method | Declared in (side-effect import) |
|---|---|
| `TextStyle.style({color?, fontWeight?, textAlign?})`, `TextStyle.colorAs(c)` | `@ivy/design/l0_system/TypographyExt` |
| `Modifier.thenIf(cond, (m) => …)`, `.thenWhen((m) => …)`, `.clickableNoIndication(source, onClick)` | `@ivy/design/utils/Compose` |
| `Modifier.ivyPadding(p)` | `@ivy/design/utils/Padding` |
| `Modifier.clipBackground(bg)`, `Modifier.backgroundOf(bg)` (**Kotlin `.background(background: Background)` → `.backgroundOf(bg)`**) | `@ivy/design/l1_buildingBlocks/data/Background` |
| `Modifier.animateContentSize()` | `@ivy/compose/animation` |
(Units list further augmentations in STATUS.md "Open issues" as they report them.)

Every other extension is a plain function (`fn(self, …)`).

## 4. Effects: suspend, coroutines, Flow, Arrow (Effect v4)

Effect is the backbone for anything asynchronous, fallible or injected. Use **deep imports**:
`import * as Effect from 'effect/Effect'`, `'effect/Stream'`, `'effect/Result'`, `'effect/Option'`, …
(Metro has no tree shaking). **Effect v4 renamed many v3 APIs. Check `node_modules/effect/dist/<Module>.d.ts` before using an API you aren't sure of.**

| Kotlin | Effect |
|---|---|
| `suspend fun f(a: A): T` (in a class) | `f(a: A): Effect.Effect<T> { return Effect.gen({ self: this }, function* () { … }); }`. Use `this` inside the generator |
| top-level `suspend fun f(a: A): T` | `export function f(a: A): Effect.Effect<T> { return Effect.gen(function* () { … }); }` |
| `val x = f()` inside suspend code | `const x = yield* f()` |
| non-suspend function that calls nothing suspend | stays a plain function (pure code stays pure) |
| `withContext(Dispatchers.IO) { body }`, `ioThread {}`, `computationThread {}` | just `body` (no dispatchers in JS) |
| `coroutineScope { listOf(async { a() }, async { b() }).awaitAll() }` | `yield* Effect.all([a(), b()], { concurrency: 'unbounded' })` |
| `delay(300)` | `yield* Effect.sleep('300 millis')` |
| `viewModelScope.launch { … }` | `this.viewModelScope.launch(Effect.gen({ self: this }, function* () { … }))` |
| `scope.launch {}` → `Job`; `job.cancel()` | `const job = scope.launch(eff); job.cancel()` |
| `GlobalScope.launch` / fire-and-forget | `runFork(eff)` from `@ivy/di/AppRuntime` |
| `Mutex().withLock { }` | `const mutex = Semaphore.makeUnsafe(1)` (`effect/Semaphore`); `mutex.withPermits(1)(eff)` |
| `try { a() } catch (e: Exception) { b(e) }` around suspend calls | `yield* tryCatch(a(), (e) => b(e))` (see below) |
| `throw X` inside suspend code | `return yield* Effect.die(new X(…))` (a defect, like an unchecked exception) |
| non-suspend `try/catch` | plain `try/catch` |

**Exceptions.** Kotlin exceptions are unchecked, so Effect *defects* model them (DB/IO effects use `Effect.promise`,
which turns rejections into defects). Where Kotlin catches exceptions around suspend code, use
`tryCatch(effect, handler)` from `@ivy/kotlin/coroutines`. It catches typed failures **and** defects (not
interruption), like `catch (e: Exception)`, and passes the original error object. `runCatching { suspendCall() }`
→ `runCatchingEffect(effect)`, which gives `KResult<A>`.

**Flow**
| Kotlin | Effect |
|---|---|
| `Flow<T>` | `Stream.Stream<T>` |
| `flow { emit(x) }` | `Stream.fromEffect(...)` / `Stream.make(...)` / `Stream.callback(...)` |
| `MutableStateFlow(x)` / `.value` | `SubscriptionRef.make(x)`, then `SubscriptionRef.get`/`set`/`update`; in classes, create it with `Effect.runSync(SubscriptionRef.make(x))` |
| `stateFlow` (as Flow) | `SubscriptionRef.changes(ref)` |
| `MutableSharedFlow<T>()` / `emit` | `PubSub.unbounded<T>()` / `PubSub.publish`, read with `Stream.fromPubSub(pubsub)` |
| `.map {}` `.filter {}` `.distinctUntilChanged()` | `Stream.map`, `Stream.filter`, `Stream.changes` |
| `combine(a, b) { x, y -> }` | `Stream.zipLatest(a, b)` + `Stream.map`, or `Stream.zipLatestAll` |
| `.collect {}` | `yield* Stream.runForEach(s, (v) => Effect…)` |
| `.collectLatest {}` / `flatMapLatest` | `Stream.switchMap(s, (v) => Stream.fromEffect(…))` + `Stream.runDrain` |
| `.first()` | `Stream.runHead(s)` (returns `Option`) |
| `collectAsState(initial)` in UI | `collectAsState(stream, initial)` from `@ivy/compose/runtime` |

**Arrow → Effect**
| Arrow | Effect |
|---|---|
| `Either<L, R>` | `Result.Result<R, L>`. **Order flips: success first** |
| `Either.Right(x)` / `x.right()` | `Result.succeed(x)` |
| `Either.Left(e)` / `e.left()` | `Result.fail(e)` |
| `either { … }` (non-suspend body) | `Result.gen(function* () { … })` |
| `either { … }` (suspend body) | `Effect.result(Effect.gen(function* () { … }))` (→ `Effect<Result<R, L>>`) |
| `x.bind()` | `yield* x` inside `Result.gen`; inside `Effect.gen` use **`yield* Effect.fromResult(x)`** (v4 rejects yielding a `Result` directly) |
| `ensure(c) { e }` | `if (!(c)) return yield* Result.fail(e)` (or `Effect.fail(e)` in `Effect.gen`) |
| `ensureNotNull(x) { e }` | `if (x == null) return yield* Result.fail(e)` |
| `raise(e)` | `return yield* Result.fail(e)` / `Effect.fail(e)` |
| `is Either.Left` / `.value` | `Result.isFailure(r)` / `r.failure` |
| `is Either.Right` / `.value` | `Result.isSuccess(r)` / `r.success` |
| `.getOrNull()` / `.getOrElse {}` / `.fold({}, {})` / `.mapLeft {}` / `.map {}` | `Result.getOrNull(r)` / `Result.getOrElse(r, f)` / `Result.match(r, { onFailure, onSuccess })` / `Result.mapError` / `Result.map` |
| `Option`, `Some`, `None`, `x.toOption()` | `Option` (`effect/Option`): `Option.some`, `Option.none()`, `Option.fromNullishOr(x)` |
| `NonEmptyList` | `NonEmptyReadonlyArray` (`effect/Array`), or `readonly [T, ...T[]]` |

## 5. Dependency injection (Hilt → Effect)

Read the header of `src/di/Hilt.ts` and the reference ports.

- Every injectable `X` exposes `X.Tag` (service key) and `X.layer` (a `Layer` that builds it and already provides its dependencies). **Annotate it explicitly** (`static readonly layer: Layer.Layer<X>`, `export const X: Injectable<X>`). The annotation breaks type cycles and lets the compiler check the graph.
- `@Inject constructor` class:
  ```ts
  export class AccountRepository {
    static readonly Tag = Context.Service<AccountRepository>('com.ivy.data.repository.AccountRepository');
    static readonly layer: Layer.Layer<AccountRepository> = injectable(AccountRepository.Tag,
      () => [AccountMapper, AccountDao] as const,
      (mapper, accountDao) => new AccountRepository(mapper, accountDao));
    constructor(private readonly mapper: AccountMapper, private readonly accountDao: AccountDao) {}
  }
  ```
  The Tag key is the fully-qualified Kotlin name. Constructor parameters stay identical and in the same order. Drop `@ApplicationContext` (inject `Context` from `@ivy/android/content/Context`). `@Singleton` needs nothing extra (every layer is a singleton).
- Interface bound in a Hilt module: `export interface TimeProvider {…}` plus
  `export const TimeProvider: Injectable<TimeProvider> = binding<TimeProvider>('com.ivy.base.time.TimeProvider', () => BaseHiltBindings.bindTimezoneProvider);`
- Hilt `@Module`: `export const XModule = hiltModule({ name: () => binds(Iface, Impl) | provides(T, () => [deps] as const, (deps) => …) | providesEffect(…) })`. Use the same member names as the Kotlin `@Provides`/`@Binds` functions.
- **ViewModels** (`@HiltViewModel`): extend `ComposeViewModel` or `ViewModel` from `@ivy/compose/viewmodel`, and declare `static readonly make = viewModelFactory(() => [deps] as const, (…) => new VM(…))` plus `static readonly deps = viewModelDeps(() => [deps])`. The UI gets one with `screenScopedViewModel(VM)` / `hiltViewModel(VM)`.
- `@AssistedInject`, `EntryPoint`, `@HiltWorker`: keep the shape and leave a `// NOTE(port):` where Hilt magic is replaced.

## 6. Room, DataStore, serialization

- `@Entity` + `@Serializable` data class → `entity<T>(tableName, primaryKeys, { …Field specs })` (see `AccountEntity.ts`).
  - Field kinds: `Field.string()`, `.double()`, `.int()`, `.long()`, `.boolean()`, `.uuid()`, `.instant()` (epoch millis), `.localDateTime()` (legacy UTC epoch millis), `.enumOf(Enum)`.
  - Modifiers: `.nullable()`, `.default(v | () => v)` (same defaults as Kotlin!), `.named('serialName')` when `@SerialName` differs.
  - Plain `@Serializable` (non-entity) → `serializable<T>({ … })`. `json.decodeFromString<T>(s)` → `T.decodeFromString(s)`, `json.encodeToString(v)` → `T.encodeToString(v)`. These are kotlinx-exact: unknown keys are ignored, lenient parsing, defaults are not encoded.
- `@Dao` interface → TS interface (methods return `Effect`) + `Injectable` binding + a `X_Impl` class in the same file (what Room generates). Keep the **SQL verbatim**. `:param` binds from an object; list params expand automatically. Helpers on `RoomDatabase`: `query`, `queryOne`, `queryScalar`, `queryColumn`, `execute`, `upsert` (`@Upsert`), `insertReplace` (`@Insert(REPLACE)`), `delete`, `flow` (Room `Flow` queries → `Stream`), `withTransaction`.
- `Migration(a, b) { migrate(db) }` → `class … extends Migration` from `@ivy/android/room/Room`, with the same `execSQL` calls (synchronous).
- DataStore: `@ivy/androidx/datastore/preferences` (`dataStoreOf(context, name)`, `booleanPreferencesKey`, `.data` Stream, `.edit((p) => p.set(k, v))`).
- `SharedPreferences`: `context.getSharedPreferences(name, mode)` works as on Android.

## 7. Jetpack Compose → `src/compose`

UI is ported with a Compose-compatible layer on React Native, so composables translate almost literally:

```tsx
// @Composable fun AccountCard(account: Account, modifier: Modifier = Modifier, onClick: () -> Unit) { Column(modifier.padding(16.dp).clickable { onClick() }) { Text(account.name.value, style = UI.typo.b1) } }
export const AccountCard = composable(function AccountCard({ account, modifier = Modifier, onClick }: {
  account: Account; modifier?: ModifierImpl; onClick: () => void;
}) {
  return (
    <Column modifier={modifier.padding(16).clickable(() => onClick())}>
      <Text text={account.name.value} style={UI.typo.b1} />
    </Column>
  );
});
```

- **Every `@Composable` function returning UI** → `export const X = composable(function X(props) { … })` (non-exported for `private`). `composable` is a MobX `observer`, so reading `mutableStateOf` state re-renders, like recomposition.
- Parameters become one props object with the **same names and defaults**. Call sites use JSX with named props. Positional Kotlin args map to parameter names.
- Composable **lambda parameters**:
  - The trailing content lambda (`content: @Composable () -> Unit`, or with a scope receiver like `ColumnScope.() -> Unit`) → `children?: ReactNode`.
  - Other composable lambdas (`PrimaryAction: @Composable () -> Unit`, `itemContent: @Composable (T) -> Unit`) → render-prop functions, called as `{PrimaryAction()}` / `{itemContent(item)}`.
  - If a lambda body uses hooks (`remember`, `LaunchedEffect`, `stringResource` is fine), extract it into a small `composable` component.
- `@Composable` functions that **return a value** (e.g. `fun rememberX(): X`, `@Composable fun foo(): Color`) → plain functions called during render. They're hooks, so obey hook rules.
- **Rules of hooks**: Compose allows `remember` inside `if`; React does not. Hoist hook calls (`remember`, `LaunchedEffect`, `DisposableEffect`, `rememberCoroutineScope`, `animate*AsState`, …) to the top of the component, or move the conditional part into its own component. Reading composition locals (`UI.colors`, `LocalX.current`, `MaterialTheme.colorScheme`) is allowed anywhere during render (React 19 `use()`).
- Units: drop `.dp`/`.sp` (`16.dp` → `16`). `Dp` is `number`.
- Layout: `Box`, `Column`, `Row`, `Spacer`, `BoxWithConstraints`, `FlowRow` (`@ivy/compose/foundation/layout`); `LazyColumn`/`LazyRow` with a scope callback (`@ivy/compose/foundation/lazy`, see its header); `Canvas` (`foundation/canvas`); `Text` + text styles (`@ivy/compose/text`); `BasicTextField`/`TextFieldValue`/`FocusRequester`/keyboard options (`@ivy/compose/textinput`); `Image`/`Icon`/`painterResource`/`Icons` (`@ivy/compose/image`); animations (`@ivy/compose/animation`); Material3 (`@ivy/compose/material3`); platform locals and `BackHandler` (`@ivy/compose/platform`); state/effects (`@ivy/compose/runtime`); graphics (`@ivy/compose/ui/graphics`); `Modifier` (`@ivy/compose/ui/Modifier`); `Alignment`/`Arrangement`/`PaddingValues` (`@ivy/compose/ui/Alignment`).
- **Modifier**: chains are 1:1: `Modifier.padding(horizontal = 16.dp)` → `Modifier.padding({ horizontal: 16 })`; `.clickable { }` → `.clickable(() => { })`; `.background(color, shape)`. Scope modifiers (`weight`, `align`, `matchParentSize`) work wherever the parent is a `Row`/`Column`/`Box`.
  - Custom `fun Modifier.foo(...)`: add it with module augmentation **in the file that declares it**:
    ```ts
    declare module '@ivy/compose/ui/Modifier' { interface ModifierImpl { foo(x: number): ModifierImpl } }
    ModifierImpl.prototype.foo = function foo(this: ModifierImpl, x: number): ModifierImpl { return this.padding(x); };
    ```
    Callers then need `import '@ivy/<that file>';` (a side-effect import) so the method exists.
  - `Modifier.layout { measurable, constraints -> … }` / custom draw / `pointerInput` with complex math: approximate with `offset`, `graphicsLayer`, `onSizeChanged` and state, `drawBehind`, or `pointerInput` (`detectTapGestures`/`detect*DragGestures` are supported). Add `// NOTE(port): …`.
- State: `var x by mutableStateOf(v)` in a class → `private readonly x = mutableStateOf(v)` and use `this.x.value`. In a composable, `var x by remember { mutableStateOf(v) }` → `const x = remember(() => mutableStateOf(v))` and use `x.value`. `val (v, setV) = remember {…}` → `component1()`/`component2()` or `.value`.
- `LaunchedEffect(k) { suspend… }` → `LaunchedEffect([k], () => Effect.gen(function* () { … }))`. `DisposableEffect(k) { …; onDispose { } }` → `DisposableEffect([k], () => { …; return () => { … }; })`.
- `stringResource(R.string.x, a)` → `stringResource(R.string.x, a)` from `@ivy/compose/resources`. `context.getString(R.string.x, a)` works as is.
- `painterResource(R.drawable.x)` → `painterResource(R.drawable.x)`. Dynamic lookup `context.resources.getIdentifier(name, "drawable", pkg)` → `drawableIdentifier(name)` (null if missing).
- `Color(0xFF…)` → `Color(0xFF…)`; `color.copy(alpha = .5f)` → `color.copy({ alpha: 0.5 })`; `Color(argbInt)` and `.toArgb()` work with DB ints.
- Receiver scopes (`BoxWithConstraintsScope.Foo()`, `ColumnScope.Foo()`): drop the receiver. Read `maxWidth`/`maxHeight` with `useBoxWithConstraintsScope()`.
- **Modals / overlays**: a composable that renders overlay roots into its parent Box (anything built on `IvyModal`,
  `EditBottomSheet`, custom sheets/dialogs) is declared with **`overlayComposable(function X(…) {…})`** instead of
  `composable(...)` — the parent Box then always overlays it full-size on top, regardless of child order.
- **Box children**: the first child is in flow, later children are overlaid. A composable that emits several roots into a parent `Box` (e.g. modals) must position them itself (`Modifier.matchParentSize()`, `fillMaxSize()`, `align(...)`).
- `LocalView.current` → `rootView`-like object (`hideKeyboard()`, `addKeyboardListener`); `hideKeyboard(view)` helpers keep their names.
- `Toast.makeText(context, msg, LENGTH_SHORT).show()` works as is (`@ivy/android/widget/Toast`).
- Android-only APIs (Intents, `startActivity`, file pickers, sharing, notifications, WorkManager, biometrics, Google Sign-In): use the Expo modules already installed (`expo-document-picker`, `expo-sharing`, `expo-file-system`, `expo-notifications`, `expo-background-task`, `expo-local-authentication`, `@react-native-google-signin/google-signin`, `expo-linking`, `expo-intent-launcher`). Keep the Kotlin function names. Add `// NOTE(port): …` describing the platform replacement.

### Navigation → Expo Router (user decision 2026-10-19)

Kotlin's own `Navigation` back stack (`navigateTo`/`back`/`resetBackStack`, `NavigationRoot`, `IvyNavGraph`) is **not
ported**: navigation is Expo Router (native stack). One route file per screen in `src/app/` (`_layout.tsx` =
`RootActivity` around the `<Stack>`); paths and arguments live in `Routes` (`src/navigation/Screens.ts`), helpers in
`src/navigation/routing.tsx`.

| Kotlin | TypeScript |
|---|---|
| `nav.navigateTo(SettingsScreen)` (no arguments) | `router.push(Routes.settings)` |
| `nav.navigateTo(EditTransactionScreen(id, type))` | `router.push(Routes.editTransaction.href({ initialTransactionId: id, type }))` |
| `nav.back()` | `router.back()` |
| `nav.resetBackStack(); nav.navigateTo(X)` | `resetTo(<href of X>)` |
| `nav.backStackEmpty()` | `!router.canGoBack()` |
| `nav.onBackPressed[screen] = { … }` | VM `onBackPressed(): boolean` + `useBackHandler(() => viewModel.onBackPressed())` in the screen |
| `@Inject navigation: Navigation` | removed (use the imperative `router` from `expo-router`) |

- Screens with arguments keep their Kotlin data class as the argument type (`viewModel.start(screen)`); the route file
  reads it with `Routes.x.useScreen()`. Arguments are URL params (`P` codecs); lists of objects go through an
  in-memory payload (`P.payloadList`).
- New screen: add it to `Routes`, add `src/app/<path>.tsx` rendering it inside `<RestartOnFocus>` (Kotlin re-runs a
  screen's "on start" whenever it's shown again).
- Deep links (shortcuts, notifications) are intents for `RootViewModel`; `src/app/+native-intent.tsx` keeps
  Expo Router from routing them.

## 8. Quality bar

- `bun run typecheck` (app program `tsconfig.app.json` without Node types, then the whole project incl. tests) must report
  **no errors**. Don't create stubs for other people's files.
- Don't use `any`, except where noted in the runtime. Prefer exact types mirroring Kotlin.
- Don't use `// @ts-ignore`. Use `// NOTE(port): …` to explain any deviation.
- Keep each file's top-level order and names identical to Kotlin, so reviews can diff side by side.
- If something in the runtime (`src/compose`, `src/kotlin`, `src/java`, `src/android`, `src/di`, …) is missing or wrong, **don't patch it from a feature file**. Report it in your final message with the exact API you needed.

## 9. Tests (wave E, iteration 5)

Kotlin unit tests are ported 1:1 to **vitest** (`bun run test`), next to the code: `src/a/b/FooTest.test.ts` (PKGMAP).
- Test-only helpers without test cases (`ArbAccountEntity.kt`, `ValueUtil.kt`, `FakeViewModel.kt`, …) keep the plain
  name (`src/data/ArbAccountEntity.ts`) so vitest doesn't collect them. `shared/data/model-testing` (main) →
  `src/data/model/testing/*.ts`. Paparazzi screenshot tests are **dropped** (they snapshot the legacy UI; Fresh UI).
- Structure: one `describe('<KotlinClassName>', …)` per test class; each `@Test fun \`name\`()` → `it('name', …)`
  with the **same name**; `@Before` → `beforeEach`; keep the given/when/then comments and test order.
- JUnit `@TestParameter` / Kotest `withData` / `forAll(row(...))` → `it.each` / `describe.each` with the same rows.
- Kotest property tests (`checkAll`, `forAll`, `Arb.*`) → **fast-check** (`fc.assert(fc.property(...))`, or
  `fc.asyncProperty` for suspend bodies). Kotest `Arb.x()` → fast-check arbitraries with the same ranges/edge cases;
  custom Arbs from `model-testing` → `@ivy/data/model/testing/*` exports (receiver-first: `Arb.account()` → `arbAccount()`
  or the name the fixture file exports — read it). Keep default iteration counts (Kotest 1000 → `{ numRuns: 1000 }`
  only if the Kotlin test sets it; else fast-check default 100 is fine).
- Assertions: `shouldBe` → `expect(x).toEqual(y)` (data classes compared structurally; use `kEquals` from
  `@ivy/kotlin/equals` where class instances/value classes need Kotlin equality), `shouldBeInstanceOf<T>` → `_tag`
  checks, `Either`/`Result` → check `_tag` + value. `runTest { }` → `async () => { await Effect.runPromise(...) }`.
- Mocks: mockk `mockk<T>()` / `every { }` / `coEvery { }` / `coVerify { }` → `vi.fn()` objects typed as the service
  shape (`{ findAll: vi.fn(() => Effect.succeed([...])) } as unknown as T` is acceptable in tests only), `verify`
  → `expect(fn).toHaveBeenCalledWith(...)`. `relaxed = true` → fill the methods the test reaches.
- Node has no native Expo / React Native modules: stubs live in `test/stubs/*` and are aliased in `vitest.config.mts`,
  so any logic / ViewModel module (Hilt graph, `Context`, `@ivy/R`, Room, DataStore) imports on Node **without
  per-test `vi.mock`s** (`test/viewmodel-imports.test.ts` guards this). Use `vi.mock` only for behaviour a test needs.
  - `expo-sqlite` runs on `node:sqlite` (androidTest DB tests run as plain vitest tests); `expo-file-system` on
    `node:fs` (shared per-worker sandbox); `expo-sqlite/kv-store`, `expo-crypto`, `expo-localization` (en-US),
    `expo-application` are small in-memory fakes.
  - `react-native` (`test/stubs/react-native.ts`): components are host elements named after themselves
    (`<View>` → `'View'`, via `test/stubs/host.ts`) so react-test-renderer trees stay readable; `FlatList` renders
    every item; APIs are inert Android defaults (`Platform.OS = 'android'`, 411×891 dp @2.625x, light scheme,
    `AppState` active). Spy on them (`vi.spyOn(Linking, 'openURL')`) to assert calls. Same pattern for
    `react-native-svg` / `-safe-area-context` (zero insets) / `-gesture-handler` / `-worklets`,
    `@react-native-community/datetimepicker`, `@react-native-google-signin/google-signin` (user cancels).
  - `react-native-reanimated`: animations jump to their target (`withTiming(v)` → `v`, callbacks fire at once),
    `useAnimatedStyle(fn)` evaluates `fn`, shared values are `{ value }`, layout animations are chainable no-ops.
  - Other Expo modules are inert (`expo-linking` with a real `parse`, `-local-authentication` no biometrics,
    `-notifications`, `-background-task`, `-task-manager`, `-status-bar`, `-font` loaded, `-splash-screen`;
    one-call modules `-haptics` / `-intent-launcher` / `-screen-capture` / `-sharing` / `-store-review` /
    `-document-picker` share `test/stubs/expo-misc.ts`, the user cancels every picker).
  - Metro asset `require('…/x.png' | '.ttf' | …)` becomes `{ uri: 'file:///abs/path' }` (vite plugin
    `nativeAssets`); `@expo-google-fonts/*` and `lucide-react-native` are inlined so their imports hit the stubs.
  - `__DEV__` is `true`.
  - Vite's module runner treats a module that exports `then` as a thenable and hangs its importers; the plugin
    `thenableExports` renames `src/frp/Composition*.ts`'s `then` to `__then` **in the test build only**.
  - When `src/` starts importing a new native package or API member, extend the stub (keep it inert and typed).
- TypeScript: `tsconfig.json` is the whole project (app + tests, Node types; editors and `oxlint --type-aware` use
  it); `tsconfig.app.json` is the app alone with `types: []` and without tests / test-only helpers (`*.test.ts(x)`,
  `src/**/testing/**`, `src/data/Arb*.ts`, `src/data/TestResourceUtil.ts`, `src/domain/{ArbTransactionsUtil,ValueUtil}.ts`,
  `src/domain/model/StatSummaryAssertion.ts`), so app code can't use Node APIs. `bun run typecheck` runs both. A new
  test-only helper (plain name, PKGMAP kind `test`) goes into `tsconfig.app.json`'s `exclude`.
- **A failing test is a port bug until proven otherwise**: fix the ported source 1:1 with Kotlin (log it), never weaken
  the test. If the Kotlin behavior itself is what the test checks and JS can't match it (e.g. Double formatting),
  keep the test, adapt minimally and add `// NOTE(port): …`.
