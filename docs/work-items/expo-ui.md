# Work item: Expo's own implementations (2026-10-27)

User decisions (2026-10-27):

- "Switch to Expo UI on the date / time picker" — done (`DateTimeDialogs`, `@expo/ui/jetpack-compose`).
- "If it can be migrated to Expo's own implementation it will be migrated": Expo modules replace React Native / third-
  party APIs wherever one exists; Fern's UI components move to Expo UI's Material 3 Compose views for the groups the
  user picked: toasts → Snackbar, Switch / loading spinner, sheets and dialogs, controls, text inputs, screen
  structure. **Not** icons: Lucide stays (UI and item icons, decision of 2026-10-25).
- No Expo counterpart (stay): js-joda (checked: zone math through `Intl` is slower on Hermes), TanStack Query,
  zustand, decimal.js, fflate, Google Sign-In (Expo's guide lists only third-party libraries), and the Reanimated /
  gesture-handler / screens / safe-area / svg / worklets stack Expo itself builds on; React Native core APIs without an
  Expo module (`BackHandler`, `AppState`, `Keyboard`, `Dimensions`, `PixelRatio`, `Appearance`).

How Expo UI is used: `src/fern/ui/compose.ts` loads `@expo/ui/jetpack-compose` (and its modifiers) on first use, so
a cold start evaluates none of it; tests import it statically through stubs (`test/stubs/expo-ui-compose*.ts`,
`vitest.config.mts` lazy-require plugin). Colors come from the Fern theme (light / dark / AMOLED may differ from the
system's). Text in Compose views uses the embedded Manrope fonts where the view takes a font family (Compose `Text`
resolves custom names through React Native's font manager); a snackbar's message uses Material's typography.

Each part: change + tests (stubs render host elements; behavior tests where the component has logic), the checks of
AGENTS.md, commit. Nothing here can be seen on this machine: every part is on the device checklist (STATUS).

## Parts

- [x] Date / time dialogs → Compose `DatePickerDialog` / `TimePickerDialog` (`DateTimeDialogs`).
- [x] Switch → Compose `Switch` (display-only; the row keeps touch and role); Spinner / loading buttons → Compose
      `LoadingIndicator`.
- [x] Toasts → Compose `SnackbarHost` (`Snackbars` in the root layout; Android toast before it mounts). A message
      raised while a sheet / dialog stays open draws behind it (app window) until it closes.
- [x] `Linking` → `expo-linking`; `Image` → `expo-image` (import-source logos).
- [ ] Dialog / ProgressDialog → Compose `AlertDialog` / `BasicAlertDialog`.
- [ ] Sheet → Compose `ModalBottomSheet` (`RNHostView` around the React Native content; keyboard, drag, gating).
- [ ] Controls: Button / IconButton / Fab, Checkbox, Radio, Chip, Segmented, ProgressBar.
- [ ] Text inputs: text fields, SearchField.
- [ ] Screen structure: TopBar, Main's bottom tabs, Card, ListRow, Divider. Watch: a Compose `Host` per list row —
      check scrolling on the device (FlatList rows).
