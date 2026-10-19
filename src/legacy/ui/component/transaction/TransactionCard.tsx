import { Column, FlowRow, Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyRow } from '@ivy/compose/foundation/lazy';
import { stringResource } from '@ivy/compose/resources';
import { composable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text, TextOverflow } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import { Brush, CircleShape, type Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { LegacyTag } from '@ivy/base/legacy/LegacyTag';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import { LocalTimeConverter, LocalTimeFormatter, LocalTimeProvider } from '@ivy/design/api/IvyUI';
import { BlueLight } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { IvyText } from '@ivy/design/l1_buildingBlocks/IvyText';
import { SpacerHor } from '@ivy/design/l1_buildingBlocks/Spacers';
import type { LocalDateTime } from '@ivy/java/time';
import type { ImmutableList } from '@ivy/kotlin/collections';
import { isBlank, nn } from '@ivy/kotlin/Kotlin';
import type { AppBaseData } from '@ivy/legacy/data/AppBaseData';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { dateNowUTC, timeNowUTC } from '@ivy/legacy/utils/DateExt';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import type { Navigation } from '@ivy/navigation/Navigation';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { TransactionsScreen } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import type { DrawableRes } from '@ivy/R/drawable';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { ItemIconSDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import {
  asHorizontalBrush,
  findContrastTextColor,
  Gradient,
  GradientGreen,
  GradientIvy,
  GradientOrangeRevert,
  GradientRed,
  Gray,
  Green,
  Ivy,
  Orange,
  Red,
  toComposeColor,
  White,
  gradientExpenses,
} from '@ivy/wallet/ui/theme/IvyColors';
import { AmountCurrencyB1 } from '@ivy/wallet/ui/theme/wallet/AmountCurrency';
import { account, category } from './Utils';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const TransactionCard = composable(function TransactionCard({
  baseData,
  transaction,
  shouldShowAccountSpecificColorInTransactions,
  onPayOrGet,
  modifier = Modifier,
  onSkipTransaction = () => {},
  onClick,
}: {
  baseData: AppBaseData;
  transaction: Transaction;
  shouldShowAccountSpecificColorInTransactions: boolean;
  onPayOrGet: (transaction: Transaction) => void;
  modifier?: ModifierImpl;
  onSkipTransaction?: (transaction: Transaction) => void;
  onClick: (transaction: Transaction) => void;
}) {
  // TODO: Optimize this
  const transactionCurrency =
    baseData.accounts.find((it) => it.id === transaction.accountId)?.currency ?? baseData.baseCurrency;

  const toAccountCurrency =
    baseData.accounts.find((it) => it.id === transaction.toAccountId)?.currency ?? baseData.baseCurrency;

  const timeConverter = LocalTimeConverter.current;
  const description = getTransactionDescription(transaction);
  const isExpense = transaction.type === TransactionType.EXPENSE;

  return (
    <Column
      modifier={modifier
        .fillMaxWidth()
        .padding({ horizontal: 16 })
        .padding({ top: 12 })
        .clip(UI.shapes.r4)
        .clickable(() => {
          if (baseData.accounts.find((it) => it.id === transaction.accountId) != null) {
            onClick(transaction);
          }
        })
        .background(UI.colors.medium, UI.shapes.r4)
        .testTag('transaction_card')}
    >
      <Spacer modifier={Modifier.height(20)} />

      <TransactionHeaderRow
        transaction={transaction}
        categories={baseData.categories}
        accounts={baseData.accounts}
        shouldShowAccountSpecificColorInTransactions={shouldShowAccountSpecificColorInTransactions}
      />

      {transaction.dueDate != null ? (
        <>
          <Spacer modifier={Modifier.height(12)} />
          <Text
            modifier={Modifier.padding({ horizontal: 24 })}
            text={stringResource(
              R.string.due_on,
              LocalTimeFormatter.current.formatLocal(
                nn(transaction.dueDate),
                TimeFormatter.Style.DateOnly({
                  includeWeekDay: true,
                }),
              ),
            ).toUpperCase()}
            style={UI.typo.nC.style({
              color: nn(transaction.dueDate).isAfter(LocalTimeProvider.current.utcNow()) ? Orange : UI.colors.gray,
              fontWeight: FontWeight.Bold,
            })}
          />
        </>
      ) : null}

      {isNotNullOrBlank(transaction.title) ? (
        <>
          <Spacer modifier={Modifier.height(transaction.dueDate != null ? 8 : 12)} />
          <Text
            modifier={Modifier.padding({ horizontal: 24 })}
            text={nn(transaction.title)}
            style={UI.typo.b1.style({
              fontWeight: FontWeight.ExtraBold,
              color: UI.colors.pureInverse,
            })}
          />
        </>
      ) : null}

      {!isBlank(description) ? (
        <>
          <Spacer modifier={Modifier.height(isNotNullOrBlank(transaction.title) ? 4 : 8)} />
          <Text
            text={nn(description)}
            modifier={Modifier.padding({ horizontal: 24 })}
            style={UI.typo.nC.style({
              color: UI.colors.gray,
              fontWeight: FontWeight.Bold,
            })}
            maxLines={3}
            overflow={TextOverflow.Ellipsis}
          />
        </>
      ) : null}

      {transaction.dueDate != null ? (
        <Spacer modifier={Modifier.height(12)} />
      ) : (
        <Spacer modifier={Modifier.height(16)} />
      )}

      <TypeAmountCurrency
        transactionType={transaction.type}
        dueDate={transaction.dueDate != null ? timeConverter.toLocalDateTime(transaction.dueDate) : null}
        currency={transactionCurrency}
        amount={transaction.amount.toDouble()}
      />

      {transaction.type === TransactionType.TRANSFER && toAccountCurrency !== transactionCurrency ? (
        <Text
          modifier={Modifier.padding({ start: 68 })}
          text={`${format(transaction.toAmount.toDouble(), IvyCurrency.getDecimalPlaces(toAccountCurrency))} ${toAccountCurrency}`}
          style={UI.typo.nB2.style({
            color: Gray,
            fontWeight: FontWeight.Normal,
          })}
        />
      ) : null}

      {transaction.dueDate != null && transaction.dateTime == null ? (
        <>
          {/* Pay/Get button */}
          <Spacer modifier={Modifier.height(16)} />
          <Row>
            <IvyButton
              modifier={Modifier.weight(1).padding({ start: 24 })}
              text={stringResource(R.string.skip)}
              wrapContentMode={false}
              backgroundGradient={Gradient.solid(UI.colors.pure)}
              textStyle={UI.typo.b2.style({
                color: UI.colors.pureInverse,
                fontWeight: FontWeight.Bold,
              })}
              onClick={() => {
                onSkipTransaction(transaction);
              }}
            />

            <Spacer modifier={Modifier.width(8)} />

            <IvyButton
              modifier={Modifier.weight(1).padding({ end: 24 })}
              text={isExpense ? stringResource(R.string.pay) : stringResource(R.string.get)}
              wrapContentMode={false}
              backgroundGradient={isExpense ? gradientExpenses() : GradientGreen}
              textStyle={UI.typo.b2.style({
                color: isExpense ? UI.colors.pure : White,
                fontWeight: FontWeight.Bold,
              })}
              onClick={() => {
                onPayOrGet(transaction);
              }}
            />
          </Row>
        </>
      ) : null}

      {transaction.tags.length > 0 ? <TransactionTags tags={transaction.tags} /> : null}

      <Spacer modifier={Modifier.height(20)} />
    </Column>
  );
});

// NOTE(port): Kotlin receiver `ColumnScope` dropped.
const TransactionTags = composable(function TransactionTags({ tags }: { tags: ImmutableList<LegacyTag> }) {
  // NOTE(port): a LazyRow item lays out its emitted children horizontally in Compose; the runtime's item
  // wrapper is a vertical View, so each item's children are wrapped in a Row.
  return (
    <>
      <Spacer modifier={Modifier.height(12)} />

      <LazyRow modifier={Modifier.padding({ horizontal: 24 })}>
        {(scope) => {
          scope.item(() => (
            <Row>
              {/* Tag Text */}
              <Text
                text="Tags:"
                style={UI.typo.nC.style({
                  color: UI.colors.gray,
                  fontWeight: FontWeight.Normal,
                })}
              />

              <Spacer modifier={Modifier.width(8)} />
            </Row>
          ));

          scope.items(
            tags,
            (tag) => (
              <Row>
                <Text
                  text={`#${tag.name}`}
                  style={UI.typo.nC.style({
                    color: BlueLight,
                    fontWeight: FontWeight.Normal,
                  })}
                />
                <Spacer modifier={Modifier.width(6)} />
              </Row>
            ),
            { key: (it) => it.id },
          );
        }}
      </LazyRow>
    </>
  );
});

const TransactionHeaderRow = composable(function TransactionHeaderRow({
  transaction,
  categories,
  accounts,
  shouldShowAccountSpecificColorInTransactions,
}: {
  transaction: Transaction;
  categories: readonly Category[];
  accounts: readonly Account[];
  shouldShowAccountSpecificColorInTransactions: boolean;
}) {
  const nav = navigation();

  const category_ = category(transaction.categoryId, categories);

  if (transaction.type === TransactionType.TRANSFER) {
    return (
      <Column modifier={Modifier.padding({ horizontal: 20 })}>
        {category_ != null ? (
          <>
            <CategoryBadgeDisplay category={category_} nav={nav} />
            <Spacer modifier={Modifier.height(8)} />
          </>
        ) : null}
        <TransferHeader
          accounts={accounts}
          transaction={transaction}
          shouldShowAccountSpecificColorInTransactions={shouldShowAccountSpecificColorInTransactions}
        />
      </Column>
    );
  } else {
    const account_ = account(transaction.accountId, accounts);

    const accountBackgroundColor = shouldShowAccountSpecificColorInTransactions
      ? ((account_ != null ? toComposeColor(account_.color) : null) ?? UI.colors.pure)
      : UI.colors.pure;

    return (
      <FlowRow
        horizontalArrangement={Arrangement.spacedBy(12)}
        modifier={Modifier.padding({ horizontal: 20 })}
        verticalArrangement={Arrangement.spacedBy(8)}
      >
        {category_ != null ? <CategoryBadgeDisplay category={category_} nav={nav} /> : null}

        <TransactionBadge
          text={account_?.name ?? stringResource(R.string.deleted)}
          backgroundColor={accountBackgroundColor}
          icon={account_?.icon ?? null}
          defaultIcon={R.drawable.ic_custom_account_s}
          onClick={() => {
            if (account_ != null) {
              nav.navigateTo(
                TransactionsScreen({
                  accountId: account_.id,
                  categoryId: null,
                }),
              );
            }
          }}
        />
      </FlowRow>
    );
  }
});

export const CategoryBadgeDisplay = composable(function CategoryBadgeDisplay({
  category,
  nav,
}: {
  category: Category;
  nav: Navigation;
}) {
  return (
    <TransactionBadge
      text={category.name.value}
      backgroundColor={toComposeColor(category.color.value)}
      icon={category.icon?.id ?? null}
      defaultIcon={R.drawable.ic_custom_category_s}
      onClick={() => {
        // Navigation logic
        nav.navigateTo(
          TransactionsScreen({
            accountId: null,
            categoryId: category.id.value,
          }),
        );
      }}
    />
  );
});

// NOTE(port): `@Composable` returning a value -> plain function called during render.
function getTransactionDescription(transaction: Transaction): string | null {
  const timeConverter = LocalTimeConverter.current;
  const paidFor = transaction.paidFor != null ? timeConverter.toLocalDateTime(transaction.paidFor) : null;
  if (isNotNullOrBlank(transaction.description)) {
    return nn(transaction.description);
  } else if (transaction.recurringRuleId != null && transaction.dueDate == null && paidFor != null) {
    return stringResource(
      R.string.bill_paid,
      capitalizeLocal(paidFor.month().name().toLowerCase()),
      paidFor.year().toString(),
    );
  } else {
    return null;
  }
}

const TransactionBadge = composable(function TransactionBadge({
  text,
  backgroundColor,
  icon,
  defaultIcon,

  onClick,
}: {
  text: string;
  backgroundColor: Color;
  icon: string | null;
  defaultIcon: DrawableRes;

  onClick: () => void;
}) {
  const contrastColor = findContrastTextColor(backgroundColor);

  return (
    <Row
      modifier={Modifier.clip(UI.shapes.rFull)
        .background(backgroundColor, UI.shapes.rFull)
        .clickable(() => {
          onClick();
        })
        .padding({ end: 10 })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <SpacerHor width={8} />

      <ItemIconSDefaultIcon iconName={icon} defaultIcon={defaultIcon} tint={contrastColor} />

      <SpacerHor width={4} />

      <IvyText
        text={text}
        typo={UI.typo.c.style({
          color: contrastColor,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <SpacerHor width={20} />
    </Row>
  );
});

const TransferHeaderGradientThreshold = 0.35;

const TransferHeader = composable(function TransferHeader({
  accounts,
  transaction,
  shouldShowAccountSpecificColorInTransactions,
}: {
  accounts: readonly Account[];
  transaction: Transaction;
  shouldShowAccountSpecificColorInTransactions: boolean;
}) {
  const account_ = remember(
    () => accounts.find((it) => transaction.accountId === it.id) ?? null,
    [accounts, transaction],
  );
  const toAccount = remember(
    () => accounts.find((it) => transaction.toAccountId === it.id) ?? null,
    [accounts, transaction],
  );

  const accountContrastColor =
    shouldShowAccountSpecificColorInTransactions && account_ != null
      ? findContrastTextColor(toComposeColor(account_.color))
      : UI.colors.pureInverse;

  const toAccountContrastColor =
    shouldShowAccountSpecificColorInTransactions && toAccount != null
      ? findContrastTextColor(toComposeColor(toAccount.color))
      : UI.colors.pureInverse;

  return (
    <Row
      modifier={Modifier.then(
        shouldShowAccountSpecificColorInTransactions && account_ != null && toAccount != null
          ? Modifier.background(
              Brush.horizontalGradient([
                [0, toComposeColor(account_.color)],
                [TransferHeaderGradientThreshold, toComposeColor(account_.color)],
                [1 - TransferHeaderGradientThreshold, toComposeColor(toAccount.color)],
                [1, toComposeColor(toAccount.color)],
              ]),
              UI.shapes.rFull,
            )
          : Modifier.background(UI.colors.pure, UI.shapes.rFull),
      )}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(8)} />

      <ItemIconSDefaultIcon
        iconName={account_?.icon ?? null}
        defaultIcon={R.drawable.ic_custom_account_s}
        tint={accountContrastColor}
      />

      <Spacer modifier={Modifier.width(4)} />

      <Text
        modifier={Modifier.padding({ vertical: 8 })}
        // used toString() in case of null
        text={String(account_?.name ?? null)}
        style={UI.typo.c.style({
          fontWeight: FontWeight.ExtraBold,
          color: accountContrastColor,
        })}
      />

      <Spacer modifier={Modifier.width(12)} />

      <IvyIcon icon={R.drawable.ic_arrow_right} tint={accountContrastColor} />

      <Spacer modifier={Modifier.width(12)} />

      <ItemIconSDefaultIcon
        iconName={toAccount?.icon ?? null}
        defaultIcon={R.drawable.ic_custom_account_s}
        tint={toAccountContrastColor}
      />

      <Spacer modifier={Modifier.width(4)} />

      <Text
        modifier={Modifier.padding({ vertical: 8 })}
        // used toString() in case of null
        text={String(toAccount?.name ?? null)}
        style={UI.typo.c.style({
          fontWeight: FontWeight.ExtraBold,
          color: toAccountContrastColor,
        })}
      />

      <Spacer modifier={Modifier.width(20)} />
    </Row>
  );
});

export const TypeAmountCurrency = composable(function TypeAmountCurrency({
  transactionType,
  dueDate,
  currency,
  amount,
  modifier = Modifier,
}: {
  transactionType: TransactionType;
  dueDate: LocalDateTime | null;
  currency: string;
  amount: number;
  modifier?: ModifierImpl;
}) {
  const style = (() => {
    switch (transactionType) {
      case TransactionType.INCOME: {
        return AmountTypeStyle({
          icon: R.drawable.ic_income,
          gradient: GradientGreen,
          iconTint: White,
          textColor: Green,
        });
      }

      case TransactionType.EXPENSE: {
        if (dueDate != null && dueDate.isAfter(timeNowUTC())) {
          // Upcoming Expense
          return AmountTypeStyle({
            icon: R.drawable.ic_expense,
            gradient: GradientOrangeRevert,
            iconTint: White,
            textColor: Orange,
          });
        } else if (dueDate != null && dueDate.isBefore(dateNowUTC().atStartOfDay())) {
          // Overdue Expense
          return AmountTypeStyle({
            icon: R.drawable.ic_overdue,
            gradient: GradientRed,
            iconTint: White,
            textColor: Red,
          });
        } else {
          // Normal Expense
          return AmountTypeStyle({
            icon: R.drawable.ic_expense,
            gradient: Gradient.black(),
            iconTint: White,
            textColor: UI.colors.pureInverse,
          });
        }
      }

      case TransactionType.TRANSFER: {
        // Transfer
        return AmountTypeStyle({
          icon: R.drawable.ic_transfer,
          gradient: GradientIvy,
          iconTint: White,
          textColor: Ivy,
        });
      }
    }
  })();

  return (
    <Row modifier={modifier.testTag('type_amount_currency')} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      <IvyIcon
        modifier={Modifier.background(asHorizontalBrush(style.gradient), CircleShape)}
        icon={style.icon}
        tint={style.iconTint}
      />

      <Spacer modifier={Modifier.width(12)} />

      <AmountCurrencyB1 amount={amount} currency={currency} textColor={style.textColor} />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

interface AmountTypeStyle {
  readonly icon: DrawableRes;
  readonly gradient: Gradient;
  readonly iconTint: Color;
  readonly textColor: Color;
}

function AmountTypeStyle(p: AmountTypeStyle): AmountTypeStyle {
  return p;
}

// @Preview PreviewUpcomingExpense omitted

// @Preview PreviewUpcomingExpenseBadgeSecondRow omitted

// @Preview PreviewOverdueExpense omitted

// @Preview PreviewNormalExpense omitted

// @Preview PreviewIncome omitted

// @Preview PreviewTransfer omitted

// @Preview PreviewTransfer_differentCurrency omitted
