# Fern domain components (`@fern/fern/components`)

Built in iteration 4, step 1 (`src/fern/components/**`, showcase `src/fern/showcase/DomainShowcase.tsx`). Plain
function components on RN + `@fern/fern/ui` + the feature models / `@fern/core` helpers. They take data models and
callbacks and never read a screen hook (`useXxxScreen()`); the screen wires them. Read the source for details. This is
the API summary.

## Conventions
- Every sheet takes `visible` + `onDismiss`, and resets its form to the props each time it opens (`useOpenSession`).
- Picker sheets close themselves after a selection. Edit sheets call `onDismiss` after save.
- Keep sheets mounted and drive them with `visible`.
- Ids are plain `string`s, colors are signed ARGB `number`s (`Color.toArgb()`), icons are `string | null`
  values (a Kotlin icon name or `lucide:<glyph>`, see Pickers).

## Transactions (`transactions.tsx`)
```ts
interface TransactionRowProps {
  transaction: TransactionItem; baseCurrency: string;
  account: Account | null; toAccount: Account | null; category: Category | null;  // resolved by the caller (null: deleted / none)
  showAccountColor?: boolean;                        // shouldShowAccountSpecificColorInTransactions
  onPress?: (t: TransactionItem) => void;            // only fires when the account still exists (Kotlin)
  onPayOrGet?: (t) => void; onSkip?: (t) => void;    // buttons shown when dueDate != null && dateTime == null
  onAccountPress?: (a: Account) => void; onCategoryPress?: (c: Category) => void;
  groupPosition?: GroupPosition /* from @fern/fern/ui, default 'single' */; style?;
}
interface DateDividerRowProps { date: LocalDate; income: number; expenses: number; baseCurrency: string; first?: boolean; style? }
interface DueSectionData { trns: readonly TransactionItem[]; expanded: boolean; income: number; expenses: number }  // readonly
interface DueSectionHeaderProps { kind: 'upcoming'|'overdue'; count: number; income: number; expenses: number; currency: string;
  expanded: boolean; onExpandedChange: (e: boolean) => void; onSkipAll?: () => void; style? }
type HistoryListItem = {kind:'due', key, which, section} | {kind:'trn', key, trn, pos} | {kind:'divider', key, divider: DateDivider, first}
buildHistoryItems(history: readonly HistoryItem[], upcoming: DueSectionData|null, overdue: DueSectionData|null): HistoryListItem[]
interface TransactionHistoryListProps {
  history: readonly HistoryItem[]; upcoming?: DueSectionData | null; overdue?: DueSectionData | null;
  baseCurrency: string; accounts: readonly Account[]; categories: readonly Category[]; showAccountColors?: boolean;
  onTransactionPress: (t: TransactionItem) => void; onPayOrGet?: (t) => void /* no Pay/Get button when omitted */; onSkip?: (t) => void;
  onSkipAll?: (ts: readonly TransactionItem[]) => void;   // overdue only, like Kotlin
  onUpcomingExpandedChange?: (e: boolean) => void; onOverdueExpandedChange?: (e: boolean) => void;
  onAccountPress?: (a: Account) => void; onCategoryPress?: (c: Category) => void;
  ListHeaderComponent?: ReactElement | null; ListFooterComponent?: ReactElement | null;
  emptyTitle?: string /* default t('no_transactions') */; emptyMessage?: string; emptyIcon?: FernIcon /* Icons.Receipt */;
  loading?: boolean /* SkeletonList grouped instead of the empty state */;
  bottomInset?: number /* default space.fabClearance (120) */; listRef?: Ref<FlatList<HistoryListItem>>;
  flatListProps?: Omit<FlatListProps<HistoryListItem>, 'data'|'renderItem'|'keyExtractor'>;
}
```
- `TransactionRow` and `DateDividerRow` are `memo` components: pass stable callbacks (a list's row renders again only
  when one of its props changes).
- `TransactionHistoryList` is a FlatList: use it inside `<Screen padded={false}>` (it adds the gutter). Each day's rows
  are grouped into one card under a date divider (`GroupedRow`); `EmptyState` when everything is empty, skeleton rows
  while `loading` (Home / Transactions: `s.loading`, i.e. the screen query has no data yet).
- Upcoming/overdue: Home and Transactions build `{ trns: data?.upcoming.trns ?? [], expanded: s.upcomingExpanded,
  income: data?.upcoming.income ?? 0, expenses: … }` (same for overdue); Report passes `state.upcoming`/`state.overdue`
  (already `DueSectionData` from `useReportScreen`). Search passes `null` for both.
