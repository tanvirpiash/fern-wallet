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

## This project is a 1:1 port of a Kotlin app — read docs/porting/PORTING.md first

- Fern Wallet (Expo) is a line-for-line port of the Kotlin Android app in the parent folder (`..` = /home/tanvir/ivy-wallet). Every Kotlin file maps to
  exactly one TS file (`docs/porting/PKGMAP.tsv`). Follow `docs/porting/PORTING.md` for every change.
- Stack: Effect v4 (DI via `Context.Service` + `Layer`, async, errors, Stream, Schema), MobX-backed Compose
  compatibility layer in `src/compose`, expo-sqlite Room port in `src/android/room`, js-joda for java.time.
- **Navigation is Expo Router** (user decision; Kotlin's own `Navigation` back stack is not ported). One route file
  per screen in `src/app/`, wrapped in `<RestartOnFocus>`; paths and typed arguments in `Routes`
  (`src/navigation/Screens.ts`); ViewModels and screens use the imperative `router` (`router.push(Routes.settings)`,
  `router.push(Routes.editTransaction.href({ … }))`). Mapping table: PORTING.md "Navigation → Expo Router".
  Deep links go to `RootViewModel` (`src/app/+native-intent.tsx` keeps Expo Router from routing them).
- Android only; Hermes (V1) engine.
- Resources (`src/R`) are generated: `bun scripts/gen-resources.mjs`. Room schemas: `bun scripts/gen-room-schema.mjs`
  (then `bun run format`).
- Tests: `bun run test`.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>`; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `bunx expo run:android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
