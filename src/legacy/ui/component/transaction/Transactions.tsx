import { Column, Spacer } from '@ivy/compose/foundation/layout';
import type { LazyListScope } from '@ivy/compose/foundation/lazy';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text, TextAlign } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { firstOrNull } from '@ivy/kotlin/collections';
import { kEquals } from '@ivy/kotlin/equals';
import type { AppBaseData } from '@ivy/legacy/data/AppBaseData';
import type { LegacyDueSection } from '@ivy/legacy/data/DueSection';
import type { Navigation } from '@ivy/navigation/Navigation';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { EditTransactionScreen } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import type { TransactionHistoryDateDivider } from '@ivy/wallet/domain/data/TransactionHistoryDateDivider';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import { Black, Gradient, Gray, Orange, Red, White } from '@ivy/wallet/ui/theme/IvyColors';
import { HistoryDateDivider } from './HistoryDateDivider';
import { TransactionCard } from './TransactionCard';
import { SectionDivider } from './TransactionSectionDivider';

// NOTE(port): `is Transaction` / `is TransactionHistoryDateDivider` on the open `TransactionHistoryItem`
// interface are checked structurally (`accountId` / `income`+`expenses` fields).
function isTransaction(it: TransactionHistoryItem): it is Transaction {
  return typeof it === 'object' && it !== null && 'accountId' in it;
}

