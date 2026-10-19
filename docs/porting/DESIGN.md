# Fern design system

The Fresh UI for Fern Wallet. Every screen, sheet and widget is built from this system. Never from the frozen legacy
UI (`src/design`, `src/ui`, `src/wallet/ui/theme/**`, legacy components/modals) and never by copying a Kotlin layout.
Kotlin screens are only a functional reference: what a screen shows and what it does.

Code: `src/fern/ui/**` (import from the barrel `@ivy/fern/ui`). Live catalogue: `src/fern/showcase/DesignShowcase.tsx`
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
  things cast a shadow: FAB, bottom bar, sheets, dialogs (`elevation.float` / `elevation.overlay`).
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
| Charts | `chart[0..7]` categorical (user colors win when the data has them) |

Modes are `light`, `dark` and `amoled`. `fernModeOf(theme, systemDark)` maps the persisted `Theme` setting; AUTO follows
the system.

**Type (Manrope).** `display` 40, `h1` 28, `h2` 22, `h3` 18, `body` 15 (medium), `bodyStrong`, `label` 13 (semibold),
`caption` 12, `overline` 11 (uppercase, tracked). Amounts: `amountXL` 40, `amountL` 24, `amountM` 16, `amountS` 13, all
tabular. Rules: at most one `display`/`amountXL` per screen. Screen titles use `h2` in the top bar and `h1` for large
titles. Body copy is `body` with `textMuted`.

**Space (4-pt).** `xxs 2 · xs 4 · s 8 · m 12 · l 16 · xl 20 · xxl 24 · xxxl 32 · huge 48`. Screen gutter is
`space.gutter` (20). Cards pad `l` (16). Gaps in lists are `s`, gaps between sections are `xxl`.

**Radius.** `xs 6 · s 10 · m 14 · l 20 · xl 28 · pill`. Inputs use `m`, cards `l`, sheets `xl` (top corners), and buttons and chips `pill`.

**Touch.** Every tappable is at least 48 dp tall (`touch`), including icon buttons: the visual can be 40 with hitSlop.

**Motion.** `motion.fast 140 / base 220 / slow 320`, springs `snappy` (UI feedback), `gentle` (sheets, layout), `bouncy`
(celebrations only). `motion.pressScale` 0.97.

## 3. Components (`@ivy/fern/ui`)

All components are plain React Native (no `src/compose` Modifier layer), styled from tokens, and accept `style` for
outer layout. They take plain props. Screens are `composable(...)` (MobX observer), so they re-render on ViewModel state.

| Area | Component | Use |
|---|---|---|
| Foundation | `FernRoot`, `FernThemeProvider`, `useFern`, `fernModeOf` | root wrapper (app shell renders it once) |
| | `FText` | all text: `variant`, `color` (token name or raw), `tabular`, `align`, `numberOfLines` |
| | `Icon`, `Icons` | Lucide icons (curated set in `icons.ts`, deep-imported). `<Icon icon={Icons.Back} />` |
| | `ItemIcon` | user category/account icon in a tinted tile (`iconName`, `color` ARGB int, `size` s/m/l) |
| | `ColorDot`, `argbToHex`, `onColor` | user colors |
| | `Divider`, `Gap`, `Row`, `Col` | layout helpers (`Row gap="s"`) |
| Surfaces | `Card` (`onPress`, `tone`: surface/soft/primary/outline), `Tappable` (ripple + press scale) | |
| Actions | `Button` (`primary`/`secondary`/`tonal`/`ghost`/`danger`, sizes `s`/`m`/`l`, `icon`, `loading`, `fullWidth`) | one `primary` per screen area |
| | `IconButton` (`plain`/`tonal`/`filled`/`outline`) | needs `label` (a11y) |
| | `Fab` (round or extended) | screen's create action |
| Selection | `Chip` (`selected`, `leading`), `Segmented` (2–4 options, animated thumb), `Switch`, `Checkbox`, `Radio` | |
| Inputs | `TextField` (label, hint, error, leading/trailing, multiline), `SearchField` | |
| | `AmountDisplay`, `Keypad`, `useAmountInput` (calculator: `+ − × ÷ =`, backspace, locale decimal) | amount entry sheets |
| Lists | `ListRow` (leading/title/subtitle/trailing/chevron), `SectionHeader` (overline + action), `MoneyText` | |
| Feedback | `EmptyState`, `Banner` (info/success/warning/danger), `Skeleton`, `Spinner`, `ProgressBar` (budgets: over 100% turns `danger`) | |
| Navigation | `Screen` (safe areas, bg, keyboard), `TopBar` (back, title, actions; `large`), `BottomNav` (tabs + center action) | |
| | `PeriodSelector` (‹ label › pill) | month/period screens |
| Overlays | `Sheet` (bottom sheet: drag to dismiss, back closes, keyboard aware, `title`, `footer`) | all pickers and edit forms |
| | `Dialog` (title, message, confirm/cancel, `destructive`) | confirmations only |
| Charts | `Donut` (segments, selection, center label), `Legend` | pie/report |

### Patterns iteration 4 must follow
- **Screens**: `<Screen>` + `<TopBar title onBack={() => nav.back()} />`. Content scrolls under a fixed top bar.
  Primary action sits bottom-right as a `Fab`, or as a full-width `Button` in a bottom bar for forms.
- **Editing**: create and edit forms open in a `Sheet`, never in a new full screen (except Edit Transaction and Edit
  Planned, which are screens). The save button sits in the sheet `footer`. Destructive actions go behind a `Dialog`.
- **Pickers** (account, category, currency, color, icon, period, date): a `Sheet` with a list or grid.
  Date and time use the native Android picker through `ivyWalletCtx().datePicker(…)` / `timePicker(…)` (wired by the app shell to `DateTimePickerAndroid`), not a custom one.
- **Lists**: group with `SectionHeader`. Rows are `ListRow` or a domain row built from it (TransactionRow,
  AccountRow). Use `FlatList` for long lists (transactions), not `ScrollView`.
- **Amounts**: always `MoneyText` (sign, color by type, hidden balance `••••`, currency code after the number).
- **Empty and loading**: every list has an `EmptyState`. Loading uses `Skeleton` rows in the list's shape. Spinners are
  only for blocking actions.
- **Hardware back**: `Sheet` and `Dialog` close themselves. Screens rely on the shell (`navigation.onBackPressed()`).
- **Accessibility**: icon-only buttons need `label`. Amounts read as text. Contrast is at least 4.5:1 for text (tokens are tuned for it).
- **Domain components** (TransactionRow, AccountCard, CategoryRow, BudgetCard, LoanCard, IconPicker, ColorPicker,
  CurrencyPicker) live in `src/fern/components/**` and are built from the primitives above. The first iteration-4
  agent builds them before the screen agents start.

## 4. Widgets
Home-screen widgets (react-native-android-widget) use the same palette (`palettes[mode]`) and Manrope. Layout: a rounded `surface`
card with the brand-green action and a muted label.
