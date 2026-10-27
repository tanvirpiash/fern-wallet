/**
 * TransactionItem history: `TransactionRow` (one transaction or planned payment), `DateDividerRow`, `DueSectionHeader`
 * and `TransactionHistoryList` (FlatList with Upcoming/Overdue sections, date dividers and an empty state).
 *
 *   <Screen topBar={…} padded={false}>
 *     <TransactionHistoryList
 *       history={state.history} upcoming={state.upcoming} overdue={state.overdue}
 *       baseCurrency={state.baseData.baseCurrency} accounts={state.baseData.accounts}
 *       categories={state.baseData.categories}
 *       showAccountColors={state.shouldShowAccountSpecificColorInTransactions}
 *       onTransactionPress={(t) => openTransaction(t)}
 *       onPayOrGet={(t) => vm.onEvent(HomeEvent.PayOrGetPlanned({ transaction: t }))}
 *       …
 *     />
 *   </Screen>
 *
 * Functional reference: Kotlin `LazyListScope.transactions(…)` + `TransactionCard` (legacy-code).
 */
import { memo, type ReactElement, type ReactNode, type Ref } from 'react';
import { FlatList, View, type FlatListProps, type StyleProp, type ViewStyle } from 'react-native';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { Category } from '@fern/features/categories/data/categories';
import {
  Button,
  Card,
  ColorDot,
  EmptyState,
  FText,
  GroupedRow,
  groupPosition as positionInGroup,
  Icon,
  Icons,
  ItemIcon,
  MoneyText,
  SkeletonList,
  Tappable,
  useFern,
  type FernIcon,
  type GroupPosition,
  type MoneyKind,
} from '@fern/fern/ui';
import { capitalizeLocal, isNotNullOrBlank } from '@fern/core/text';
import type { LocalDate } from '@js-joda/core';
import { t } from '@fern/core/i18n';
import { toLocalDateTime, today } from '@fern/core/time/clock';
import { isDueOverdue, isDueUpcoming } from '@fern/core/time/period';
import { formatInstant, formatDate } from '@fern/core/time/format';
import {
  isDateDivider,
  isTransaction,
  type DateDivider,
  type HistoryItem,
  type TransactionItem,
} from '@fern/features/transactions/logic/transactionItem';

// ---------------------------------------------------------------- TransactionRow

export interface TransactionRowProps {
  transaction: TransactionItem;
  /** the transaction's account (null: deleted); its currency is the amount's */
  account: Account | null;
  /** a transfer's destination account (null: none or deleted) */
  toAccount: Account | null;
  /** the transaction's category (null: none, or not shown) */
  category: Category | null;
  baseCurrency: string;
  /** `shouldShowAccountSpecificColorInTransactions`: account color dots next to account names */
  showAccountColor?: boolean;
  /** tap on the row (Kotlin: only when the account still exists) */
  onPress?: (transaction: TransactionItem) => void;
  /** planned payment "Pay"/"Get" (shown when `dueDate != null && dateTime == null`) */
  onPayOrGet?: (transaction: TransactionItem) => void;
  /** planned payment "Skip" */
  onSkip?: (transaction: TransactionItem) => void;
  /** tap on the account name (Kotlin badge → `TransactionsScreen(accountId)`) */
  onAccountPress?: (account: Account) => void;
  /** tap on the category name (Kotlin badge → `TransactionsScreen(categoryId)`) */
  onCategoryPress?: (category: Category) => void;
  /** card shape inside a grouped list (`GroupPosition` from `@fern/fern/ui`; default `'single'`: a card of its own) */
  groupPosition?: GroupPosition;
  style?: StyleProp<ViewStyle>;
}

/** Kotlin `getTransactionDescription`. */
function transactionDescription(trn: TransactionItem): string | null {
  if (isNotNullOrBlank(trn.description)) return trn.description;
  if (trn.recurringRuleId != null && trn.dueDate == null && trn.paidForDateTime != null) {
    const paidFor = toLocalDateTime(trn.paidForDateTime);
    return t('bill_paid', capitalizeLocal(paidFor.month().name().toLowerCase()), paidFor.year().toString());
  }
  return null;
}

