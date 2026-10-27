# Fern design system

The Fresh UI for Fern Wallet. Every screen and sheet is built from this system. Never from the original app's
legacy UI (deleted in iteration 9) and never by copying a Kotlin layout.
Kotlin screens are only a functional reference: what a screen shows and what it does.

**Since 2026-10-27 (user decision) the components are Expo UI's Material 3 Compose views** — sheets, dialogs,
snackbars, buttons, chips, segmented buttons, switches, checkboxes, radios, progress, text fields, top bar, navigation
bar, dividers — colored from the Fern palette (`MaterialHost`) with Manrope text and Lucide icons
(`docs/work-items/expo-ui.md`). Cards and list rows stay Fern's React Native views: their content is React Native, and
a Compose control's tap area holds Compose content only (Expo UI's `RNHostView` takes every touch on its React Native
content; `src/fern/ui/glyphView.tsx`). Glyphs inside Compose controls are drawn by Compose (generated vector drawables,
`bun scripts/gen-glyphs.mjs`). Where this document describes a component's drawing, Material 3 now decides; its
direction, spacing, color and type tokens still apply.

Code: `src/fern/ui/**` (import from the barrel `@fern/fern/ui`). Live catalogue: `src/fern/showcase/DesignShowcase.tsx`
(dev builds: open `fernwallet://showcase`).

## 1. Direction: "field notebook"

Fern is a calm personal-finance notebook, not a trading terminal.

- **Paper and ink.** Warm off-white paper (`bg`), white cards, near-black ink. In dark mode: deep forest black with
  slightly lifted surfaces. AMOLED is pure black.
- **One brand color.** Fern green (`primary`) marks the main action on a screen and "you are here" states. It is never
  decoration. Ochre (`accent`) is the only second hue, used for "needs attention" (upcoming, planned, warnings).
- **Money is the hero.** Amounts are big and bold, with tabular numerals (`MoneyText`, `type.amount*`). Labels around
  them stay quiet (`textMuted`, `label`/`caption`).
- **Flat, with hairlines.** Cards separate from the paper by tone and a 1px `border`, not by shadows. Only floating
  things cast a shadow: FAB, bottom bar, sheets, dialogs, a row being dragged (`elevation.float` / `elevation.overlay`).
  Control thumbs (Segmented, Switch) are flat too: a hairline, not a shadow.
- **Soft geometry.** Radius 14–20 on cards and inputs, pills for chips, buttons and the period selector. Item icons sit
  in rounded-square tiles tinted with the item's own color.
- **Quick, physical motion.** Springs instead of long eases. Pressables scale to 0.97 with an Android ripple. Sheets
  follow the finger. No motion over 320 ms.

Income, expense and transfer each have a fixed color pair: `income`/`incomeSoft`, `expense`/`expenseSoft`,
`transfer`/`transferSoft`. Use them for amounts, type badges and charts, so a glance tells the type.

## 2. Tokens (`src/fern/ui/theme/tokens.ts`)

Read tokens with `const { colors, type, space, radius, elevation, motion } = useFern();`. Never hard-code a hex value or
a font size in a screen. User data colors (account and category colors stored as ARGB ints) are the only exception:
render them through `ItemIcon` / `ColorDot` / `argbToHex`, and put text on them with `onColor(hex)`.

| Group | Tokens |
|---|---|
| Surfaces | `bg`, `surface` (cards), `surfaceAlt` (inputs, tracks, pressed), `surfaceRaised` (sheets/dialogs), `border`, `borderStrong`, `scrim` |
| Text | `text`, `textMuted` (secondary), `textSubtle` (hints, disabled) |
| Brand | `primary`, `primaryPressed`, `onPrimary`, `primarySoft`, `onPrimarySoft` |
| Accent | `accent`, `accentSoft`, `onAccentSoft` |
| Money | `income(Soft)`, `expense(Soft)`, `transfer(Soft)` |
| Status | `danger`, `dangerSoft`, `onDanger` |
| Controls | `ripple` (pressed), `rippleOnPrimary` (pressed on filled primary/danger), `knob` (Switch thumb) |
| Charts | `chart[0..7]` categorical (user colors win when the data has them) |