- `isTransaction` / `isDateDivider` (the `HistoryItem` guards, `_tag` check) live in `transactionItem.ts`, not here.
- Navigation helpers (`internal.ts`, exported; expo-router `router.push`): `openTransaction(trn: TransactionItem)` →
  `Routes.editTransaction.href({ initialTransactionId, type })` (Kotlin sends every tap there, planned included);
  `openAccountTransactions(accountId: string)`, `openCategoryTransactions(categoryId: string)` → `Routes.transactions.href(…)`.
- The list does not navigate by itself: wire `onTransactionPress={openTransaction}`.
- A transaction without a category shows its type glyph in the same 44 dp item tile as a category `ItemIcon`
  (`incomeSoft`/`expenseSoft`/`transferSoft`). `DueSectionHeader` is a `Card` (`tone` `accent` upcoming / `danger` overdue).

## Accounts (`accounts.tsx`)
```ts
interface AccountCardProps { data: AccountTabItem; baseCurrency: string; hideBalance?: boolean; onPress?; onLongPress?; style? }
interface AccountRowProps { account: Account; balance?: number|null; balanceBaseCurrency?: number|null; baseCurrency: string;
  hideBalance?: boolean; selected?: boolean; subtitle?: string|null; trailing?: ReactNode; onPress?; onLongPress?; disabled?: boolean; style? }
```
- `AccountRow`/`CategoryRow` `selected` = `ListRow selected` (tinted row + check, a11y selected); `CurrencyList` too.
- `AccountCard` = Accounts tab card (balance, base-currency balance when it differs, "excluded", month income/expenses).
- `AccountRow` = compact mode, pickers, onboarding (`account={d.account} balance={d.balance}`); `currency ?? baseCurrency`.

## Categories (`categories.tsx`)
```ts
interface CategoryStats { monthlyBalance: number; monthlyIncome: number; monthlyExpenses: number }  // pass the CategoryData itself
interface CategoryRowProps { category: Category; stats?: CategoryStats|null; currency?: string; variant?: 'default'|'compact';
  selected?: boolean; trailing?: ReactNode; subtitle?: string|null; onPress?; onLongPress?; style? }
```
- `stats` + default variant = card with balance and month expenses/income; `compact` = one row with balance; no `stats` = plain picker row.

## Loans (`loans.tsx`)
```ts
interface LoanCardProps { data: DisplayLoan; account?: Account|null; onPress?; onLongPress?; style? }
```
`BudgetCard` is no longer here: it lives with its feature (`src/features/budgets/screens/BudgetCard.tsx`).

## Pickers (`pickers.tsx`)
```ts
CurrencyPicker { visible; onDismiss; selected: string|null; onSelect: (code: string, currency: CurrencyInfo) => void; title? }
CurrencyList   { selected; onSelect(code, currency); searchable?: boolean; ListHeaderComponent?: ReactElement; style?; contentContainerStyle? }  // embeddable (flex:1 container); one card group (GroupedRow) per letter
IconPicker     { visible; onDismiss; selected: string|null; color: number|null /*ARGB*/; onSelect: (icon: string) => void }  // search + grid
ColorPicker    { visible; onDismiss; selected: number|null; onSelect: (argb: number) => void }   // signed ARGB like Color.toArgb()
ColorSwatches  { selected: number|null; onSelect(argb); layout?: 'row'|'grid' /* default 'row' */; style? }   // inline palette
AccountPicker<A extends Account> { visible; onDismiss; accounts: readonly A[]; baseCurrency: string; selectedId?: string|null;
  onSelect: (a: A) => void; onAddNew?: () => void; disabledIds?: readonly string[]; title? }
CategoryPicker { visible; onDismiss; categories: readonly Category[]; selectedId?: string|null /* category.id */;
  onSelect: (c: Category) => void; onClear?: () => void; onAddNew?: () => void; onEdit?: (c) => void /* long-press */; title? }
```
Prop types are exported as `XxxProps` (`AccountPickerProps<A>` etc.). `CategoryPicker` shows a search field above 8 categories.
Data: `ICON_SECTIONS: readonly IconSection[]`, `COLOR_SECTIONS: readonly ColorSection[]`,
`ALL_ITEM_COLORS`, `DEFAULT_ITEM_COLOR`, `sameArgb(a, b)` (ignores signed/unsigned).