function typeLabel(type: TransactionType): string {
  switch (type) {
    case TransactionType.INCOME:
      return t('income');
    case TransactionType.EXPENSE:
      return t('expense');
    case TransactionType.TRANSFER:
      return t('transfer');
  }
}

function typeKind(type: TransactionType): MoneyKind {
  switch (type) {
    case TransactionType.INCOME:
      return 'income';
    case TransactionType.EXPENSE:
      return 'expense';
    case TransactionType.TRANSFER:
      return 'transfer';
  }
}

const TYPE_ICON: Record<TransactionType, FernIcon> = {
  [TransactionType.INCOME]: Icons.Income,
  [TransactionType.EXPENSE]: Icons.Expense,
  [TransactionType.TRANSFER]: Icons.Transfer,
};

const TYPE_SOFT = {
  income: 'incomeSoft',
  expense: 'expenseSoft',
  transfer: 'transferSoft',
  neutral: 'surfaceAlt',
} as const;

/** The transaction-type glyph in an item tile tinted by type (no category): same tile as the category `ItemIcon`. */
function TypeTile({ type }: { type: TransactionType }): ReactNode {
  const kind = typeKind(type);
  return (
    <ItemIcon
      iconName={null}
      color={null}
      neutral
      tint={kind}
      background={TYPE_SOFT[kind]}
      fallback={TYPE_ICON[type]}
    />
  );
}

/** Account/category name in the meta line; tappable when `onPress` is given. */
function MetaName({
  label,
  color,
  onPress,
}: {
  label: string;
  color?: number | null;
  onPress?: () => void;
}): ReactNode {
  const { space } = useFern();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flexShrink: 1 }}>
      {color != null && <ColorDot color={color} size={8} />}
      <FText variant="caption" color="textMuted" numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </FText>
    </View>
  );
  if (!onPress) return body;
  return (
    <Tappable
      onPress={onPress}
      scale={false}
      borderless
      hitSlop={10}
      accessibilityLabel={label}
      style={{ flexShrink: 1 }}
    >
      {body}
    </Tappable>
  );
}

/**
 * One transaction from the history (or an upcoming/overdue planned payment): category tile, title, account
 * (transfer: from → to), type-colored amount, due date + Skip / Pay·Get for planned payments, description and tags.
 * Memoized: in a list it renders again only when one of its props changes (pass stable callbacks).
 */