Modes are `light`, `dark` and `amoled`. `fernModeOf(theme, systemDark)` maps the persisted `Theme` setting; AUTO follows
the system.

**Type (Manrope).** `display` 40, `h1` 28, `h2` 22, `h3` 18, `body` 15 (medium), `bodyStrong`, `label` 13 (semibold),
`caption` 12, `overline` 11 (uppercase, tracked). Amounts: `amountXL` 40, `amountL` 24, `amountM` 16, `amountS` 13, all
tabular. Rules: at most one `display`/`amountXL` per screen. Screen titles use `h3` in the top bar (`TopBar`), `h2` for
sheet titles and `h1` for large titles (`TopBar large`). Body copy is `body` with `textMuted`.

**Space (4-pt).** `xxs 2 · xs 4 · s 8 · m 12 · l 16 · xl 20 · xxl 24 · xxxl 32 · huge 48`. Screen gutter is
`space.gutter` (20). Cards pad `l` (16); a hero/summary card (the one big-amount card at the top of a screen: balance,
loan header, edit-planned amount) pads `xl`. Gaps in lists are `s`, gaps between sections are `xxl`. Scrolling content
under a `Fab` (or the bottom bar's raised action) keeps `space.fabClearance` (120) of bottom padding (`Screen fab`,
`TransactionHistoryList` do it). No spacing off the scale (`space.m + 2` and friends).

**Radius by role** (`xs 6 · s 10 · m 14 · l 20 · xl 28 · pill`). The same kind of thing has the same radius everywhere:

| Role | Radius |
|---|---|
| Inputs and form fields (`TextField`, `SearchField`, `AmountField`, `AccountField`, date/time tiles, keypad keys) | `m` |
| Cards, card groups (`ListGroup`, `GroupedRow`), banners, standalone rows (`ListRow` outside a card), reorder rows | `l` |
| Sheets (top corners), dialogs | `xl` |
| Buttons, chips, `Segmented` (track + thumb), `PeriodSelector`, badges, switch, progress bars | `pill` |
| Square icon tiles (`ItemIcon`, `IconTile`, the `ListRow` icon tile, skeleton tiles) | `tileRadius(size)`: ≤ 36 dp `s`, ≤ 52 dp `m`, bigger `l` |
| Circles (avatars, color swatches, dots, radio, round `IconTile`) | `pill` (= half the size) |
| Checkbox | `xs` |
| An inset highlight inside a card (selected `Legend` row) | `m` |

Rows inside a card are full-bleed (no radius): the card clips the corners. Never put a background or border on a
container next to rounded siblings without giving it its role's radius.

**Sizes.** Every single-line form field is `fieldHeight` (52) tall: `TextField`, `SearchField`, `AccountField`, date/time
tiles. Buttons `s 36 / m 48 / l 56`, chips 36, `Segmented` 48, `ListRow` at least 60, keypad keys 56, FAB 60. Icon
tiles: `IconTile` s 32 / m 40 / l 52, `ItemIcon` s 32 / m 44 / l 64 (glyph s 16 / m 22 / l 32).

**Icons.** Sizes per context: 12 badge glyphs and meta arrows; 16 small buttons, chips, `Segmented`, `IconTile s`; 18
`m` buttons, chevrons, field icons (date/time, amount, account), dismiss/clear ×; 20 `l` buttons, `IconButton` (40 dp),
`IconTile m` (the `ListRow` tile), input and banner icons; 22 `IconButton` (48 dp), bottom nav, `ItemIcon m` glyph;
24 FAB and `IconTile l`. `ItemIcon` draws every user icon (and its fallback) at one size per tile: s 16 / m 22 / l 32.
Stroke 2 by default; 2.4 for filled emphasis (FAB, active tab, filled `IconTile`); 2.6 for tiny glyphs (badge icons) and
the `ListRow` check; 3 for check marks inside filled controls (Checkbox, color swatch).

**Touch.** Every tappable is at least 48 dp tall (`touch`), including icon buttons: the visual can be 40 with hitSlop
(small buttons, chips, the chip ×, switch, swatches, period label and section/banner actions do this internally).

