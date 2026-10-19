# Fern domain components (`@ivy/fern/components`)

Built in iteration 4, step 1 (`src/fern/components/**`, showcase `src/fern/showcase/DomainShowcase.tsx`). Plain
function components on RN + `@ivy/fern/ui` + data/helper modules. They take data models and callbacks and never read a
ViewModel. Read the source for details. This is the API summary.

## Conventions
- Every sheet takes `visible` + `onDismiss`, and resets its form to the props each time it opens.
- Picker sheets close themselves after a selection. Edit sheets call `onDismiss` after save.
- Keep sheets mounted and drive them with `visible`.

## Transactions (`transactions.tsx`)
```ts
isTransaction(item: TransactionHistoryItem): item is Transaction        // _tag === 'Transaction'
isDateDivider(item): item is TransactionHistoryDateDivider
type GroupPosition = 'single' | 'first' | 'middle' | 'last'
interface TransactionRowProps {
  transaction: Transaction; accounts: readonly Account[]; categories: readonly Category[]; baseCurrency: string;
  showAccountColor?: boolean;                        // shouldShowAccountSpecificColorInTransactions
  onPress?: (t: Transaction) => void;                // only fires when the account still exists (Kotlin)
  onPayOrGet?: (t) => void; onSkip?: (t) => void;    // buttons shown when dueDate != null && dateTime == null
  onAccountPress?: (a: Account) => void; onCategoryPress?: (c: Category) => void;
  groupPosition?: GroupPosition; style?;
}
interface DateDividerRowProps { date: LocalDate; income: number; expenses: number; baseCurrency: string; first?: boolean; style? }
interface DueSectionData { trns: readonly Transaction[]; expanded: boolean; income: number; expenses: number }
type DueSection = LegacyDueSection | DueSectionData;  dueSectionData(s): DueSectionData | null
interface DueSectionHeaderProps { kind: 'upcoming'|'overdue'; count: number; income: number; expenses: number; currency: string;
  expanded: boolean; onExpandedChange: (e: boolean) => void; onSkipAll?: () => void; style? }
type HistoryListItem = {kind:'due',…} | {kind:'trn', trn, pos} | {kind:'divider', divider, first}
buildHistoryItems(history, upcoming: DueSectionData|null, overdue: DueSectionData|null): HistoryListItem[]
interface TransactionHistoryListProps {
  history: readonly TransactionHistoryItem[]; upcoming?: DueSection | null; overdue?: DueSection | null;
  baseCurrency: string; accounts: readonly Account[]; categories: readonly Category[]; showAccountColors?: boolean;
  onTransactionPress: (t: Transaction) => void; onPayOrGet: (t) => void; onSkip?: (t) => void;
  onSkipAll?: (ts: readonly Transaction[]) => void;   // overdue only, like Kotlin
  onUpcomingExpandedChange?: (e: boolean) => void; onOverdueExpandedChange?: (e: boolean) => void;
  onAccountPress?: (a: Account) => void; onCategoryPress?: (c: Category) => void;
  ListHeaderComponent?: ReactElement | null; ListFooterComponent?: ReactElement | null;
  emptyTitle?: string /* default R.string.no_transactions */; emptyMessage?: string;
  bottomInset?: number /* default 120 */; listRef?: Ref<FlatList<HistoryListItem>>;
  flatListProps?: Omit<FlatListProps<HistoryListItem>, 'data'|'renderItem'|'keyExtractor'>;
}
```
- `TransactionHistoryList` is a FlatList: use it inside `<Screen padded={false}>` (it adds the gutter). Each day's rows
  are grouped into one card under a date divider; `EmptyState` when everything is empty.
- Upcoming/overdue: Home passes `state.upcoming`/`state.overdue` (`LegacyDueSection`) as they are. Transactions passes
  `{ trns: state.upcoming, expanded: state.upcomingExpanded, income: state.upcomingIncome, expenses: state.upcomingExpenses }`.
  Search passes neither.
