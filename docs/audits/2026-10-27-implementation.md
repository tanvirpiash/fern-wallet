# Implementation audit — 2026-10-27

## Assessment and scope

The reviewed code follows the intended Expo/React architecture: feature-owned SQL modules, plain domain functions,
Query-backed screens, small zustand stores, Expo Router, decimal money helpers and centralized time-zone conversion.
However, the implementation has reproducible correctness defects. Passing the existing suite does not establish that
every financial flow is correct.

This was a repository-wide automated check plus a risk-focused manual review of database isolation and invalidation,
startup, app lock, file handling, backup/restore and CSV import, accounts, transactions and their editor, loans,
planned payments, budgets, reports, exchange rates, reminder scheduling, routing, native configuration and CI.
It was not an exhaustive line-by-line certification or a device test. No production implementation was changed.
The Kotlin checkout was not exhaustively compared; intended behavior was assessed against the project decisions.

## Findings

### 1. High — swallowed loan write errors allow partial commits

Location: `src/features/loans/logic/loanWrites.ts:92` (`saveEditedLoan`), also the analogous record save/delete helpers.

`editLoan` opens a transaction, updates the linked transaction, then calls `saveEditedLoan`. That helper catches a
failed database write and resolves successfully. The outer transaction consequently commits earlier changes. The
same pattern exists in `saveEditedLoanRecord` and `deleteLoanRecord`; removing a record can continue deleting its
linked transaction after the record deletion failed.

Reproduced with a real SQLite BEFORE INSERT trigger raising ABORT on `loans`: editing a loan from 100 to 200
resolved successfully, leaving the loan at 100 and its linked transaction at 200. A statement-level ABORT does not
roll back earlier statements when the exception is swallowed.

Fix: let database failures propagate through transaction-scoped helpers. Handle/report them at the UI action boundary.
Validate before any related writes and keep the entire flow atomic. Extend failure-injection tests to fail the final
loan/record write and record deletion, not only the linked transaction write.

### 2. High — the transaction editor commits linked loan updates separately

Location: `src/features/transactions/edit/hooks/useEditTransactionScreen.ts:352` and
`src/features/loans/logic/loanTransactions.ts` (`updateAssociatedLoanData`).

`persist` awaits loan/record synchronization before `writeTransactionWithTags` starts its own transaction. A failure
saving the transaction or its tags leaves the loan synchronization committed. This is distinct from finding 1: even
fully propagated errors cannot roll back a transaction that already committed.

Reproduced the exact persistence call sequence with a trigger rejecting transaction INSERT: after editing a linked
transaction from 100 to 200, loan synchronization committed 200; the transaction save rejected and its amount stayed 100.
The callbacks that end background processing also do not run if synchronization throws, so failure handling can leave
the processing state raised.

Fix: provide a single domain operation that updates the loan/record, transaction and tags through one `tx` handle.
Move required reads/conversions inside that transaction and clear processing state in a guaranteed cleanup path.

### 3. High — account-name merging silently changes imported money's currency

Locations: `src/features/backup/logic/backup.ts:294` and `:321`; analogous name-only lookup in
`src/features/import/logic/csvImporter.ts` (`createImportContext.account`).

Backup accounts match existing accounts by name without checking currency. Imported accounts then retain the existing
currency while imported transaction amounts remain unchanged. CSV import similarly reuses an existing account by name
and ignores an explicitly supplied differing currency.

Reproduced importing a EUR account with the same name as a local USD account: a 100 EUR transaction was attached to
the USD account as 100 USD, with no conversion or conflict response. The fixture's rate was 1 USD = 0.5 EUR, so its value
should not be interpreted as 100 USD. This behavior is explicitly documented in the code, but remains incorrect for
users under the project's rule that inherited behavior is not a correctness reference.

Fix: require equal normalized currencies for automatic name merging. Preserve a separate account or expose an explicit
conflict choice when currencies differ; do not silently reinterpret amounts. Cover both backup and CSV flows.

### 4. Medium — report amount filters lose the source currency of incoming transfers