export const TransactionRow = memo(function TransactionRow({
  transaction: trn,
  account,
  toAccount,
  category,
  baseCurrency,
  showAccountColor = false,
  onPress,
  onPayOrGet,
  onSkip,
  onAccountPress,
  onCategoryPress,
  groupPosition = 'single',
  style,
}: TransactionRowProps): ReactNode {
  const { space } = useFern();

  const currency = account?.currency ?? baseCurrency;
  const toCurrency = toAccount?.currency ?? baseCurrency;

  const isTransfer = trn.type === TransactionType.TRANSFER;
  const isExpense = trn.type === TransactionType.EXPENSE;
  const kind = typeKind(trn.type);

  // Kotlin TypeAmountCurrency: upcoming / overdue expense styles, by day like the lists (`isDueUpcoming`: due today or
  // later / before today, app zone). NOTE: Kotlin styled a payment due earlier today as overdue in the "due on" text
  const upcomingExpense = isExpense && trn.dueDate != null && isDueUpcoming(trn.dueDate);
  const overdueExpense = isExpense && trn.dueDate != null && isDueOverdue(trn.dueDate);
  const dueUpcoming = trn.dueDate != null && isDueUpcoming(trn.dueDate);
  const planned = trn.dueDate != null && trn.dateTime == null;

  const hasTitle = isNotNullOrBlank(trn.title);
  const title = hasTitle ? trn.title! : (category?.name ?? typeLabel(trn.type));
  const description = transactionDescription(trn);
  const amount = trn.amount;

  const deleted = t('deleted');
  const accountName = account?.name ?? deleted;
  const pressable = onPress != null && account != null;

  return (
    <GroupedRow position={groupPosition} dividerInset={space.l + 44 + space.m} style={style}>
      <Tappable
        onPress={pressable ? () => onPress(trn) : undefined}
        disabled={!pressable}
        scale={false}
        style={{ paddingHorizontal: space.l, paddingVertical: space.m, gap: space.m }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m }}>
          {/* the row reads its texts; the type only shows as a glyph or color, so the tile says it */}
          <View accessibilityLabel={typeLabel(trn.type)}>
            {category != null ? (
              <ItemIcon iconName={category.icon ?? 'category'} color={category.color} />
            ) : (
              <TypeTile type={trn.type} />
            )}
          </View>
          <View style={{ flex: 1, gap: space.xxs, minHeight: 44, justifyContent: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.s }}>
              <FText variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {title}
              </FText>
              <MoneyText
                amount={amount}
                currency={currency}
                kind={kind}
                size="M"
                align="right"
                color={upcomingExpense ? 'accent' : overdueExpense ? 'danger' : undefined}
              />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flex: 1 }}>
                <MetaName
                  label={accountName}
                  color={showAccountColor && account != null ? account.color : null}
                  onPress={account != null && onAccountPress ? () => onAccountPress(account) : undefined}
                />
                {isTransfer && (
                  <>
                    <Icon icon={Icons.ArrowRight} size={12} color="textSubtle" />
                    <MetaName
                      label={toAccount?.name ?? deleted}
                      color={showAccountColor && toAccount != null ? toAccount.color : null}
                      onPress={toAccount != null && onAccountPress ? () => onAccountPress(toAccount) : undefined}
                    />
                  </>
                )}
                {category != null && (hasTitle || isTransfer) && (
                  <>
                    <FText variant="caption" color="textSubtle">
                      ·
                    </FText>
                    <MetaName
                      label={category.name}
                      onPress={onCategoryPress ? () => onCategoryPress(category) : undefined}
                    />
                  </>
                )}
              </View>
              {isTransfer && toCurrency !== currency && (
                <MoneyText amount={trn.toAmount} currency={toCurrency} size="S" align="right" />
              )}
            </View>
            {trn.dueDate != null && (
              <FText variant="label" color={dueUpcoming ? 'accent' : 'danger'} numberOfLines={1}>
                {t('due_on', formatInstant(trn.dueDate, { weekDay: true }))}
              </FText>
            )}
            {description != null && (
              <FText variant="caption" color="textMuted" numberOfLines={3}>
                {description}
              </FText>
            )}
            {trn.tags.length > 0 && (
              <FText variant="caption" color="transfer" numberOfLines={1}>
                {trn.tags.map((t) => `#${t.name}`).join('  ')}
              </FText>
            )}
          </View>
        </View>
      </Tappable>
      {/* beside the row's press, not inside it: a Compose button inside a Tappable never gets its tap */}
      {planned && (onPayOrGet || onSkip) && (
        <View
          style={{
            flexDirection: 'row',
            gap: space.s,
            paddingLeft: space.l + 44 + space.m,
            paddingRight: space.l,
            paddingBottom: space.m,
          }}
        >
          {onSkip && (
            <Button label={t('skip')} variant="secondary" size="s" onPress={() => onSkip(trn)} style={{ flex: 1 }} />
          )}
          {onPayOrGet && (
            <Button
              label={isExpense ? t('pay') : t('get')}
              variant="primary"
              size="s"
              onPress={() => onPayOrGet(trn)}
              style={{ flex: 1 }}
            />
          )}
        </View>
      )}
    </GroupedRow>
  );
});

// ---------------------------------------------------------------- DateDividerRow

