This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

**bun only** (user decision 2026-10-19: package manager, script runner, CI; `bun.lock`). Never use npm/npx/yarn —
no `package-lock.json`.

```bash
bun install --frozen-lockfile  # install exactly bun.lock (what CI runs)
bunx expo install <package>    # ALWAYS use instead of bun add — resolves SDK-compatible versions
bunx expo start                # start the dev server
bun run typecheck              # app program (tsconfig.app.json, no Node types) + whole project
bun run lint                   # oxlint
bun run format                 # oxfmt (format:check in CI)
bun run test                   # vitest
bunx expo-doctor               # diagnose dependency and config issues
bunx expo install --check      # SDK version check (--fix to fix)
```

Run lint, typecheck and tests before declaring any task done. After a dependency change also run
`bun install --frozen-lockfile` (CI fails on an out-of-date `bun.lock`).

## Architecture — read docs/EXPO_NATIVE.md first

- Fern Wallet re-implements an open-source Kotlin Android wallet app as an Expo-native app. The Kotlin app is a
  separate, read-only checkout, linked into the project as **`kotlin-reference/`** (an untracked symlink to
  `/home/tanvir/ivy-wallet`; recreate it with `ln -s` if it's missing). Look up how a feature works there; never edit
  it, and never import from it. The Kotlin app is the **functional reference** (read-only) for what a feature does, and data stays
  compatible: same tables/values, backup JSON and CSV formats, money with Java `BigDecimal` scale / HALF_EVEN rules.
  It is **not** the reference for correctness (user decision 2026-10-25): an edge case that is wrong for users is a
  bug and gets fixed (with a test) even if Kotlin behaves the same. Nor for implementation (user, 2026-10-26): code
  that only mirrors how Kotlin did it gives way to a better Expo / React approach. The code does not mirror the Kotlin structure. Conventions: `docs/EXPO_NATIVE.md`; decisions, open issues
  and next steps: `docs/STATUS.md` (read it first in a new session); the porting history is archived unchanged in
  `docs/history/`.
- Layout (everything lives here):
  - `src/features/<f>/` — `data/` (one module per table: model, row mapping, verbatim SQL — THE model layer),
    `logic/` (plain functions), `hooks/` (one `useXxxScreen()` per screen), `screens/`.
  - `src/core/` — expo-sqlite database (`db`: created on the first start, no upgrades for now), settings storage, i18n + locale, TanStack Query bridge
    (`query`), app start (`startup`), app-wide zustand stores (`appContext`, `appGate`), money (`Money` decimal,
    currencies, amount texts), time (clock, periods, date texts, localized `DateTimeFormatter`), csv parser, files,
    background task scheduling (`scheduling`), plain value rules (`values`, `text`).
  - `src/fern/` — the Fresh UI design system (`ui/`), shared domain components, showcase.
  - `src/app/` — Expo Router route files; `src/navigation/` — `Routes` + routing helpers.
- Stack: plain TypeScript modules + `async`/`await` (no Effect, no DI, no MobX, no Compose emulation). DB-backed
  screen data → TanStack Query (`meta: { tables }`, invalidated by writes); UI-local state → `useState`; app-wide
  state → small zustand stores in `src/core/`. Ids are UUID strings (`Crypto.randomUUID()`), amounts `number`
  (`Money` where Kotlin used `BigDecimal`), dates js-joda.
- **Navigation is Expo Router**. One route file per screen in `src/app/` (renders the feature screen; root layout
  `src/app/_layout.tsx` = app start, providers, `Stack.Protected` gate); paths and typed arguments in `Routes`
  (`src/navigation/Screens.ts`); screens use the imperative `router` (`router.push(Routes.settings)`,
  `router.push(Routes.editTransaction.href({ … }))`). Deep links are mapped to routes in `src/app/+native-intent.tsx`.
- Android only; Hermes (V1) engine.
- Generated from the Kotlin checkout: the bitmaps `src/` requires in `assets/drawable/` (import-source logos;
  `bun scripts/gen-resources.mjs`) and the schema `src/core/db/schema/` (the Kotlin app's tables, `bun scripts/gen-room-schema.mjs`), both
  reading `kotlin-reference/` unless given another path; then `bun run format`. The time-zone data
  `src/core/time/tzdb.generated.ts` comes from the installed `@js-joda/timezone` (`bun scripts/gen-tzdb.mjs` after
  updating it; `zoneRules.test.ts` fails while they differ). Category/account icons are Lucide glyphs (`src/fern/ui/itemIcons.ts`), not generated.
- App icon, splash and notification icon (`assets/*.png`): drawn from the Lucide `leaf` glyph by
  `bun scripts/gen-app-icon.mjs` (colors from `src/fern/ui/theme/tokens.ts`; keep `app.json` in sync).
- Fonts (`assets/fonts/Manrope_*.ttf`, embedded by `app.json`): the `@expo-google-fonts/manrope` files with Manrope's
  broken ÷ fixed (its lower dot sat on the bar) — `bun scripts/gen-fonts.mjs` after updating the package
  (`test/fonts.test.ts` fails while they differ by more than that glyph).
- Tests: `bun run test` (in-memory database: `test/db/inMemoryDb.ts`); characterization snapshots / golden files
  (`test/readActs.test.ts`, `test/resources/**`, `src/features/*/logic/__snapshots__/`) pin the Kotlin behaviour —
  a change there needs a reason. Dead code: `bun scripts/dead-files.mjs "$PWD"` (0 dead, 0 test-only).

## Releasing a new version (user rule, 2026-10-28)

When the user says to release a new version, in this order:

1. Set the new version (semver after the last `v*` tag) in **both** `package.json` `version` and `app.json`
   `expo.version` (the version the app shows; CI also stamps it from the tag and adds the run number to
   `android.versionCode`). Record the release in `docs/STATUS.md` (Current state, Next steps); run the gates.
2. Commit on `master` (`Release vX.Y.Z: …`) and push `master`. Commits go straight to `master` — never a branch.
3. Tag that commit `vX.Y.Z` and push the tag: CI builds the release APK and publishes the GitHub Release.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `bunx expo run:android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