Location: `src/features/reports/logic/report.ts:204`.

`buildReport` replaces `query.accounts` with the selected accounts before amount filtering. A transfer can match by
its destination while its source is not selected. The amount filter cannot find that source's currency and falls back
to the base currency. The export helper uses the original query's full account list, creating inconsistent results
between the on-screen report and the exported selection.

Reproduced: base USD; 10 EUR transferred to a selected USD account, receiving 20 USD; source EUR account unselected;
amount bounds 15–25 USD. `filterReportTransactions` correctly returned the transfer, but `buildReport` returned none.

Fix: use the complete account lookup for currency conversion, and retain selected accounts separately for matching
and selected-account totals. Add a screen/export parity test for transfers whose source is outside the filter.

### 5. Medium — Drive backup listing ignores continuation pages

Location: `src/features/drive-backup/data/googleDriveApi.ts:148`.

`listFiles` requests one page, excludes `nextPageToken` from the fields mask, and never sends a `pageToken`.
A mocked response with a continuation token caused exactly one request and only its first-page file was returned.
Consequently, backups on later pages are unavailable to restore and the retention cleanup cannot reliably keep only
the latest ten. An HTTP page is not guaranteed to contain the requested number of items, including before the end.

Fix: request `nextPageToken,files(...)` and fetch until no continuation remains. Test a short first page with a token,
multiple pages, and retention across pages. Reference:
[Google Drive files.list](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list).

### 6. Medium — date/time dialogs do not participate in the app-lock gate

Locations: `src/app/_layout.tsx:57` and `src/fern/ui/dateTimeDialogs.tsx:32`.

The global picker host is a sibling outside `AppLockGate`. It reads only the picker request and theme, so locking the
app neither dismisses nor suppresses its native dialog. Other overlays use `OverlayGate`; this host does not.

A React rendering probe opened a date dialog, set `locked: true`, and confirmed the dialog remained rendered and its
selection callback still resolved a changed date. Thus the JS lock-gating omission is confirmed. Visibility/z-order on
an actual Android device remains to be verified; this is not evidence of a bypass into the full wallet.

Fix: suppress/cancel picker requests while locked or covered, and bind requests to their originating screen's lifetime
so navigation cannot leave an interactive dialog over another screen. Verify background → lock → resume with both
picker types on the release APK.

## Validation

- `bun run typecheck`: passed.
- `bun run lint`: passed.
- `bun run format:check`: passed.
- Existing tests: 1,614 tests across 145 suites passed on the first run. The remaining naming suite could not spawn
  its read-only Git subprocess under the sandbox; rerunning with subprocess access passed all 3 tests. Together,
  all 1,617 existing tests passed.
- Six targeted audit probes: passed, meaning they reproduced the six behaviors above. These assert the buggy current
  behavior, not the desired fixed behavior. Local, gitignored files:
  `scripts/tmp/implementation-audit/findings.test.ts`, `vitest.config.mts`, `probes.txt`.
  Run: `bunx vitest run --config scripts/tmp/implementation-audit/vitest.config.mts scripts/tmp/implementation-audit/findings.test.ts`.
- `bun scripts/dead-files.mjs /home/tanvir/fern-wallet`: zero dead files, zero test-only files.
- `bunx expo install --check`: local SDK dependency map reports compatible versions; the command warned that networking
  was disabled and offline validation is unreliable.
- `bunx expo-doctor`: all 20 checks passed (rerun with cache/network access after the sandbox blocked its cache write).

## Remaining validation limits

Native touch propagation, accessibility, screen-capture protection, picker window behavior, headless background starts,
Google OAuth and real Drive round trips, storage-provider behavior, and large-data responsiveness need release-APK
device checks. The open device checks in `docs/STATUS.md` remain applicable. No emulator, device build, release or
production account operation was performed during this audit.

Recommended order: fix the three high-severity financial data issues, then report conversion, picker gating and Drive
pagination. Add regression tests for the desired behavior when implementing each fix.