Icons (`data/icons.ts` + `@fern/fern/ui` `itemIcons.ts`): every icon is a Lucide glyph drawn by `ItemIcon` (one glyph
size per tile size). `IconPicker` has a search field (`searchIconSections(query)`: every word must match the label,
the value, the glyph name, a keyword or the section title) over `ICON_SECTIONS`, in this order:
- the Kotlin picker's sections: "Classic" (the 74 `ic_custom_*` names, unchanged), then the `ic_vue_*`
  sections without Brands and Crypto (no logos in Lucide) and without entries whose glyph is already shown;
- Fern's extra sections (Food & drink, Shopping & personal care, Transport & vehicles, Home & utilities, Bills &
  subscriptions, Health & medical, Family & kids, Pets & animals, Education & work, Finance & currencies, Travel &
  places, Leisure & hobbies, Sports & fitness, Tech & devices, Celebrations & giving, Nature & weather, Symbols) with
  `lucide:<glyph>` values.

The picked value is stored as is (`iconAsset` keeps `lucide:*`). Kotlin names keep drawing for stored data
(`CUSTOM_ICON_GLYPHS`: the 80 `ic_custom_*` names incl. ada/btc/doge/eth/xrp/transfer; `VUE_ICON_GLYPHS`: all 305
`ic_vue_*` names, brands/crypto → generic glyphs); unknown values draw the `fallback`. `iconLabel(value)` is the
readable name (a11y label of a picker tile: `Order food 2`, `Shopping cart`). `itemGlyphName(value)` /
`itemIconGlyph(value)` resolve a value (Kotlin normalization: spaces removed, lower case).

## PeriodChooser (`period.tsx`)
```ts
interface PeriodChooserProps { visible; onDismiss; period: TimePeriod|null; onSelect: (p: TimePeriod) => void }
```
Kotlin `ChoosePeriodModal` logic 1:1 (month, from/to via `pickDate` of `@fern/core/time/pickers`, last N, all time). On Set
it calls `setSelectedPeriod(p)` (`@fern/core/appContext`), closes, then `onSelect`. Wire `onSelect={s.setPeriod}`.

## AmountSheet (`amount.tsx`)
```ts
AmountSheetProps { visible; onDismiss; currency: string; initialAmount?: number|null; onConfirm: (amount: number) => void; title?; subtitle?;
  allowNegative?: boolean /* Keypad ± key (Kotlin showPlusMinus: only AccountEditSheet's balance) */; tone?: 'text'|'income'|'expense'|'transfer'; confirmLabel?; requireValue?: boolean /* default true */;
  requirePositive?: boolean /* confirm needs > 0 */; decimals?: number /* default: currency decimals, max 8 */ }
```
Exchange rates: `decimals={RATE_DECIMALS /* 12, Kotlin decimalCountMax; features/exchange-rates */} requirePositive`.

## TagPicker (`tags.tsx`) — maps 1:1 onto EditTransaction's tag actions
```ts
TagPickerProps { visible; onDismiss; tags: readonly Tag[]; selectedTagIds: readonly string[]; onSearch: (query: string) => void;
  onSelect: (tag: Tag) => void; onDeselect: (tag) => void; onCreate?: (name: string) => void /* SaveTag */;
  onEdit?: (oldTag: Tag, newTag: Tag) => void; onDelete?: (tag: Tag) => void; selectOnly?: boolean /* reports */ }
```
`tags` arrive already filtered by the screen's search query. Delete asks for confirmation (`Dialog`).

## Edit sheets (`editSheets.tsx`)
```ts
AccountEditSheetProps { visible; onDismiss; account: Account|null /* null = create */; baseCurrency: string; balance?: number;
  adjustBalanceMode?: boolean; forceNonZeroBalance?: boolean; autoFocus?: boolean /* default true */;
  initial?: { name?; color?: number; icon?: string|null; currency? } /* create prefill */;
  onCreate: (data: CreateAccountData) => void; onEdit?: (account: Account, newBalance: number) => void }
CategoryEditSheetProps { visible; onDismiss; category: Category|null; autoFocus?: boolean;
  initial?: { name?; color?: number; icon?: string|null } /* create prefill */;
  onCreate: (data: CreateCategoryData) => void; onEdit?: (updatedCategory: Category) => void }
```
- While closing (`visible` false) the sheets keep the account/category they opened with, so the title doesn't flip
  to "New …" when the caller's modal state turns null during the exit animation (TagPicker's tag editor too).
