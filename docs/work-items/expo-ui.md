# Work item: Expo's own implementations (2026-10-27)

> **The UI part is undone (user decision 2026-10-27, after v1.7.1 on the device: "without Expo UI the full
> implementation looks very clean").** Fern's components are its React Native views again (`src/fern/ui/**` as before
> part 1); only the date / time picker dialogs stay Expo UI's (`dateTimeDialogs.tsx`, `MaterialHost`: palette seeded
> from Fern, no surface tint). The Expo modules (expo-image, expo-linking) stay. The Expo UI facts below are kept as a
> reference for any later use.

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
- Hosted React Native content owns its touches: `RNHostView`'s root view (`TouchDispatchingRootViewGroup.onTouchEvent`,
  `RNHostView.kt`) returns `true` for every touch, so a Compose click target (`onClick`, `clickable`, `toggleable`,
  `selectable`) never fires where an `RNHostView` lies inside it. React Native touchables inside hosted content work.
  (Seen on the device in v1.7.0: no tap registered on the onboarding path cards and glyph buttons.)
- The other way round, a Compose control inside a gesture-handler button (`Tappable`) never gets its tap: the
  button's `onInterceptTouchEvent` returns `isPressed` (`RNGestureHandlerButtonViewManager.kt`), taking the gesture
  from every child that isn't a gesture-handler button (only those are let through, `isChildTouched`). The outer
  `Tappable` fires instead (v1.7.0 audit: Pay / Skip opened the transaction, a rate override's × opened its editor).
- Every Compose chip is clickable (`ChipView.kt`: `onClick` always set): a chip that only labels is a `Surface` +
  `Row`, not an `AssistChip`. `Host` starts from the wallpaper palette (`dynamicLightColorScheme`, Android 12+) for
  every role not overridden: `MaterialHost` seeds it from Fern's primary and turns `surfaceTint` off. Android hands
  a view only the touches inside its bounds, so a 36 / 40 dp icon button's host is 48 dp (Material's touch target).
  A `Host`'s `pointerEvents` does nothing (Expo views aren't `ReactPointerEventsView`).
- `Icon` draws an Android vector drawable (`require('….xml')`), but Expo UI's parser (`graphics/ImageLoader.kt`) reads
  only `<path>` with `pathData` / `fillColor` / `fillType`: no strokes, groups or clips.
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
      line, Lucide glyphs as Compose `Icon`s — see the fix below); IconButton → icon buttons (label via `semantics`); Fab → FAB / extended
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
- [x] Screen structure: Divider → `HorizontalDivider`; Card and ListRow were Compose's card / `ListItem` around React
      Native content and went back to Fern's React Native views (fix below); TopBar → `TopAppBar`
      (Compose back button, React Native actions / custom title content; large title and `bottom` below; titles
      inside the bar are no longer marked as headings — Compose `Text` has no heading role here); BottomNav →
      `NavigationBar` + `NavigationBarItem`s (tab role and selection); its center action stays a Fern view (tap, long
      press, swipe) between them, no longer raised above the bar.

Migration done 2026-10-27 (nothing seen on a device yet).

**Fix after the first device run of v1.7.0 (2026-10-27):** no tap registered on the onboarding path screen. Cause:
the migration put React Native content inside Compose click targets — the card's content, `ListItem`'s leading /
trailing content and every Lucide glyph (`GlyphView` / `NodeView` were `RNHostView`s) — and hosted content takes
every touch (facts above). Fixed at that cause: a Compose control's tap area holds Compose content only.
- Glyphs: `GlyphView` is Expo UI's `Icon` with a generated vector drawable per `Icons` glyph (`assets/glyphs/`,
  `src/fern/ui/glyphs.generated.ts`; `bun scripts/gen-glyphs.mjs` takes Lucide's filled outlines from the matching
  `lucide-static` release, since the parser reads no strokes). One native view per glyph instead of an `RNHostView`
  with a react-native-svg glyph. A chip's color dot is a Compose circle (`dot` / `dotSize` instead of a `leading`
  node).
- Card and ListRow: Fern's React Native views again (`Tappable`, rows read their whole content), as before part 7a;
  `trailingLabel` / `moneySpoken` removed. No Compose host and hosted views per row.
- Guard: `composeTouch.test.tsx` fails when a Compose click target contains an `RNHostView`; `glyphs.test.ts` checks
  every `Icons` glyph has a fill-only drawable.

## Consequences to check on the device

- Cold start: Main's first render now loads Expo UI (88 modules, 165 KB of source in the bundle; bundle 6.60 → 6.71
  MB) — part of batch 4's saving is spent here; measure with a start trace.
- Scrolling with Compose hosts in list rows (dividers, progress bars, buttons in rows): if heavy, Expo UI's
  `LazyColumn.Items` (Compose list, recycled rows) or FlashList (D3) are the options.
- Touches: a tap anywhere on a button / chip / icon button / nav item (glyph included) presses it; cards and rows
  press through `Tappable`; buttons inside cards and rows (Drive backup's Restore, the exchange-rate reset) press only
  themselves; the bottom bar's center swipe.
- Glyphs: drawn by Compose from the generated drawables (same shape and weight as the React Native glyphs; the first
  draw of each loads it once, asynchronously).
- Sheets: the keyboard over a sheet's text field (the window lifts the sheet; the body scrolls), drag to dismiss, a list
  inside a sheet scrolls, the exit animation; dialogs with a text field.
- Text fields: typing, a reset from outside (clear search, form reset), the title focus after the amount on Edit
  transaction / Edit planned, decimal keyboards, IME actions.
- TalkBack: rows read title, subtitle and amount once; switch / radio rows report role and state; tabs; icon buttons
  read their labels; card states (expanded upcoming / overdue); titles in the top bar (no heading role now).
- Colors in light / dark / AMOLED (Material roles from the Fern palette), Manrope in Compose text, snackbars above
  FABs and the bottom bar.
