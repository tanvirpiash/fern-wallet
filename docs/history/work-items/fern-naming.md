# Work item: Fern everywhere — remove every "Ivy" name

**Goal (user, 2026-10-25):** the app is explicitly Fern Wallet. No "ivy" anywhere — not in code identifiers, import
paths, file or folder names, stored keys, exported file names, user-facing text or docs — except where a decision below
says otherwise. Behaviour and data stay the same: existing installs keep all their data, and old backups / CSV files
still import.

**Size today** (survey 2026-10-25, excluding `node_modules` / `.git`): 404 files, 3,346 lines mention "ivy";
1,509 of them are the `@ivy/*` import alias. Start: `grep -rIil ivy --exclude-dir=node_modules --exclude-dir=.git .`

## Decisions to make first (they change the plan)

1. **References to the Ivy Wallet *app* as an import source.** The Import screen offers "Ivy Wallet" next to Bluecoins,
   Financisto, … (`ImportType.IVY`, `appId: 'com.ivy.wallet'`, `assets/drawable/ivywallet_logo.png`, instructions, the
   "Fern / Ivy Wallet backup" error text, CSV formats "Ivy v1/v2"). That names *another* app the user moves data from.
   Options: (a) keep the other app's name only in the user-facing import labels/logo and rename every code identifier
   (`ImportType.IVY_APP` still contains it → e.g. `ImportType.ORIGINAL_APP` with label "Ivy Wallet"); (b) remove the
   name entirely and label it "Fern Wallet (old format) / Kotlin app"; (c) drop that import source.
2. **Where the project lives.** It sits inside the Kotlin Ivy repo: `/home/tanvir/ivy-wallet/fern-wallet-expo`.
   "No ivy in folder names" means moving it out (e.g. `/home/tanvir/fern-wallet`) — see step 8 for what that touches.
   The Kotlin repo itself stays as it is (it is the read-only reference, not part of Fern).
3. **Porting history docs** (`docs/porting/**`, 35 files, full of Ivy/Kotlin class names): rewrite in Fern terms,
   or move the history out of the repo (keep a short "origin" note), or archive as-is under an allowlist.

## Steps

Each step: one commit, gates green (`bun run typecheck`, `bun run lint`, `bun run format`, `bun run test`,
`bun scripts/dead-files.mjs "$PWD"`, `bunx expo export --platform android` then `git checkout tsconfig.json`).

1. **Import alias `@ivy/*` → `@fern/*`** (mechanical, biggest diff): `tsconfig.json` paths, `vitest.config.mts`
   alias, any Babel/Metro resolver config; codemod all 1,509 imports (`src/`, `test/`, `scripts/`). Watch `vi.mock('@ivy/…')`
   strings in tests — they must change too.
2. **Code identifiers and comments**: e.g. `ivyDark`/`ivyLight`/`ARGB_IVY_DARK` colors, `IVY_ICON_GLYPHS`,
   `IVY_VUE_ICON_GLYPHS`, `IVY_COLOR_PICKER_COLORS_FREE`, `IvyMappingV1/V2`, `ivyColumn`, test names
   (`IvyRoomDatabaseMigrationTest`), and comments that cite Kotlin classes (`IvyWalletCtx`, `IvyCurrency`,
   `IvyFeatures`, `IvyNavGraph`, `com.ivy.*`) → describe them as "the original Kotlin app" without the Ivy names.
3. **File and folder names**: `src/core/db/IvyRoomDatabaseMigrationTest.test.ts`,
   `test/resources/room-schemas/com.ivy.data.db.IvyRoomDatabase/` (+ `scripts/gen-room-schema.mjs`, which writes it),
   `test/resources/csv/ivy-v1.csv` / `ivy-v2.csv` (fixtures stay byte-identical, only renamed), `ivywallet_logo.png`
   (per decision 1).
4. **Stored identifiers — need a one-time migration, never a plain rename** (or existing users lose data):
   - DB file `ivywallet.db` (`src/core/db/database.ts` `DB_NAME`) → `fernwallet.db`: on start, if the old file exists and
     the new one doesn't, move it (with `-wal` / `-shm`) before opening; test both paths and a crash mid-move.
     Note: the Kotlin Fern build can no longer open the moved file (it is superseded — confirm that's fine).
   - Settings store keys `prefs:ivy_wallet_prefs:*` (`src/core/storage/prefs.ts`) and
     `datastore:ivy_wallet_datastore_v1` (`src/core/storage/jsonStore.ts`, Drive settings live here): copy to the new
     keys once, then delete the old ones; test (incl. lock app, onboarding flags, Drive connection, time zone survive).
   - Check the background task / notification channel ids and the multipart boundary (`googleDriveApi.ts`
     `ivy_wallet_${uuid}`, internal — just rename).
5. **Exported file names**: `IvyWalletBackup_*.zip` (manual backup + Drive backups), `IvyWalletExport_*.csv`,
   `IvyWalletReport-*.csv` → `FernWalletBackup_…`, `FernWalletExport_…`, `FernWalletReport-…`. Drive: listing/pruning
   must keep counting the old-named backups (verify the list isn't filtered by name; the 10-backup pruning must treat
   both names as backups; restore of an old-named backup still works). Imports must still accept old names.
6. **User-facing text** (`src/core/i18n/en.ts`): many Ivy strings are leftovers nobody shows (share/review/Telegram/
   "Ivy cloud") → delete unused keys (add a test that every `en` key is referenced). Reword the used ones per
   decision 1 ("from Ivy or another app", "Fern / Ivy Wallet backup", import instructions).
7. **Docs & repo files**: `AGENTS.md`, `README.md`, `docs/**` per decision 3; `scripts/dead-files.mjs`,
   `scripts/dev/resolve-merge.py` mentions.
8. **Move the project out of `ivy-wallet/`** (per decision 2): scripts that default the Kotlin root to `..`
   (`scripts/gen-resources.mjs`, `scripts/gen-room-schema.mjs`) need an explicit path / env var; `AGENTS.md` paths;
   VS Code workspace; local `.claude/` settings; Claude's memory for this project is keyed by the folder path
   (copy `~/.claude/projects/-home-tanvir-ivy-wallet/memory/` to the new key). GitHub repo (`fern-expo`), CI, signing
   and the package id `com.fernwallet.app` are unaffected.
9. **Guard against regressions**: a test (or CI step) that fails when `/ivy/i` appears in tracked files outside an
   explicit allowlist (e.g. the import-source label from decision 1, the old-name migration code, hashes in
   `bun.lock` such as `…3Ivy5…`). Document the allowlist.

## Done when

- `git grep -i ivy` returns only the documented allowlist.
- An install upgraded from v1.4.1 keeps all data, settings, app lock, Drive connection and backups (migration tests +
  one device check); old `IvyWalletBackup_*.zip` backups (local and Drive) still restore; Ivy CSV files still import.
- CI green (checks + APK build) on a tag; STATUS.md updated (decision + log line).

## Not in scope

- The Kotlin repository (`/home/tanvir/ivy-wallet`) — read-only reference, stays Ivy.
- Formats that must stay Ivy-compatible by design: backup JSON field names, CSV column headers (they contain no "ivy"
  today; keep it that way).