Output matches the legacy modals exactly: `CreateAccountData { name (trimmed), currency, color, icon, balance,
includeBalance }`; edited account `{...account, name, currency, includeInBalance, icon, color}` + balance; edited
category `{...category, name: notBlankTrimmed(name), color, icon: iconAsset(icon)}`; `CreateCategoryData { name, color, icon }`.
Colors are normalized to signed ARGB (`argb | 0`).

## Form fields (`fields.tsx`)
```ts
FormLabel { children: string }                                   // muted section label in a form
IconNameField { icon: string|null; defaultIcon: string; color: number /*ARGB*/; name; onName(name); placeholder;
  autoFocus: boolean; onPickIcon() }                             // icon tile (+ pencil) and name TextField (IconNameFieldProps)
AmountField { amount: number; currency; label /* a11y */; onPress() }      // big amount → open AmountSheet
AccountField { account: Account|null; onPress() }                          // selected account or "Choose account"
DateTimeField { dateTime: LocalDateTime; onSetDate(); onSetTime() }         // date (weekday) + time tiles
```
All fields are inputs: radius `m`, `surfaceAlt`, padding `l`, at least `fieldHeight` (52) tall, like `TextField`. The
"Choose account" placeholder is an `IconTile` (s, on `surface`).
```ts
```
Used by the account/category edit sheets and the loan / loan-record sheets. The screen opens the native pickers
(`pickDate` / `pickTime` of `@fern/core/time/pickers`, usually through its hook).

## ReorderSheet (`reorder.tsx`)
```ts
ReorderSheetProps<T> { visible; onDismiss; items: readonly T[]; keyOf: (item: T) => string; renderItem: (item: T) => ReactNode;
  onReordered: (items: T[]) => void; title? }
ReorderItemLabel { iconName: string|null; color: number|null; title: string; subtitle?: string|null }
```
Drag by grip (RNGH pan + reanimated) or ↑/↓ buttons (also a11y actions). Save returns the new order; the hook stores
the index as the order number.

## Other
`useOpenSession(visible): number` (key a form so each opening starts from the props). `useStickyValue<T>(value: T|null)`
(the last non-null value: a hook-driven sheet whose `modal` turns null keeps its content while it animates out; key its
body by `data.id`, e.g. `LoanEditSheet`). Time/money/text formatting comes from `@fern/core/time/*`,
`@fern/core/money/*`, `@fern/core/text`; strings from `t()` (`@fern/core/i18n`).

## Data type sources
`Account` `@fern/features/accounts/data/accounts` · `Category` `@fern/features/categories/data/categories` · `Tag`
`@fern/features/tags/data/tags` · `TransactionItem`/`HistoryItem`/`DateDivider` (+ `isTransaction`/`isDateDivider`)
`@fern/features/transactions/logic/transactionItem` · `AccountTabItem` (= `AccountData` of `logic/balance`)
`@fern/features/accounts/logic/accountsTab` · `CategoryData` `@fern/features/categories/logic/categoryList` ·
`DisplayLoan` `@fern/features/loans/logic/loanList` · `TimePeriod` `@fern/core/time/period` · `CurrencyInfo`
`@fern/core/money/currency` · `CreateAccountData` `@fern/features/accounts/logic/accountCreator` · `CreateCategoryData`
`@fern/features/categories/logic/categoryCreator` · `LocalDate`/`LocalDateTime` `@js-joda/core`.

## Design-system additions (consistency pass)
`IconTile` (app icon in a tinted tile, s 32 / m 40 / l 52, `tone`, `round`, `filled`), `SwitchRow`, `ListRow titleLines`,
`Card` tones `income`/`expense`/`transfer`/`accent`/`danger` + `accessible` + `scale`, `ProgressBar color`,
`Chip accessibilityLabel`, `ItemIcon background`, `tileRadius(size)`, `fieldHeight`, `space.fabClearance`, colors
`rippleOnPrimary` / `knob`. Rules in DESIGN.md §2 (radius by role, sizes, icons, Android rendering rules).

## Known `@fern/fern/ui` gaps
No reorderable list primitive (lives in ReorderSheet); `ItemIcon` only draws Lucide glyphs (import-source logos
render untinted through a plain RN `Image`, `features/import/screens/AppLogo.tsx`). Closed in the Fern polish pass: `Keypad`
± key (`signKey`), `ListRow selected`, `SkeletonRow` variants + `SkeletonList`, `Legend` 2-decimal shares
(`percentOf`), `BottomNav` center swipe shortcuts (Main: up → expense, up-left → income, up-right → transfer).
