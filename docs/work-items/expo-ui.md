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

## Expo UI facts (58.0.23, checked in the source)

- Compose views render only Compose children; React Native views go inside through `RNHostView` (`matchContents`
  sizes it to its content; set once on mount). A `Host` directly inside another `Host`'s Compose content warns (wrap it
  in `RNHostView`). Each `Host` is its own `ComposeView`.
- Labels are Compose `Text` children (`style.fontFamily` takes `Manrope_*` by name); buttons (`Button`,
  `FilledTonalButton`, `OutlinedButton`, `ElevatedButton`, `TextButton`), chips, FABs, segmented buttons and nav items
  have no label prop. `Card` and `ListItem` have no click handler (`clickable` modifier).
- `TextField` / `OutlinedTextField`: the text is an `ObservableState` from `useNativeState` (or the field's own state);
  no string `value` / `defaultValue`; JS writes are asynchronous; ref `setText` / `clear` / `focus` / `blur` /
  `setSelection`; submit through `keyboardActions`. A `Host` counts as one input for React Native (keyboard dismiss
  works; a tap elsewhere in the same host keeps the keyboard).
- Dialogs have no `visible` prop: mounted = shown. `DialogProperties`: `dismissOnBackPress`, `dismissOnClickOutside`.
- Lists: `LazyColumn` + `LazyColumn.Items` recycle rows (Compose); nothing documents the cost of a `Host` per
  React Native list row.

## Parts

- [x] Date / time dialogs → Compose `DatePickerDialog` / `TimePickerDialog` (`DateTimeDialogs`).
- [x] Switch → Compose `Switch` (display-only; the row keeps touch and role); Spinner / loading buttons → Compose
      `LoadingIndicator`.
- [x] Toasts → Compose `SnackbarHost` (`Snackbars` in the root layout; Android toast before it mounts). A message
      raised while a sheet / dialog stays open draws behind it (app window) until it closes.
- [x] `Linking` → `expo-linking`; `Image` → `expo-image` (import-source logos).
- [x] Dialog → Compose `AlertDialog` (title / message as Compose `Text` in Manrope, `TextButton`s; a form inside is
      React Native content in an `RNHostView`; loading = `LoadingIndicator` in the confirm button); ProgressDialog →
      `BasicAlertDialog` + `Card` + `LoadingIndicator` (no outside tap; back only with `onRequestClose`). Mounted
      while shown (no exit animation); the window handles a text field's keyboard.
- [x] Sheet → Compose `ModalBottomSheet` (Material drag handle, app colors; swipe / back / outside tap only when
      `dismissible`) with Fern's header / body / footer as React Native content (`RNHostView`, gesture-handler root,
      scroll contexts reset like RN `Modal`). The window keeps the sheet above the keyboard and the navigation bar; the
      content's max height leaves room for the keyboard. Closing plays the sheet's exit (`hide()`), no touches
      meanwhile; a gate removes it at once; a user dismissal with `visible` still true shows it again.
- [x] Controls. `MaterialHost` gives every Compose view Material 3 roles from the Fern palette and the app's mode.
      Button → filled / outlined / filled tonal / text button (Fern sizes as a minimum height, Manrope label on one
      line, Lucide glyphs in an `RNHostView`); IconButton → icon buttons (label via `semantics`); Fab → FAB / extended
      FAB. The bottom bar's center button stays a Fern view (tap + long press + swipe; a Compose FAB takes no long
      press). Chip → filter chip (selectable) / assist chip; Compose chips take no long press, so the tag picker's
      "long-press to edit" became a trailing ✎ (× still removes). Segmented → single-choice segmented buttons (no
      icons in Material's). Checkbox / Radio → Compose, display-only (touch and role stay on the Fern wrapper / row).
      ProgressBar → linear indicator (no grow-in animation).
- [x] Text inputs: TextField → Material 3 filled text field (label floats inside, hint / error under it as supporting
      text, Manrope, Lucide leading glyph); controlled like a `TextInput` over native state (`useComposeState`): seeded
      with `value`, edits reported, written again only for an outside change (a reset). SearchField → the same field
      with a search glyph and a Compose clear button (Expo UI's SearchBar / DockedSearchBar take no value, so they
      can't be cleared from code). `inputRef` is Compose's `TextFieldRef` (`TextFieldHandle`). The amount keypad is
      not a text field (unchanged).
- [ ] Screen structure: TopBar, Main's bottom tabs, Card, ListRow, Divider. Watch: a Compose `Host` per list row —
      check scrolling on the device (FlatList rows).