- Navigation helpers (`internal.ts`, exported): `openTransaction(nav, trn)` → `EditTransactionScreen({ initialTransactionId, type })`
  (Kotlin sends every tap there, planned included); `openAccountTransactions(nav, accountId: UUID)`,
  `openCategoryTransactions(nav, categoryId: UUID)` → `TransactionsScreen`.
- The list does not navigate by itself: wire `onTransactionPress={(t) => openTransaction(nav, t)}`.

## Accounts (`accounts.tsx`)
```ts
interface AccountCardProps { data: AccountData; baseCurrency: string; hideBalance?: boolean; onPress?; onLongPress?; style? }
interface AccountRowProps { account: AnyAccount; balance?: number|null; balanceBaseCurrency?: number|null; baseCurrency: string;
  hideBalance?: boolean; selected?: boolean; subtitle?: string|null; trailing?: ReactNode; onPress?; onLongPress?; disabled?: boolean; style? }
type AnyAccount = LegacyAccount | DomainAccount;  accountInfo(a): AccountInfo {id: UUID, name, color, icon, currency|null, includeInBalance}
```
- `AccountCard` = Accounts tab card (balance, base-currency balance when it differs, "(excluded)", month income/expenses).
- `AccountRow` = compact mode, pickers, onboarding (`account={ab.account} balance={ab.balance}` from `AccountBalance`).

## Categories (`categories.tsx`)
```ts
interface CategoryStats { monthlyBalance: number; monthlyIncome: number; monthlyExpenses: number }  // pass the CategoryData itself
interface CategoryRowProps { category: Category; stats?: CategoryStats|null; currency?: string; variant?: 'default'|'compact';
  selected?: boolean; trailing?: ReactNode; subtitle?: string|null; onPress?; onLongPress?; style? }
```
- `stats` + default variant = card with balance and month expenses/income; `compact` = one row with balance; no `stats` = plain picker row.

## Budgets (`budgets.tsx`)
```ts
interface BudgetCardProps { data: DisplayBudget; baseCurrency: string; categories?: readonly Category[]; onPress?; onLongPress?; style? }
```

## Loans (`loans.tsx`)
```ts
interface LoanCardProps { data: DisplayLoan; account?: Account|null; onPress?; onLongPress?; style? }
```

## Pickers (`pickers.tsx`)
```ts
CurrencyPicker { visible; onDismiss; selected: string|null; onSelect: (code: string, currency: IvyCurrency) => void; title? }
CurrencyList   { selected; onSelect(code, currency); searchable?: boolean; ListHeaderComponent?; style?; contentContainerStyle? }  // embeddable (flex:1 container)
IconPicker     { visible; onDismiss; selected: string|null; color: number|null /*ARGB*/; onSelect: (icon: string) => void }
ColorPicker    { visible; onDismiss; selected: number|null; onSelect: (argb: number) => void }   // signed ARGB like Color.toArgb()
ColorSwatches  { selected: number|null; onSelect(argb); layout?: 'row'|'grid'; style? }          // inline palette
AccountPicker<A extends AnyAccount> { visible; onDismiss; accounts: readonly A[]; baseCurrency: string; selectedId?: UUID|null;
  onSelect: (a: A) => void; onAddNew?: () => void; disabledIds?: readonly UUID[]; title? }
CategoryPicker { visible; onDismiss; categories: readonly Category[]; selectedId?: UUID|null /* category.id.value */;
  onSelect: (c: Category) => void; onClear?: () => void; onAddNew?: () => void; onEdit?: (c) => void /* long-press */; title? }
```
Data: `ICON_SECTIONS` (379 icons, Kotlin `ivyIcons()`), `COLOR_SECTIONS`, `ALL_ITEM_COLORS`, `DEFAULT_ITEM_COLOR`, `sameArgb(a, b)`.

## PeriodChooser (`period.tsx`)
```ts
interface PeriodChooserProps { visible; onDismiss; period: TimePeriod|null; onSelect: (p: TimePeriod) => void }
periodChooserProps(modal: ChoosePeriodModalData|null): { visible, period }
```
Kotlin `ChoosePeriodModal` logic 1:1. On Set it calls `ivyWalletCtx().updateSelectedPeriodInMemory(p)`, closes, then
`onSelect`. Wire `onSelect={(timePeriod) => onEvent(OnSetPeriod({ timePeriod }))}`.