**Android rendering rules** (RN Fabric):
- A `View` with no background/border is flattened away. If it later gets a background (a `selected` / `active` /
  checked state) the new native view comes up **without its `borderRadius`** (square highlight). Every view whose
  background appears later gets `collapsable={false}` (BottomNav tab highlight, `ListRow` without `onPress`, `Card`,
  `GroupedRow`, display-only Checkbox/Radio). Pressables (`Tappable`) are never flattened.
- A rounded container whose children paint to its edges (rows, ripples, images) needs `overflow: 'hidden'`: `Card`,
  `ListGroup`, `GroupedRow` and `Tappable` do it. The Android ripple (`android_ripple`, bounded) is a full rectangle; it
  only follows the rounded corners because the pressable (or its parent) clips. A tap area inside a rounded field
  must fill the field and the field must clip (`PeriodChooser` date rows).
- A shadow is drawn from the view's background outline: put `elevation` on the filled, rounded view itself (`Fab`).
- Rows of one card rendered as separate FlatList items overlap by one physical pixel (`GroupedRow`), otherwise
  fractional row heights leave an anti-aliased seam between them.
- **Keyboard.** The app window and every RN `Modal` window are edge-to-edge, so Android never resizes them for the
  keyboard. `Screen`, `Sheet` and `Dialog` make room themselves (`useKeyboardInset`: keyboard height + nav bar): the
  screen pads its bottom (footer above the keyboard, the scroll view shrinks and Android scrolls the focused field into
  view), the sheet sits on the keyboard and fits under the status bar, the dialog centers above it. Never add a
  second keyboard offset inside them. While any overlay window is open the keyboard is that window's: a `Screen`
  under it doesn't move (`useOverlayOpen`). A fixed-height body in a `scroll={false}` sheet (picker lists) needs
  `flexShrink: 1`, or its end stays under the keyboard.
- **Overlays are windows.** A `Sheet` / `Dialog` / `ProgressDialog` (RN `Modal`) is drawn above the whole app: the
  root wraps every screen and the app lock in an `OverlayGate`, which hides them while their screen is covered (a
  deep link pushed a screen) or the app is locked, and shows them again afterwards. While one animates out it takes
  no touches and ignores back.
- **Text that must fit.** A one-line label in a row (`numberOfLines={1}`) needs `flexShrink: 1` to end in "…"
  instead of running past its container; a pill/chip/badge also gets `maxWidth: '100%'` (100-character names without
  spaces exist). Controls that hold text use `minHeight`, not `height` (font scale up to 2.0 on Android); fixed
  heights are for icon-only things. Amounts never wrap or cut: `MoneyText` shrinks the digits
  (`adjustsFontSizeToFit`). The first letter of a name is `firstGrapheme(name)` (an emoji stays whole).

**Motion.** `motion.fast 140 / base 220 / slow 320`, springs `snappy` (UI feedback), `gentle` (sheets, layout), `bouncy`
(celebrations only). `motion.pressScale` 0.97.

## 3. Components (`@fern/fern/ui`)

All components are plain React Native, styled from tokens, and accept `style` for outer layout. They take plain
props. Screens get their data and actions from one `useXxxScreen()` hook (TanStack Query + zustand) and re-render on it.

