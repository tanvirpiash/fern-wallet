/**
 * Transaction history: `TransactionRow` (one transaction or planned payment), `DateDividerRow`, `DueSectionHeader`
 * and `TransactionHistoryList` (FlatList with Upcoming/Overdue sections, date dividers and an empty state).
 *
 *   <Screen topBar={…} padded={false}>
 *     <TransactionHistoryList
 *       history={state.history} upcoming={state.upcoming} overdue={state.overdue}
 *       baseCurrency={state.baseData.baseCurrency} accounts={state.baseData.accounts}
 *       categories={state.baseData.categories}
 *       showAccountColors={state.shouldShowAccountSpecificColorInTransactions}
 *       onTransactionPress={(t) => openTransaction(nav, t)}
 *       onPayOrGet={(t) => vm.onEvent(HomeEvent.PayOrGetPlanned({ transaction: t }))}
 *       …
 *     />
 *   </Screen>
 *
 * Functional reference: Kotlin `LazyListScope.transactions(…)` + `TransactionCard` (legacy-code).
 */
import type { ReactElement, ReactNode, Ref } from 'react';
import { FlatList, View, type FlatListProps, type StyleProp, type ViewStyle } from 'react-native';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import {
  Button,
  ColorDot,
  Divider,
  EmptyState,
  FText,
  Icon,
  Icons,
  ItemIcon,
  MoneyText,
  Tappable,
  useFern,
  type FernIcon,
  type MoneyKind,
} from '@ivy/fern/ui';
import type { LocalDate } from '@ivy/java/time';
import type { LegacyDueSection } from '@ivy/legacy/data/DueSection';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { dateNowLocal, dateNowUTC, formatLocal, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import type { TransactionHistoryDateDivider } from '@ivy/wallet/domain/data/TransactionHistoryDateDivider';
import { timeServices } from './internal';

// ---------------------------------------------------------------- history item guards

/** `item is Transaction` */
export function isTransaction(item: TransactionHistoryItem): item is Transaction {
  return item._tag === 'Transaction';
}

/** `item is TransactionHistoryDateDivider` */
export function isDateDivider(item: TransactionHistoryItem): item is TransactionHistoryDateDivider {
  return item._tag === 'TransactionHistoryDateDivider';
}

// ---------------------------------------------------------------- grouped surfaces

/** Where a row sits in a visual group (rows of one day / one section share a card). */
export type GroupPosition = 'single' | 'first' | 'middle' | 'last';

function useGroupStyle(pos: GroupPosition): ViewStyle {
  const { colors, radius } = useFern();
  const top = pos === 'single' || pos === 'first';
  const bottom = pos === 'single' || pos === 'last';
  return {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: top ? 1 : 0,
    borderBottomWidth: bottom ? 1 : 0,
    borderTopLeftRadius: top ? radius.l : 0,
    borderTopRightRadius: top ? radius.l : 0,
    borderBottomLeftRadius: bottom ? radius.l : 0,
    borderBottomRightRadius: bottom ? radius.l : 0,
    overflow: 'hidden',
  };
}

// ---------------------------------------------------------------- TransactionRow

export interface TransactionRowProps {
  transaction: Transaction;
  /** all accounts (legacy model) — resolves account, to-account and currency */
  accounts: readonly Account[];
  categories: readonly Category[];
  baseCurrency: string;
  /** `shouldShowAccountSpecificColorInTransactions`: account color dots next to account names */
  showAccountColor?: boolean;
  /** tap on the row (Kotlin: only when the account still exists) */
  onPress?: (transaction: Transaction) => void;
  /** planned payment "Pay"/"Get" (shown when `dueDate != null && dateTime == null`) */
  onPayOrGet?: (transaction: Transaction) => void;
  /** planned payment "Skip" */
  onSkip?: (transaction: Transaction) => void;
  /** tap on the account name (Kotlin badge → `TransactionsScreen(accountId)`) */
  onAccountPress?: (account: Account) => void;
  /** tap on the category name (Kotlin badge → `TransactionsScreen(categoryId)`) */
  onCategoryPress?: (category: Category) => void;
  /** card shape inside a grouped list (default `'single'`: a card of its own) */
  groupPosition?: GroupPosition;
  style?: StyleProp<ViewStyle>;
}

/** Kotlin `getTransactionDescription`. */
function transactionDescription(trn: Transaction): string | null {
  if (isNotNullOrBlank(trn.description)) return trn.description;
  if (trn.recurringRuleId != null && trn.dueDate == null && trn.paidFor != null) {
    const paidFor = timeServices().converter.toLocalDateTime(trn.paidFor);
    return stringResource(
      R.string.bill_paid,
      capitalizeLocal(paidFor.month().name().toLowerCase()),
      paidFor.year().toString(),
    );
  }
  return null;
}

function typeLabel(type: TransactionType): string {
  switch (type) {
    case TransactionType.INCOME:
      return stringResource(R.string.income);
    case TransactionType.EXPENSE:
      return stringResource(R.string.expense);
    case TransactionType.TRANSFER:
      return stringResource(R.string.transfer);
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

/** A neutral tile with the transaction-type glyph (no category). */
function TypeTile({ type }: { type: TransactionType }): ReactNode {
  const { colors, radius } = useFern();
  const kind = typeKind(type);
  const bg = kind === 'income' ? colors.incomeSoft : kind === 'expense' ? colors.expenseSoft : colors.transferSoft;
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: radius.m,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon icon={TYPE_ICON[type]} size={22} color={kind} />
    </View>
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
 */
export function TransactionRow({
  transaction: trn,
  accounts,
  categories,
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
  const group = useGroupStyle(groupPosition);
  const { converter, provider, formatter } = timeServices();

  const account = accounts.find((a) => a.id === trn.accountId) ?? null;
  const toAccount = trn.toAccountId != null ? (accounts.find((a) => a.id === trn.toAccountId) ?? null) : null;
  const category = trn.categoryId != null ? (categories.find((c) => c.id.value === trn.categoryId) ?? null) : null;
  const currency = account?.currency ?? baseCurrency;
  const toCurrency = toAccount?.currency ?? baseCurrency;

  const isTransfer = trn.type === TransactionType.TRANSFER;
  const isExpense = trn.type === TransactionType.EXPENSE;
  const kind = typeKind(trn.type);

  // Kotlin TypeAmountCurrency: upcoming / overdue expense styles
  const dueLocal = trn.dueDate != null ? converter.toLocalDateTime(trn.dueDate) : null;
  const upcomingExpense = isExpense && dueLocal != null && dueLocal.isAfter(timeNowUTC());
  const overdueExpense = isExpense && dueLocal != null && dueLocal.isBefore(dateNowUTC().atStartOfDay());
  const dueInFuture = trn.dueDate != null && trn.dueDate.isAfter(provider.utcNow());
  const planned = trn.dueDate != null && trn.dateTime == null;

  const hasTitle = isNotNullOrBlank(trn.title);
  const title = hasTitle ? trn.title! : (category?.name.value ?? typeLabel(trn.type));
  const description = transactionDescription(trn);
  const amount = trn.amount.toDouble();

  const deleted = stringResource(R.string.deleted);
  const accountName = account?.name ?? deleted;
  const pressable = onPress != null && account != null;

  return (
    <View style={[group, style]}>
      {groupPosition === 'middle' || groupPosition === 'last' ? <Divider inset={space.l + 44 + space.m} /> : null}
      <Tappable
        onPress={pressable ? () => onPress(trn) : undefined}
        disabled={!pressable}
        scale={false}
        accessibilityLabel={`${title}, ${typeLabel(trn.type)}`}
        style={{ paddingHorizontal: space.l, paddingVertical: space.m, gap: space.m }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m }}>
          {category != null ? (
            <ItemIcon iconName={category.icon?.id ?? 'category'} color={category.color.value} />
          ) : (
            <TypeTile type={trn.type} />
          )}
          <View style={{ flex: 1, gap: 2, minHeight: 44, justifyContent: 'center' }}>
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
                      label={category.name.value}
                      onPress={onCategoryPress ? () => onCategoryPress(category) : undefined}
                    />
                  </>
                )}
              </View>
              {isTransfer && toCurrency !== currency && (
                <MoneyText amount={trn.toAmount.toDouble()} currency={toCurrency} size="S" align="right" />
              )}
            </View>
            {trn.dueDate != null && (
              <FText variant="label" color={dueInFuture ? 'accent' : 'danger'} numberOfLines={1}>
                {stringResource(
                  R.string.due_on,
                  formatter.formatLocal(trn.dueDate, TimeFormatter.Style.DateOnly({ includeWeekDay: true })),
                )}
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
        {planned && (onPayOrGet || onSkip) && (
          <View style={{ flexDirection: 'row', gap: space.s, paddingLeft: 44 + space.m }}>
            {onSkip && (
              <Button
                label={stringResource(R.string.skip)}
                variant="secondary"
                size="s"
                onPress={() => onSkip(trn)}
                style={{ flex: 1 }}
              />
            )}
            {onPayOrGet && (
              <Button
                label={isExpense ? stringResource(R.string.pay) : stringResource(R.string.get)}
                variant="primary"
                size="s"
                onPress={() => onPayOrGet(trn)}
                style={{ flex: 1 }}
              />
            )}
          </View>
        )}
      </Tappable>
    </View>
  );
}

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

/** Day header of the history: "Today · October 19." and the day's cashflow (income − expenses). */
export function DateDividerRow({ date, income, expenses, baseCurrency, first, style }: DateDividerRowProps): ReactNode {
  const { space } = useFern();
  const today = dateNowLocal();
  const dayLabel = date.equals(today)
    ? stringResource(R.string.today)
    : date.equals(today.minusDays(1))
      ? stringResource(R.string.yesterday)
      : date.equals(today.plusDays(1))
        ? stringResource(R.string.tomorrow)
        : formatLocal(date, 'EEEE');
  const dateLabel = formatLocal(date, today.year() === date.year() ? 'MMMM dd.' : 'MMM dd. yyy');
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
}

// ---------------------------------------------------------------- DueSectionHeader

/** An upcoming/overdue section, from `LegacyDueSection` (Home) or plain values (TransactionsState). */
export interface DueSectionData {
  readonly trns: readonly Transaction[];
  readonly expanded: boolean;
  /** section totals, positive numbers */
  readonly income: number;
  readonly expenses: number;
}

export type DueSection = LegacyDueSection | DueSectionData;

export function dueSectionData(section: DueSection | null | undefined): DueSectionData | null {
  if (section == null) return null;
  if ('stats' in section) {
    return {
      trns: section.trns,
      expanded: section.expanded,
      income: section.stats.income.toDouble(),
      expenses: section.stats.expense.abs().toDouble(),
    };
  }
  return section;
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
  const { colors, radius, space } = useFern();
  const upcoming = kind === 'upcoming';
  const title = upcoming ? stringResource(R.string.upcoming) : stringResource(R.string.overdue);
  return (
    <View style={[{ gap: space.s, paddingTop: space.s }, style]}>
      <Tappable
        onPress={() => onExpandedChange(!expanded)}
        scale={false}
        accessibilityLabel={`${title}, ${count}`}
        accessibilityState={{ selected: expanded }}
        style={{
          minHeight: 56,
          borderRadius: radius.l,
          backgroundColor: upcoming ? colors.accentSoft : colors.dangerSoft,
          paddingHorizontal: space.l,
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
      </Tappable>
      {expanded && onSkipAll && (
        <Button
          label={stringResource(R.string.skip_all)}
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
  | { readonly kind: 'trn'; readonly key: string; readonly trn: Transaction; readonly pos: GroupPosition }
  | {
      readonly kind: 'divider';
      readonly key: string;
      readonly divider: TransactionHistoryDateDivider;
      readonly first: boolean;
    };

function positions(count: number, i: number): GroupPosition {
  if (count === 1) return 'single';
  if (i === 0) return 'first';
  return i === count - 1 ? 'last' : 'middle';
}

/** Flattens sections + history into list rows (pure; exported for tests and custom lists). */
export function buildHistoryItems(
  history: readonly TransactionHistoryItem[],
  upcoming: DueSectionData | null,
  overdue: DueSectionData | null,
): HistoryListItem[] {
  const out: HistoryListItem[] = [];
  const due = (which: 'upcoming' | 'overdue', s: DueSectionData | null): void => {
    if (s == null || s.trns.length === 0) return;
    out.push({ kind: 'due', key: `${which}_section`, which, section: s });
    if (s.expanded) {
      s.trns.forEach((trn, i) =>
        out.push({ kind: 'trn', key: `${which[0]}:${trn.id}`, trn, pos: positions(s.trns.length, i) }),
      );
    }
  };
  due('upcoming', upcoming);
  due('overdue', overdue);

  let run: Transaction[] = [];
  const flush = (): void => {
    run.forEach((trn, i) => out.push({ kind: 'trn', key: `h:${trn.id}`, trn, pos: positions(run.length, i) }));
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
  history: readonly TransactionHistoryItem[];
  /** Home: `state.upcoming` (LegacyDueSection); Transactions: `{ trns, expanded, income, expenses }`; null = none */
  upcoming?: DueSection | null;
  overdue?: DueSection | null;
  baseCurrency: string;
  accounts: readonly Account[];
  categories: readonly Category[];
  /** `shouldShowAccountSpecificColorInTransactions` */
  showAccountColors?: boolean;
  /** Kotlin: every item opens `EditTransactionScreen` — use `openTransaction(nav, trn)` */
  onTransactionPress: (transaction: Transaction) => void;
  onPayOrGet: (transaction: Transaction) => void;
  onSkip?: (transaction: Transaction) => void;
  /** overdue "Skip all" */
  onSkipAll?: (transactions: readonly Transaction[]) => void;
  onUpcomingExpandedChange?: (expanded: boolean) => void;
  onOverdueExpandedChange?: (expanded: boolean) => void;
  /** account name tap — `openAccountTransactions(nav, account.id)` */
  onAccountPress?: (account: Account) => void;
  /** category name tap — `openCategoryTransactions(nav, category.id.value)` */
  onCategoryPress?: (category: Category) => void;
  /** above the list (balance header, period selector, search field…) — scrolls with it */
  ListHeaderComponent?: ReactElement | null;
  ListFooterComponent?: ReactElement | null;
  /** default `R.string.no_transactions` */
  emptyTitle?: string;
  emptyMessage?: string;
  /** space below the last item (default 120: clears a FAB / bottom bar) */
  bottomInset?: number;
  listRef?: Ref<FlatList<HistoryListItem>>;
  /** any other FlatList prop (onScroll, refreshControl, contentContainerStyle…) */
  flatListProps?: Omit<FlatListProps<HistoryListItem>, 'data' | 'renderItem' | 'keyExtractor'>;
}

/**
 * The transaction history as a FlatList: Upcoming and Overdue collapsible sections (planned payments with Pay/Get and
 * Skip, "Skip all" for overdue), then the history grouped by day under date dividers, and an `EmptyState` when there
 * is nothing at all. Use it inside `<Screen padded={false}>`; it pads itself with the gutter.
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
  bottomInset = 120,
  listRef,
  flatListProps,
}: TransactionHistoryListProps): ReactNode {
  const { space } = useFern();
  const up = dueSectionData(upcoming);
  const over = dueSectionData(overdue);
  const items = buildHistoryItems(history, up, over);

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
            accounts={accounts}
            categories={categories}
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
      data={items}
      keyExtractor={(it) => it.key}
      renderItem={renderItem}
      ListHeaderComponent={ListHeaderComponent ?? undefined}
      ListFooterComponent={ListFooterComponent ?? undefined}
      ListEmptyComponent={
        <EmptyState
          icon={Icons.Receipt}
          title={emptyTitle ?? stringResource(R.string.no_transactions)}
          message={emptyMessage}
        />
      }
      keyboardShouldPersistTaps="handled"
      {...flatListProps}
      contentContainerStyle={[
        { paddingHorizontal: space.gutter, paddingBottom: bottomInset },
        flatListProps?.contentContainerStyle,
      ]}
    />
  );
}