export interface DateDividerRowProps {
  date: LocalDate;
  income: number;
  expenses: number;
  baseCurrency: string;
  /** extra space above (default: `space.xl`, none for the first item) */
  first?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Day header of the history: "Today · October 19." and the day's cashflow (income − expenses). Memoized. */
export const DateDividerRow = memo(function DateDividerRow({
  date,
  income,
  expenses,
  baseCurrency,
  first,
  style,
}: DateDividerRowProps): ReactNode {
  const { space } = useFern();
  const todayDate = today();
  const dayLabel = date.equals(todayDate)
    ? t('today')
    : date.equals(todayDate.minusDays(1))
      ? t('yesterday')
      : date.equals(todayDate.plusDays(1))
        ? t('tomorrow')
        : formatDate(date, 'EEEE');
  const dateLabel = formatDate(date, todayDate.year() === date.year() ? 'MMMM dd.' : 'MMM dd. yyy');
  return (
    <View
      accessibilityRole="header"
      style={[
        {
          flexDirection: 'row',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: space.m,
          paddingTop: first ? space.s : space.xl,
          paddingBottom: space.s,
          paddingHorizontal: space.xs,
        },
        style,
      ]}
    >
      <View style={{ flexShrink: 1 }}>
        <FText variant="label" numberOfLines={1}>
          {dayLabel}
        </FText>
        <FText variant="caption" color="textMuted" numberOfLines={1}>
          {dateLabel}
        </FText>
      </View>
      <MoneyText amount={income - expenses} currency={baseCurrency} size="S" color="textMuted" align="right" />
    </View>
  );
});

// ---------------------------------------------------------------- DueSectionHeader

/** An upcoming/overdue section (Home, account / category transactions, report). */
export interface DueSectionData {
  readonly trns: readonly TransactionItem[];
  readonly expanded: boolean;
  /** section totals, positive numbers */
  readonly income: number;
  readonly expenses: number;
}

export interface DueSectionHeaderProps {
  kind: 'upcoming' | 'overdue';
  count: number;
  income: number;
  expenses: number;
  currency: string;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** "Skip all" (shown while expanded; Kotlin: overdue only) */
  onSkipAll?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Collapsible "Upcoming" / "Overdue" header with the section's income/expense totals. */
export function DueSectionHeader({
  kind,
  count,
  income,
  expenses,
  currency,
  expanded,
  onExpandedChange,
  onSkipAll,
  style,
}: DueSectionHeaderProps): ReactNode {
  const { space } = useFern();
  const upcoming = kind === 'upcoming';
  const title = upcoming ? t('upcoming') : t('overdue');
  return (
    <View style={[{ gap: space.s, paddingTop: space.s }, style]}>
      <Card
        tone={upcoming ? 'accent' : 'danger'}
        onPress={() => onExpandedChange(!expanded)}
        scale={false}
        accessibilityLabel={`${title}, ${count}`}
        accessibilityState={{ expanded }}
        style={{
          minHeight: 56,
          paddingVertical: space.m,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.m,
        }}
      >
        <Icon icon={upcoming ? Icons.Planned : Icons.Warning} size={20} color={upcoming ? 'onAccentSoft' : 'danger'} />
        <View style={{ flex: 1 }}>
          <FText variant="bodyStrong" color={upcoming ? 'onAccentSoft' : 'danger'}>
            {`${title} (${count})`}
          </FText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {income !== 0 && <MoneyText amount={income} currency={currency} kind="income" size="S" align="right" />}
          {expenses !== 0 && <MoneyText amount={expenses} currency={currency} kind="expense" size="S" align="right" />}
        </View>
        <Icon
          icon={expanded ? Icons.ChevronUp : Icons.ChevronDown}
          size={18}
          color={upcoming ? 'onAccentSoft' : 'danger'}
        />
      </Card>
      {expanded && onSkipAll && (
        <Button
          label={t('skip_all')}
          variant="secondary"
          size="s"
          onPress={onSkipAll}
          style={{ alignSelf: 'flex-end' }}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------- TransactionHistoryList

/** A row of the flattened history list (exported for `flatListProps` typing). */
export type HistoryListItem =
  | {
      readonly kind: 'due';
      readonly key: string;
      readonly which: 'upcoming' | 'overdue';
      readonly section: DueSectionData;
    }
  | { readonly kind: 'trn'; readonly key: string; readonly trn: TransactionItem; readonly pos: GroupPosition }
  | {
      readonly kind: 'divider';
      readonly key: string;
      readonly divider: DateDivider;
      readonly first: boolean;
    };

/** Flattens sections + history into list rows (pure; exported for tests and custom lists). */
export function buildHistoryItems(
  history: readonly HistoryItem[],
  upcoming: DueSectionData | null,
  overdue: DueSectionData | null,
): HistoryListItem[] {
  const out: HistoryListItem[] = [];
  const due = (which: 'upcoming' | 'overdue', s: DueSectionData | null): void => {
    if (s == null || s.trns.length === 0) return;
    out.push({ kind: 'due', key: `${which}_section`, which, section: s });
    if (s.expanded) {
      s.trns.forEach((trn, i) =>
        out.push({ kind: 'trn', key: `${which[0]}:${trn.id}`, trn, pos: positionInGroup(i, s.trns.length) }),
      );
    }
  };
  due('upcoming', upcoming);
  due('overdue', overdue);

  let run: TransactionItem[] = [];
  const flush = (): void => {
    run.forEach((trn, i) => out.push({ kind: 'trn', key: `h:${trn.id}`, trn, pos: positionInGroup(i, run.length) }));
    run = [];
  };
  history.forEach((it, index) => {
    if (isTransaction(it)) {
      run.push(it);
    } else if (isDateDivider(it)) {
      flush();
      out.push({
        kind: 'divider',
        key: `d:${it.date.toString()}`,
        divider: it,
        first: index === 0 && out.length === 0,
      });
    }
  });
  flush();
  return out;
}

export interface TransactionHistoryListProps {
  history: readonly HistoryItem[];
  /** `{ trns, expanded, income, expenses }`; null = none */
  upcoming?: DueSectionData | null;
  overdue?: DueSectionData | null;
  baseCurrency: string;
  accounts: readonly Account[];
  categories: readonly Category[];
  /** `shouldShowAccountSpecificColorInTransactions` */
  showAccountColors?: boolean;
  /** Kotlin: every item opens `EditTransactionScreen` — use `openTransaction(trn)` */
  onTransactionPress: (transaction: TransactionItem) => void;
  /** planned payment "Pay"/"Get" (no button when omitted) */
  onPayOrGet?: (transaction: TransactionItem) => void;
  onSkip?: (transaction: TransactionItem) => void;
  /** overdue "Skip all" */
  onSkipAll?: (transactions: readonly TransactionItem[]) => void;
  onUpcomingExpandedChange?: (expanded: boolean) => void;
  onOverdueExpandedChange?: (expanded: boolean) => void;
  /** account name tap — `openAccountTransactions(account.id)` */
  onAccountPress?: (account: Account) => void;
  /** category name tap — `openCategoryTransactions(category.id)` */
  onCategoryPress?: (category: Category) => void;
  /** above the list (balance header, period selector, search field…) — scrolls with it */
  ListHeaderComponent?: ReactElement | null;
  ListFooterComponent?: ReactElement | null;
  /** default `R.string.no_transactions` */
  emptyTitle?: string;
  emptyMessage?: string;
  /** empty-state icon (default `Icons.Receipt`) */
  emptyIcon?: FernIcon;
  /** nothing loaded yet: skeleton rows instead of the empty state */
  loading?: boolean;
  /** space below the last item (default `space.fabClearance`: clears a FAB / bottom bar) */
  bottomInset?: number;
  listRef?: Ref<FlatList<HistoryListItem>>;
  /** any other FlatList prop (onScroll, refreshControl, contentContainerStyle…) */
  flatListProps?: Omit<FlatListProps<HistoryListItem>, 'data' | 'renderItem' | 'keyExtractor'>;
}

/**
 * The transaction history as a FlatList: Upcoming and Overdue collapsible sections (planned payments with Pay/Get and
 * Skip, "Skip all" for overdue), then the history grouped by day under date dividers, and an `EmptyState` when there
 * is nothing at all (skeleton rows while `loading`). Use it inside `<Screen padded={false}>`; it pads itself with
 * the gutter.
 */
export function TransactionHistoryList({
  history,
  upcoming,
  overdue,
  baseCurrency,
  accounts,
  categories,
  showAccountColors = false,
  onTransactionPress,
  onPayOrGet,
  onSkip,
  onSkipAll,
  onUpcomingExpandedChange,
  onOverdueExpandedChange,
  onAccountPress,
  onCategoryPress,
  ListHeaderComponent,
  ListFooterComponent,
  emptyTitle,
  emptyMessage,
  emptyIcon = Icons.Receipt,
  loading = false,
  bottomInset,
  listRef,
  flatListProps,
}: TransactionHistoryListProps): ReactNode {
  const { space } = useFern();
  const up = upcoming ?? null;
  const over = overdue ?? null;
  const items = buildHistoryItems(history, up, over);
  const accountsById = new Map(accounts.map((a) => [a.id, a]));
  const categoriesById = new Map(categories.map((c) => [c.id, c]));

  const renderItem = ({ item }: { item: HistoryListItem }): ReactElement => {
    switch (item.kind) {
      case 'due': {
        const s = item.section;
        const upcomingSection = item.which === 'upcoming';
        return (
          <DueSectionHeader
            kind={item.which}
            count={s.trns.length}
            income={s.income}
            expenses={s.expenses}
            currency={baseCurrency}
            expanded={s.expanded}
            onExpandedChange={(e) => (upcomingSection ? onUpcomingExpandedChange : onOverdueExpandedChange)?.(e)}
            onSkipAll={!upcomingSection && onSkipAll ? () => onSkipAll(s.trns) : undefined}
            style={{ paddingBottom: s.expanded ? space.s : 0 }}
          />
        );
      }
      case 'divider':
        return (
          <DateDividerRow
            date={item.divider.date}
            income={item.divider.income}
            expenses={item.divider.expenses}
            baseCurrency={baseCurrency}
            first={item.first}
          />
        );
      case 'trn':
        return (
          <TransactionRow
            transaction={item.trn}
            account={accountsById.get(item.trn.accountId) ?? null}
            toAccount={item.trn.toAccountId != null ? (accountsById.get(item.trn.toAccountId) ?? null) : null}
            category={item.trn.categoryId != null ? (categoriesById.get(item.trn.categoryId) ?? null) : null}
            baseCurrency={baseCurrency}
            showAccountColor={showAccountColors}
            onPress={onTransactionPress}
            onPayOrGet={onPayOrGet}
            onSkip={onSkip}
            onAccountPress={onAccountPress}
            onCategoryPress={onCategoryPress}
            groupPosition={item.pos}
          />
        );
    }
  };

  return (
    <FlatList
      ref={listRef}
      // cells render again only for a changed item or renderItem (RN re-renders every mounted cell otherwise)
      strictMode
      data={items}
      keyExtractor={(it) => it.key}
      renderItem={renderItem}
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      ListFooterComponent={ListFooterComponent ?? undefined}
      ListEmptyComponent={
        loading ? (
          <SkeletonList count={4} grouped style={{ marginTop: space.l }} />
        ) : (
          <EmptyState icon={emptyIcon} title={emptyTitle ?? t('no_transactions')} message={emptyMessage} />
        )
      }
      keyboardShouldPersistTaps="handled"
      // the default window (21 screens: 10 below the first one at the top) kept mounting rows in batches long after
      // the first paint; 9 keeps 4 screens ahead. The first render still fills a list-only screen (10 rows).
      windowSize={9}
      maxToRenderPerBatch={8}
      {...flatListProps}
      contentContainerStyle={[
        { paddingHorizontal: space.gutter, paddingBottom: bottomInset ?? space.fabClearance },
        flatListProps?.contentContainerStyle,
      ]}
    />
  );
}