function isTransactionHistoryDateDivider(it: TransactionHistoryItem): it is TransactionHistoryDateDivider {
  return typeof it === 'object' && it !== null && 'income' in it && 'expenses' in it && !('accountId' in it);
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `LazyListScope.transactions(…)` -> `transactions(scope, { … })`. Every Kotlin caller uses named
 * arguments (and a defaulted parameter precedes required ones), so the parameters are one object.
 */
export function transactions(
  self: LazyListScope,
  {
    baseData,

    upcoming,
    overdue,
    history,

    emptyStateTitle = stringRes(R.string.no_transactions),
    emptyStateText,

    dateDividerMarginTop = null,
    lastItemSpacer = null,
    shouldShowAccountSpecificColorInTransactions,
    onPayOrGet,
    setUpcomingExpanded,
    setOverdueExpanded,
    onSkipTransaction = () => {},
    onSkipAllTransactions = () => {},
  }: {
    baseData: AppBaseData;

    upcoming: LegacyDueSection | null;
    overdue: LegacyDueSection | null;
    history: readonly TransactionHistoryItem[];

    emptyStateTitle?: string;
    emptyStateText: string;

    dateDividerMarginTop?: Dp | null;
    lastItemSpacer?: Dp | null;
    shouldShowAccountSpecificColorInTransactions: boolean;
    onPayOrGet: (transaction: Transaction) => void;
    setUpcomingExpanded: (expanded: boolean) => void;
    setOverdueExpanded: (expanded: boolean) => void;
    onSkipTransaction?: (transaction: Transaction) => void;
    onSkipAllTransactions?: (transactions: readonly Transaction[]) => void;
  },
): void {
  upcomingSection(self, {
    baseData: baseData,
    upcoming: upcoming,
    shouldShowAccountSpecificColorInTransactions: shouldShowAccountSpecificColorInTransactions,
    onPayOrGet: onPayOrGet,
    onSkipTransaction: onSkipTransaction,
    setExpanded: setUpcomingExpanded,
  });

  overdueSection(self, {
    baseData: baseData,
    overdue: overdue,

    onPayOrGet: onPayOrGet,
    onSkipTransaction: onSkipTransaction,
    onSkipAllTransactions: onSkipAllTransactions,
    shouldShowAccountSpecificColorInTransactions: shouldShowAccountSpecificColorInTransactions,
    setExpanded: setOverdueExpanded,
  });

  historySection(self, {
    baseData: baseData,

    history: history,
    shouldShowAccountSpecificColorInTransactions: shouldShowAccountSpecificColorInTransactions,
    dateDividerMarginTop: dateDividerMarginTop,
    onPayOrGet: onPayOrGet,
  });

  if (
    (upcoming == null || upcoming.trns.length === 0) &&
    (overdue == null || overdue.trns.length === 0) &&
    history.length === 0
  ) {
    self.item(() => <NoTransactionsEmptyState emptyStateTitle={emptyStateTitle} emptyStateText={emptyStateText} />);
  }

  scrollHackSpacer(self, {
    history: history,
    upcoming: upcoming,
    overdue: overdue,
    lastItemSpacer: lastItemSpacer,
  });
}

function upcomingSection(
  self: LazyListScope,
  {
    baseData,

    upcoming,
    shouldShowAccountSpecificColorInTransactions,
    onPayOrGet,
    onSkipTransaction,
    setExpanded,
  }: {
    baseData: AppBaseData;

    upcoming: LegacyDueSection | null;
    shouldShowAccountSpecificColorInTransactions: boolean;
    onPayOrGet: (transaction: Transaction) => void;
    onSkipTransaction: (transaction: Transaction) => void;
    setExpanded: (expanded: boolean) => void;
  },
): void {
  if (upcoming == null) return; // guard

  if (upcoming.trns.length > 0) {
    self.item(
      () => (
        <SectionDivider
          expanded={upcoming.expanded}
          setExpanded={setExpanded}
          title={stringRes(R.string.upcoming)}
          titleColor={Orange}
          baseCurrency={baseData.baseCurrency}
          income={upcoming.stats.income.toDouble()}
          expenses={upcoming.stats.expense.abs().toDouble()}
        />
      ),
      { key: 'upcoming_section' },
    );

    if (upcoming.expanded) {
      trnItems(self, {
        baseData: baseData,

        transactions: upcoming.trns,
        shouldShowAccountSpecificColorInTransactions: shouldShowAccountSpecificColorInTransactions,
        onPayOrGet: onPayOrGet,
        onSkipTransaction: onSkipTransaction,
      });
    }
  }
}

function overdueSection(
  self: LazyListScope,
  {
    baseData,

    overdue,
    shouldShowAccountSpecificColorInTransactions,
    onPayOrGet,
    onSkipTransaction,
    onSkipAllTransactions,
    setExpanded,
  }: {
    baseData: AppBaseData;

    overdue: LegacyDueSection | null;
    shouldShowAccountSpecificColorInTransactions: boolean;
    onPayOrGet: (transaction: Transaction) => void;
    onSkipTransaction: (transaction: Transaction) => void;
    onSkipAllTransactions: (transactions: readonly Transaction[]) => void;
    setExpanded: (expanded: boolean) => void;
  },
): void {
  if (overdue == null) return;

  if (overdue.trns.length > 0) {
    self.item(
      () => (
        <SectionDivider
          expanded={overdue.expanded}
          setExpanded={setExpanded}
          title={stringRes(R.string.overdue)}
          titleColor={Red}
          baseCurrency={baseData.baseCurrency}
          income={overdue.stats.income.toDouble()}
          expenses={overdue.stats.expense.abs().toDouble()}
        />
      ),
      { key: 'overdue_section' },
    );

    if (overdue.expanded) {
      self.item(() => {
        const isLightTheme = UI.colors.pure.equals(White);
        return (
          <IvyButton
            modifier={Modifier.padding({ horizontal: 24 })}
            text={stringRes(R.string.skip_all)}
            wrapContentMode={false}
            backgroundGradient={
              isLightTheme
                ? Gradient({ startColor: White, endColor: White })
                : Gradient({
                    startColor: Black,
                    endColor: Black,
                  })
            }
            textStyle={UI.typo.b2.style({
              color: isLightTheme ? Black : White,
              fontWeight: FontWeight.Bold,
            })}
            onClick={() => {
              onSkipAllTransactions(overdue.trns);
            }}
          />
        );
      });

      trnItems(self, {
        baseData: baseData,

        transactions: overdue.trns,
        shouldShowAccountSpecificColorInTransactions: shouldShowAccountSpecificColorInTransactions,
        onPayOrGet: onPayOrGet,
        onSkipTransaction: onSkipTransaction,
      });
    }
  }
}

function trnItems(
  self: LazyListScope,
  {
    baseData,

    transactions,
    shouldShowAccountSpecificColorInTransactions,
    onPayOrGet,
    onSkipTransaction,
  }: {
    baseData: AppBaseData;

    transactions: readonly Transaction[];
    shouldShowAccountSpecificColorInTransactions: boolean;
    onPayOrGet: (transaction: Transaction) => void;
    onSkipTransaction: (transaction: Transaction) => void;
  },
): void {
  self.items(
    transactions,
    (it) => {
      const nav = navigation();
      return (
        <TransactionCard
          baseData={baseData}
          transaction={it}
          shouldShowAccountSpecificColorInTransactions={shouldShowAccountSpecificColorInTransactions}
          onPayOrGet={onPayOrGet}
          onSkipTransaction={onSkipTransaction}
          onClick={(trn) => {
            onTransactionClick(nav, trn);
          }}
        />
      );
    },
    { key: (it) => it.id },
  );
}

function historySection(
  self: LazyListScope,
  {
    baseData,

    history,
    shouldShowAccountSpecificColorInTransactions,
    dateDividerMarginTop = null,

    onPayOrGet,
  }: {
    baseData: AppBaseData;

    history: readonly TransactionHistoryItem[];
    shouldShowAccountSpecificColorInTransactions: boolean;
    dateDividerMarginTop?: Dp | null;

    onPayOrGet: (transaction: Transaction) => void;
  },
): void {
  if (history.length > 0) {
    self.items(
      history,
      (it) => {
        if (isTransaction(it)) {
          const nav = navigation();

          return (
            <TransactionCard
              baseData={baseData}
              transaction={it}
              shouldShowAccountSpecificColorInTransactions={shouldShowAccountSpecificColorInTransactions}
              onPayOrGet={onPayOrGet}
              onClick={(trn) => {
                onTransactionClick(nav, trn);
              }}
            />
          );
        } else if (isTransactionHistoryDateDivider(it)) {
          return (
            <HistoryDateDivider
              date={it.date}
              spacerTop={dateDividerMarginTop ?? (kEquals(it, firstOrNull(history)) ? 24 : 32)}
              baseCurrency={baseData.baseCurrency}
              income={it.income}
              expenses={it.expenses}
            />
          );
        }
        return null;
      },
      {
        key: (it) => {
          if (isTransaction(it)) return it.id.toString();
          else if (isTransactionHistoryDateDivider(it)) return it.date.toString();
          else return 'unknown';
        },
      },
    );
  }
}

function onTransactionClick(nav: Navigation, transaction: Transaction): void {
  nav.navigateTo(
    EditTransactionScreen({
      initialTransactionId: transaction.id,
      type: transaction.type,
    }),
  );
}

// NOTE(port): Kotlin receiver `LazyItemScope` dropped.
const NoTransactionsEmptyState = composable(function NoTransactionsEmptyState({
  emptyStateTitle,
  emptyStateText,
}: {
  emptyStateTitle: string;
  emptyStateText: string;
}) {
  return (
    <Column modifier={Modifier.fillMaxWidth()} horizontalAlignment={Alignment.CenterHorizontally}>
      <Spacer modifier={Modifier.height(32)} />

      <IvyIcon icon={R.drawable.ic_notransactions} tint={Gray} />

      <Spacer modifier={Modifier.height(24)} />

      <Text
        text={emptyStateTitle}
        style={UI.typo.b1.style({
          color: Gray,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(8)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={emptyStateText}
        style={UI.typo.b2.style({
          color: Gray,
          fontWeight: FontWeight.Medium,
          textAlign: TextAlign.Center,
        })}
      />

      <Spacer modifier={Modifier.height(96)} />
    </Column>
  );
});

function scrollHackSpacer(
  self: LazyListScope,
  {
    history,
    upcoming,
    overdue,

    lastItemSpacer,
  }: {
    history: readonly TransactionHistoryItem[];
    upcoming: LegacyDueSection | null;
    overdue: LegacyDueSection | null;

    lastItemSpacer: Dp | null;
  },
): void {
  self.item(() => {
    if (lastItemSpacer != null) {
      return <Spacer modifier={Modifier.height(lastItemSpacer)} />;
    } else {
      // last spacer - scroll hack
      const trnCount =
        history.length +
        (upcoming != null && upcoming.expanded ? upcoming.trns.length : 0) +
        (overdue != null && overdue.expanded ? overdue.trns.length : 0);
      if (trnCount <= 5) {
        return <Spacer modifier={Modifier.height(300)} />;
      } else {
        return <Spacer modifier={Modifier.height(150)} />;
      }
    }
  });
}