## AmountSheet (`amount.tsx`)
```ts
{ visible; onDismiss; currency: string; initialAmount?: number|null; onConfirm: (amount: number) => void; title?; subtitle?;
  allowNegative?: boolean; tone?: 'text'|'income'|'expense'|'transfer'; confirmLabel?; requireValue?: boolean /* default true */ }
```

## TagPicker (`tags.tsx`) — maps 1:1 onto EditTransaction `TagEvent`s
```ts
{ visible; onDismiss; tags: readonly Tag[]; selectedTagIds: readonly TagId[]; onSearch: (query: string) => void;
  onSelect: (tag: Tag) => void; onDeselect: (tag) => void; onCreate?: (name: string) => void /* SaveTag */;
  onEdit?: (oldTag: Tag, newTag: Tag) => void; onDelete?: (tag: Tag) => void; selectOnly?: boolean /* reports */ }
```

## Edit sheets (`editSheets.tsx`)
```ts
AccountEditSheetProps { visible; onDismiss; account: LegacyAccount|null /* null = create */; baseCurrency: string; balance?: number;
  adjustBalanceMode?: boolean; forceNonZeroBalance?: boolean; autoFocus?: boolean;
  onCreate: (data: CreateAccountData) => void; onEdit?: (account: LegacyAccount, newBalance: number) => void }
accountEditPropsFrom(modal: AccountModalData|null)   // → visible/account/baseCurrency/balance/adjustBalanceMode/forceNonZeroBalance/autoFocus
CategoryEditSheetProps { visible; onDismiss; category: Category|null; autoFocus?: boolean;
  onCreate: (data: CreateCategoryData) => void; onEdit?: (updatedCategory: Category) => void }
categoryEditPropsFrom(modal: CategoryModalData|null)
```
Output matches the legacy modals exactly (`CreateAccountData` with ComposeColor; edited account
`{...account, name, currency, includeInBalance, icon, color: toArgb}` + balance; edited category
`{...category, name: NotBlankTrimmedString, color: ColorInt, icon: IconAsset}`).

## ReorderSheet (`reorder.tsx`)
```ts
ReorderSheetProps<T> { visible; onDismiss; items: readonly T[]; keyOf: (item: T) => string; renderItem: (item: T) => ReactNode;
  onReordered: (items: T[]) => void; title? }
ReorderItemLabel { iconName: string|null; color: number|null; title: string; subtitle?: string|null }
```
Drag by grip (RNGH pan) or ↑/↓ buttons (also a11y actions). Save returns the new order.

## Other
`timeServices()` → `{converter, provider, formatter}` from the app runtime (the `LocalTime*` locals live in the legacy
design layer, don't use them in fresh UI). `useOpenSession(visible)`.

## Data type sources
`Transaction`, `TransactionHistoryItem` `@ivy/base/legacy` · `TransactionHistoryDateDivider` `@ivy/wallet/domain/data` ·
`LegacyDueSection` `@ivy/legacy/data/DueSection` · legacy `Account`/`Budget`/`Loan` `@ivy/legacy/datamodel/*` · domain
`Account`/`Category`/`Tag`/`TagId` `@ivy/data/model/*` · `AccountData` `@ivy/legacy/data/model/AccountData` ·
`CategoryData` `@ivy/categories/CategoryData` · `DisplayBudget` `@ivy/budgets/model/DisplayBudget` · `DisplayLoan`
`@ivy/loans/loan/data/DisplayLoan` · `TimePeriod` `@ivy/legacy/data/model/TimePeriod` · `IvyCurrency`
`@ivy/wallet/domain/data/IvyCurrency` · `CreateAccountData`/`CreateCategoryData` `@ivy/wallet/domain/deprecated/logic/model`.

## Known `@ivy/fern/ui` gaps (worked around locally)
`Chip` has no `onLongPress`; `ItemIcon` has no neutral look; `Keypad` has no ± key; `ListRow` has no `selected` state;
no reorderable list primitive (lives in ReorderSheet).