| Area | Component | Use |
|---|---|---|
| Foundation | `FernRoot`, `FernThemeProvider`, `useFern`, `fernModeOf` | root wrapper (app shell renders it once) |
| | `FText` | all text: `variant`, `color` (token name or raw), `tabular`, `align`, `numberOfLines` |
| | `Icon`, `Icons` | Lucide icons (curated set in `icons.ts`, deep-imported). `<Icon icon={Icons.Back} />` |
| | `ItemIcon` | user category/account icon in a tinted tile (`iconName` = the stored icon value, drawn as its Lucide glyph from `itemIcons.ts`; `color` ARGB int, `size` s/m/l, `fallback` glyph for null/unknown values); `neutral` = plain `surfaceAlt` tile with `tint` ink (no user color: "Unspecified", form fields), `background` changes that fill (transaction-type tiles) |
| | `IconTile` | an app icon (not a user icon) in a tinted tile: `icon`, `tone` neutral/primary/accent/income/expense/transfer/danger, `size` s 32 / m 40 / l 52 (one radius per size, `tileRadius`), `round`, `filled` (solid tone + readable ink), `background` / `iconColor` overrides — settings rows, info cards, action grids. Never hand-roll a tile |
| | `tileRadius(size)`, `fieldHeight` | the tile radius rule and the form-field height (for the rare custom tile/field) |
| | `ColorDot`, `argbToHex`, `onColor` | user colors |
| | `Badge` | small pill: `label`, `tone` (neutral/primary/accent/danger/income/expense/transfer), `size` `m` (26 dp, caption) / `s` (overline, type labels), `icon` or `leading`, optional `onPress` (48 dp hit slop) — tags, loan types, statuses |
| | `Avatar` | round initial of `name`, or `icon` when blank (`size` dp, default 48) — profile |
| | `Divider`, `Gap`, `Row`, `Col` | layout helpers (`Row gap="s"`) |
| Surfaces | `Card` (`onPress`, `onLongPress`, `scale`, `actions` (its buttons / chips, outside its press), `tone`: surface/alt/soft/primary/outline + soft status tints income/expense/transfer/accent/danger, `accessible` + `accessibilityLabel` for a static card read as one element; always clips its children), `Tappable` (ripple + press scale, `hitSlop` number or per side) | tinted areas are `Card tone`, never a hand-made rounded View |
| Actions | `Button` (`primary`/`secondary`/`tonal`/`ghost`/`danger`, sizes `s`/`m`/`l`, `icon`, `loading`, `fullWidth`) | one `primary` per screen area |
| | `IconButton` (`plain`/`tonal`/`filled`/`outline`) | needs `label` (a11y) |
| | `Fab` (round or extended) | screen's create action |
| Selection | `Chip` (`selected`, `leading`/`icon`, `onPress`, `onLongPress`, `onRemove`, `accessibilityLabel`; 36 dp tall, 48 dp touch; also selectable grids like the months, with a width `style`), `Segmented` (2–4 options, animated thumb, `disabled`; 48 dp), `Switch`, `Checkbox`, `Radio` (display-only without `onPress`) | |
| | `RadioRow` (`title`, `subtitle`, `icon`/`leading`, `selected`, `onPress`) | single-choice lists (sort orders, options); whole row selects |
| | `SwitchRow` (`title` (wraps, `titleLines` default 2), `subtitle`, `icon`/`leading`, `value`, `onChange`, `disabled`) | on/off options; whole row toggles (role `switch`) |
| Inputs | `TextField` (label, hint, error, leading/trailing, multiline), `SearchField` | |
| | `AmountDisplay`, `Keypad`, `useAmountInput` (calculator: `+ − × ÷ =`, backspace (long-press clears), locale decimal; `decimals` = the currency's (`decimalPlaces`), `decimalKey={false}` leaves the decimal slot empty for a 0-decimal currency; results round HALF_UP; after "=" a digit starts a new number, an operator continues; `signKey` adds a full-width ± row, key `'sign'`, `signDisabled`) | amount entry sheets (`AmountSheet` sets decimals and the decimal key from its `currency`); ± only where Kotlin allowed negatives (`AmountModal(showPlusMinus)`: the account balance) |
| Lists | `ListRow` (leading/icon (40 dp `IconTile`)/title (`titleLines`, default 1)/subtitle/value/trailing/chevron, `accessibilityRole`/`State`; `selected` = picker state: `primarySoft` background, check after the trailing content, a11y `selected`; rounded `l` on its own, full-bleed inside a `Card`/`ListGroup`/`GroupedRow`), `SectionHeader` (overline + action), `MoneyText` (`compact` shortens ≥ 100k to `350k`/`1.25m`, Kotlin `shortenBigNumbers`) | pickers use `selected`, never a hand-made tint |
| | `ListGroup` (`inset` 68 default / 72 for 44 dp tiles / 16 for text rows, `tone`) | a static card of rows with hairlines; falsy children skipped |
| | `GroupedRow` (`position`, `dividerInset`) + `groupPosition(index, count)` + `GroupPosition` | card groups rendered row by row in a `FlatList` (one item per row) |
| Feedback | `EmptyState` (`fill` = centered, for a full-screen list), `Banner` (info/success/warning/danger), `Skeleton`, `Spinner`, `ProgressBar` (budgets: over 100% turns `danger`; `tone`, or `color` for a user color, `height`, `animateIn={false}` to start at the value instead of growing from 0) | every share/progress bar |
| | `SkeletonRow` (`variant` `row`/`card`, `leading` `icon`/`avatar`/`none`, `trailing` `amount`/`stacked`/`none`, `progress` share bar, `stats` card body) + `SkeletonList` (`count`, `grouped` = rows in one card with hairlines) | loading in the list's shape; one "Loading" element for screen readers |
| Navigation | `Screen` (safe areas, bg, keyboard), `TopBar` (back, title, actions; `large`; `content` replaces the title area, e.g. a `SearchField`; `bottom` adds a row under the bar, e.g. step progress), `BottomNav` (tabs + center action; `centerAction.onSwipeUp/UpLeft/UpRight` = Kotlin FAB drag shortcuts, fired once per drag past 40/60 px; tap stays `onPress`) | |
| | `PeriodSelector` (‹ label › pill; `showArrows={false}` = label only) | month/period screens |
| Overlays | `Sheet` (bottom sheet: drag to dismiss, back closes, keyboard aware, `title`, `footer`) | all pickers and edit forms |
| | `Dialog` (title, message, confirm/cancel, `destructive`, `confirmDisabled`, `children`) | confirmations only |
| | `ProgressDialog` (`title`, `message`, `onRequestClose`) | blocking non-cancellable work (Kotlin `ProgressModal`): no buttons, back ignored unless `onRequestClose` |
| | `OverlayGate` (`hidden`) | hides every overlay below it (root stack: screen not focused; app lock: locked) |
| Charts | `Donut` (segments, selection, `onLongPress(key)`, center label; a11y: one image with a "label n%" summary + a select action per segment), `Legend` (`total` optional), `percentOf(amount, total)` (Kotlin `PercentText`: 2 decimals via `R.string.percent`, `0%` for a 0 total; used by Legend, Donut summary and the reports) | pie/report |

### Patterns iteration 4 must follow
- **One tap target per spot** (v1.7.0's device bugs): a Compose control's tap area holds Compose content only (Expo
  UI's `RNHostView` takes every touch on React Native content), and a Compose control (Button, IconButton, Fab, Chip,
  Segmented, text field) is never inside a React Native press (`Tappable`, a tappable `Card` / `ListRow`):
  gesture-handler's button takes the touch from it. Put the control beside the press: a row's trailing control next
  to its `Tappable`, a card's controls in `actions`. A glyph that repeats the row's own action is a glyph, not a
  button. `useOutsideTappable` (render) and `test/pressableNesting.test.ts` (sources) fail on it.
- **Screens**: `<Screen>` + `<TopBar title onBack={() => nav.back()} />`. Content scrolls under a fixed top bar.
  Primary action sits bottom-right as a `Fab`, or as a full-width `Button` in a bottom bar for forms.
- **Editing**: create and edit forms open in a `Sheet`, never in a new full screen (except Edit Transaction and Edit
  Planned, which are screens). The save button sits in the sheet `footer`. Destructive actions go behind a `Dialog`.
- **Pickers** (account, category, currency, color, icon, period, date): a `Sheet` with a list or grid; long ones
  (currency, icon, categories above 8) get a `SearchField` on top.
  A pick that leads into a destructive flow (where an account's loans move before it is deleted: `MoveLoansSheet`)
  doesn't close on tap: rows show `selected`, a caveat about the pick is a warning `Banner` under the list, and a
  footer `Button` ("Next", disabled until something is picked) continues to the confirmation `Dialog`; with nothing
  to pick the sheet explains why (warning `Banner`) and the button stays disabled.
  Date and time use Expo UI's Material 3 dialogs (Compose `DatePickerDialog` / `TimePickerDialog`, in the app's colors) through `pickDate(…)` / `pickTime(…)` of `@fern/core/time/pickers`, not a custom one.
- **Lists**: group with `SectionHeader`. Rows are `ListRow` or a domain row built from it (TransactionRow,
  AccountRow). Use `FlatList` for long lists (transactions), not `ScrollView`. Card groups: `ListGroup` for a fixed
  set of rows, `GroupedRow` + `groupPosition` when a FlatList renders the group row by row. Never re-create the
  rounded-ends border math in a screen.
- **Amounts**: always `MoneyText` (sign, color by type, hidden balance `••••`, currency code after the number), with
  the currency's own decimals (JPY "1,500", EUR "1,500.00", KWD "1,500.000"; crypto up to 9).
- **Missing exchange rates**: a screen whose totals are in the base currency shows `MissingRatesBanner
  currencies={data.missingCurrencies}` (warning `Banner`: "No exchange rate for JPY — totals leave it out", action →
  Exchange rates) near those totals; it renders nothing when no currency is missing. A transfer between currencies
  without a stored rate shows its rate row as a placeholder ("Set the rate: 1 USD = ? JPY") and keeps Save disabled
  until a rate is set.
- **Empty and loading**: every list has an `EmptyState`. A list that is the screen's content (Loans, Budgets,
  Categories, Planned payments, Accounts, Reports) centers it in the space under its header (`EmptyState fill` +
  `contentContainerStyle={{ flexGrow: 1 }}`); lists under a big header (history) and lists in sheets keep it at the
  top. Loading uses `Skeleton` rows in the list's shape. Spinners are
  only for blocking actions, and a blocking action that must not be interrupted uses `ProgressDialog`.
- **Actions run once**: an action that writes and closes (sheet Save / Add, Dialog confirm, a form screen's Save /
  Delete / Duplicate / Pay) must not run twice on a double tap. Sheets and dialogs block touches while closing; a
  screen hook that closes its screen after an `await` holds a "closing" guard and disables its buttons
  (`useEditTransactionScreen`, `useEditPlannedScreen`).
- **Icons**: only from `Icons` (`src/fern/ui/icons.ts`). Need a new glyph? Add it there (deep import
  `lucide-react-native/icons/<name>`, check that `node_modules/lucide-react-native/dist/esm/icons/<name>.mjs` exists:
  some `.d.ts` names are stale aliases) with a semantic name. No deep imports in screens.
- **User item icons** (account/category/loan `icon`): always through `ItemIcon` / `IconPicker`, never drawn by hand.
  They are Lucide glyphs too (`src/fern/ui/itemIcons.ts`, same deep-import rule), one glyph size per tile, stroke 2,
  tinted like any icon. The stored value never changes: Kotlin icon names stay as they are (`food2`, `bank`,
  `ic_vue_money_wallet`, … map to the closest glyph in `CUSTOM_ICON_GLYPHS` / `VUE_ICON_GLYPHS`), and Fern's extra
  icons are stored as `lucide:<glyph>` (e.g. `lucide:shopping-cart`; Kotlin names never contain `:`, the Kotlin app
  shows its fallback icon for them). A new extra icon = import its glyph into `ITEM_GLYPHS` and add `lucide:<glyph>` to
  a picker section (`src/fern/components/data/icons.ts`); a glyph appears once in the picker.
- **Hardware back**: `Sheet` and `Dialog` close themselves. Screens rely on the shell (`navigation.onBackPressed()`).
- **Accessibility**: icon-only buttons need `label`. Amounts read as text. Every text token (`textSubtle` included: it carries readable captions and values) has at least 4.5:1 on each background it is drawn on (surfaces, soft tints, filled controls) in light, dark and AMOLED; `src/fern/ui/theme/contrast.test.ts` checks every pair — add new pairs there.
- **Domain components** (TransactionRow, AccountCard, CategoryRow, BudgetCard, LoanCard (never a negative "left":
  0 left + "Overpaid by …"), MissingRatesBanner, IconPicker, ColorPicker, CurrencyPicker) live in `src/fern/components/**` and are built from the primitives above. The first iteration-4
  agent builds them before the screen agents start.

## 4. Widgets
Removed (user decision 2026-10-20): the app has no home-screen widgets.
