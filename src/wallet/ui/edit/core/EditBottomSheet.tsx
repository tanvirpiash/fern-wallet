import * as Effect from 'effect/Effect';
import type { ReactNode } from 'react';
import { animateDpAsState, animateFloatAsState, tween } from '@ivy/compose/animation';
import { Box, Column, Row, Spacer, useBoxWithConstraintsScope } from '@ivy/compose/foundation/layout';
import { LazyRow, rememberLazyListState } from '@ivy/compose/foundation/lazy';
import { LocalDensity, LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import {
  LaunchedEffect,
  composable,
  mutableIntStateOf,
  mutableStateOf,
  remember,
  overlayComposable,
} from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp, IntSize } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { TestingContext } from '@ivy/frp/test/TestingContext';
import { kEquals, kIndexOf } from '@ivy/kotlin/equals';
import { coerceAtLeast } from '@ivy/kotlin/Kotlin';
import { roundToInt } from '@ivy/kotlin/math';
import { UUID } from '@ivy/kotlin/UUID';
import type { Account as AccountModel } from '@ivy/legacy/datamodel/Account';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import {
  densityScope,
  keyboardOnlyWindowInsets,
  navigationBarInsets,
  onScreenStart,
  rememberInteractionSource,
} from '@ivy/legacy/utils/ComposeExt';
import { rememberSwipeListenerState } from '@ivy/legacy/utils/GesturesExt';
import { springBounce } from '@ivy/legacy/utils/IvyAnimation';
import { addKeyboardListener, hideKeyboard, lerp, lerpInt } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { Gradient, Ivy, findContrastTextColor, toComposeColor } from '@ivy/wallet/ui/theme/IvyColors';
import { BalanceRow } from '@ivy/wallet/ui/theme/components/BalanceRow';
import { CircleButton } from '@ivy/wallet/ui/theme/components/CircleButtons';
import { ItemIconSDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import { ActionsRow } from '@ivy/wallet/ui/theme/components/IvyComponents';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import { DURATION_MODAL_ANIM } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { AmountModal } from '@ivy/wallet/ui/theme/modal/edit/AmountModal';

// NOTE(port): the legacy `Account` model is imported as `AccountModel` because this file declares an
// `Account` composable.
// NOTE(port): this composable emits several roots into the caller's `BoxWithConstraints`. The runtime Box only
// aligns its direct children, so the sheet `Column` and the `BottomBar` position themselves at the bottom with
// a measured `offset` (no full-size wrapper, which would block touches on the screen content below).

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const SWIPE_UP_EXPANDED_THRESHOLD = 200;

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const EditBottomSheet = overlayComposable(function EditBottomSheet({
  initialTransactionId,
  type,
  accounts,
  selectedAccount,
  toAccount,
  amount,
  currency,
  amountModalShown,
  setAmountModalShown,
  ActionButton,
  onAmountChanged,
  onSelectedAccountChanged,
  onToAccountChanged,
  onAddNewAccount,
  modifier: _modifier = Modifier, // Modifier comes after other parameters
  convertedAmount = null,
  convertedAmountCurrencyCode = null,
}: {
  initialTransactionId: UUID | null;
  type: TransactionType;
  accounts: readonly AccountModel[];
  selectedAccount: AccountModel | null;
  toAccount: AccountModel | null;
  amount: number;
  currency: string;
  amountModalShown: boolean;
  setAmountModalShown: (shown: boolean) => void;
  ActionButton: () => ReactNode;
  onAmountChanged: (amount: number) => void;
  onSelectedAccountChanged: (account: AccountModel) => void;
  onToAccountChanged: (account: AccountModel) => void;
  onAddNewAccount: () => void;
  modifier?: ModifierImpl;
  convertedAmount?: number | null;
  convertedAmountCurrencyCode?: string | null;
}) {
  const rootView = LocalView.current;
  const keyboardShown = remember(() => mutableStateOf(false));

  onScreenStart(() => {
    addKeyboardListener(rootView, (it) => {
      keyboardShown.value = it;
    });
  });

  // NOTE(port): insets hoisted out of the `if` (rules of hooks).
  const keyboardInsets = keyboardOnlyWindowInsets();
  const navigationInsets = navigationBarInsets();
  const keyboardShownInsetDp = animateDpAsState(
    densityScope((density) => (keyboardShown.value ? density.toDp(keyboardInsets.bottom) : 0)),
    { animationSpec: tween(DURATION_MODAL_ANIM) },
  ).value;
  const navBarPadding = animateDpAsState(
    densityScope((density) => (keyboardShown.value ? 0 : density.toDp(navigationInsets.bottom))),
    { animationSpec: tween(DURATION_MODAL_ANIM) },
  ).value;

  const bottomBarHeight = remember(() => mutableIntStateOf(0));

  const internalExpanded = remember(() => mutableStateOf(true));
  const expanded = internalExpanded.value && !keyboardShown.value;

  const percentExpanded = animateFloatAsState(expanded ? 1 : 0, { animationSpec: springBounce() }).value;
  const percentCollapsed = 1 - percentExpanded;

  const showConvertedAmountText = remember(() => {
    if (type === TransactionType.TRANSFER && convertedAmount != null && convertedAmountCurrencyCode != null) {
      return mutableStateOf<string | null>(
        `${format(convertedAmount, IvyCurrency.getDecimalPlaces(convertedAmountCurrencyCode))} ${convertedAmountCurrencyCode}`,
      );
    } else {
      return mutableStateOf<string | null>(null);
    }
  }, [convertedAmount]).value;

  // NOTE(port): `.align(Alignment.BottomCenter)` inside the caller's Box -> measured bottom offset (see header).
  const boxScope = useBoxWithConstraintsScope();
  const density = LocalDensity.current;
  const sheetLayoutBottomPx = remember(() => mutableStateOf(0));
  const sheetOffsetY = boxScope.maxHeight - density.toDp(sheetLayoutBottomPx.value);
  const swipeListenerState = rememberSwipeListenerState();
  const interactionSource = rememberInteractionSource();

  // Accounts label
  const label = (() => {
    switch (type) {
      case TransactionType.INCOME:
        return stringResource(R.string.add_money_to);
      case TransactionType.EXPENSE:
        return stringResource(R.string.pay_with);
      case TransactionType.TRANSFER:
        return stringResource(R.string.from);
    }
  })();

  const spacerAboveAmount = lerpInt(40, 16, percentCollapsed);
  const lastSpacer = lerp(20, 8, percentCollapsed);

  const amountModalId = remember(() => UUID.randomUUID(), [initialTransactionId, amount]);

  return (
    <>
      <Column
        modifier={Modifier.onGloballyPositioned((coords) => {
          sheetLayoutBottomPx.value = coords.positionInParent().y + coords.size.height;
        })
          // NOTE(port): the (top-only) insets/padding moved before `fillMaxWidth()` so they become a margin
          // (outside the view), otherwise that transparent strip would block touches on the screen below.
          .statusBarsPadding()
          .padding({ top: 24 })
          .offset(0, sheetOffsetY)
          .align(Alignment.BottomCenter)
          .fillMaxWidth()
          //            .drawColoredShadow(
          //                color = UI.colors.mediumInverse,
          //                alpha = if (UI.colors.isLight) 0.3f else 0.2f,
          //                borderRadius = 24.dp,
          //                shadowRadius = 24.dp
          //            )
          .border(2, UI.colors.medium, UI.shapes.r2Top)
          .background(UI.colors.pure, UI.shapes.r2Top)
          .verticalSwipeListener(
            SWIPE_UP_EXPANDED_THRESHOLD,
            swipeListenerState,
            () => {
              hideKeyboard(rootView);
              internalExpanded.value = true;
            },
            () => {
              internalExpanded.value = false;
            },
          )
          .consumeClicks(interactionSource)}
      >
        <SheetHeader
          percentExpanded={percentExpanded}
          label={label}
          type={type}
          accounts={accounts}
          selectedAccount={selectedAccount}
          toAccount={toAccount}
          onSelectedAccountChanged={onSelectedAccountChanged}
          onToAccountChanged={onToAccountChanged}
          onAddNewAccount={onAddNewAccount}
        />

        <Spacer modifier={Modifier.height(spacerAboveAmount)} />

        {type === TransactionType.TRANSFER && percentExpanded < 1 ? (
          <TransferRowMini
            percentCollapsed={percentCollapsed}
            fromAccount={selectedAccount}
            toAccount={toAccount}
            onSetExpanded={() => {
              internalExpanded.value = true;
            }}
          />
        ) : null}

        <Amount
          type={type}
          amount={amount}
          currency={currency}
          label={label}
          account={selectedAccount}
          showConvertedAmountText={showConvertedAmountText}
          percentExpanded={percentExpanded}
          onShowAmountModal={() => {
            setAmountModalShown(true);
          }}
          onAccountMiniClick={() => {
            hideKeyboard(rootView);
            internalExpanded.value = true;
          }}
        />

        {lastSpacer > 0 ? <Spacer modifier={Modifier.height(lastSpacer)} /> : null}
        {/* // */}
        {/* system stuff + keyboard padding */}
        <Spacer modifier={Modifier.height(densityScope((d) => d.toDp(bottomBarHeight.value)))} />
        <Spacer modifier={Modifier.height(keyboardShownInsetDp)} />
      </Column>

      <BottomBar
        keyboardShown={keyboardShown.value}
        expanded={expanded}
        internalExpanded={internalExpanded.value}
        setInternalExpanded={(it) => {
          internalExpanded.value = it;
        }}
        setBottomBarHeight={(it) => {
          bottomBarHeight.value = it;
        }}
        keyboardShownInsetDp={keyboardShownInsetDp}
        navBarPadding={navBarPadding}
        ActionButton={ActionButton}
      />

      <AmountModal
        id={amountModalId}
        visible={amountModalShown}
        currency={currency}
        initialAmount={amount > 0 ? amount : null}
        Header={() => (
          <>
            <Spacer modifier={Modifier.height(24)} />

            <Text
              modifier={Modifier.padding({ start: 32 })}
              text={stringResource(R.string.account)}
              style={UI.typo.b1.style({
                color: UI.colors.pureInverse,
                fontWeight: FontWeight.ExtraBold,
              })}
            />

            <Spacer modifier={Modifier.height(16)} />

            <AccountsRow
              accounts={accounts}
              selectedAccount={selectedAccount}
              onSelectedAccountChanged={onSelectedAccountChanged}
              onAddNewAccount={onAddNewAccount}
              childrenTestTag="amount_modal_account"
            />
          </>
        )}
        amountSpacerTop={48}
        dismiss={() => {
          setAmountModalShown(false);
        }}
        onAmountChanged={(it) => {
          onAmountChanged(it);
        }}
      />
    </>
  );
});

const BottomBar = composable(function BottomBar({
  keyboardShown,
  keyboardShownInsetDp,
  setBottomBarHeight,
  expanded,
  internalExpanded,
  setInternalExpanded,
  navBarPadding,
  ActionButton,
}: {
  keyboardShown: boolean;
  keyboardShownInsetDp: Dp;
  setBottomBarHeight: (height: number) => void;
  expanded: boolean;
  internalExpanded: boolean;
  setInternalExpanded: (expanded: boolean) => void;
  navBarPadding: Dp;
  ActionButton: () => ReactNode;
}) {
  const ivyContext = ivyWalletCtx();
  const density = LocalDensity.current;

  // NOTE(port): `Modifier.layout { placeable.place(0, screenHeight - height - keyboardInset) }` -> an `offset`
  // from this row's measured in-flow position. `fillMaxWidth()` is added before the offset so the outer layer
  // spans the width like the Compose constraints do.
  const layoutTopPx = remember(() => mutableStateOf(0));
  const heightPx = remember(() => mutableStateOf(0));
  const systemOffsetBottom = density.toPx(keyboardShownInsetDp);
  const visibleHeight = heightPx.value * 1;
  const y = ivyContext.screenHeight - visibleHeight - systemOffsetBottom;

  const expandRotation = animateFloatAsState(expanded ? 0 : -180, { animationSpec: springBounce() }).value;

  const rootView = LocalView.current;

  return (
    <ActionsRow
      modifier={Modifier.onSizeChanged((it) => {
        heightPx.value = it.height;
        setBottomBarHeight(it.height);
      })
        .onGloballyPositioned((coords) => {
          layoutTopPx.value = coords.positionInParent().y;
        })
        .fillMaxWidth()
        .offset(0, density.toDp(roundToInt(y) - layoutTopPx.value))
        //            .gradientCutBackground()
        .padding({ bottom: 12 })
        .padding({ bottom: navBarPadding })}
      lineColor={UI.colors.medium}
    >
      <Spacer modifier={Modifier.width(24)} />

      <CircleButton
        modifier={Modifier.rotate(expandRotation)}
        icon={R.drawable.ic_expand_more}
        onClick={() => {
          setInternalExpanded(!internalExpanded || keyboardShown);
          hideKeyboard(rootView);
        }}
      />

      <Spacer modifier={Modifier.weight(1)} />

      {ActionButton()}

      <Spacer modifier={Modifier.width(24)} />
    </ActionsRow>
  );
});

const TransferRowMini = composable(function TransferRowMini({
  percentCollapsed,
  fromAccount,
  toAccount,
  onSetExpanded,
}: {
  percentCollapsed: number;
  fromAccount: AccountModel | null;
  toAccount: AccountModel | null;
  onSetExpanded: () => void;
}) {
  const density = LocalDensity.current;
  const interactionSource = rememberInteractionSource();
  // NOTE(port): `Modifier.layout { layout(width, height * percentCollapsed) { placeRelative(0, 0) } }` -> an outer
  // Box sized to the fraction of the row's measured height (content overflows unclipped, like Compose).
  const measured = remember(() => mutableStateOf<IntSize | null>(null));
  const layoutModifier =
    measured.value != null
      ? Modifier.height(density.toDp(roundToInt(measured.value.height * percentCollapsed)))
      : Modifier;

  const fromColor = fromAccount?.color != null ? toComposeColor(fromAccount.color) : Ivy;
  const fromContrastColor = findContrastTextColor(fromColor);
  const toColor = toAccount?.color != null ? toComposeColor(toAccount.color) : Ivy;
  const toContrastColor = findContrastTextColor(toColor);

  const transferMiniBottomSpacer = 20 * percentCollapsed;

  return (
    <>
      <Box modifier={layoutModifier}>
        <Row
          modifier={Modifier.onSizeChanged((it) => {
            measured.value = it;
          })
            .alpha(percentCollapsed)
            .clickableNoIndication(interactionSource, () => {
              onSetExpanded();
            })}
          verticalAlignment={Alignment.CenterVertically}
        >
          <Spacer modifier={Modifier.width(24)} />

          <IvyButton
            text={fromAccount?.name ?? 'Null'}
            iconStart={R.drawable.ic_accounts}
            backgroundGradient={Gradient.solid(fromColor)}
            iconTint={fromContrastColor}
            textStyle={UI.typo.b2.style({
              color: fromContrastColor,
              fontWeight: FontWeight.ExtraBold,
            })}
            padding={10}
            onClick={() => {
              onSetExpanded();
            }}
          />

          <IvyIcon icon={R.drawable.ic_arrow_right} tint={UI.colors.pureInverse} />

          <IvyButton
            text={toAccount?.name ?? 'Null'}
            iconStart={R.drawable.ic_accounts}
            backgroundGradient={Gradient.solid(toColor)}
            iconTint={toContrastColor}
            textStyle={UI.typo.b2.style({
              color: toContrastColor,
              fontWeight: FontWeight.ExtraBold,
            })}
            padding={10}
            onClick={() => {
              onSetExpanded();
            }}
          />
        </Row>
      </Box>

      {transferMiniBottomSpacer > 0 ? <Spacer modifier={Modifier.height(transferMiniBottomSpacer)} /> : null}
    </>
  );
});

const SheetHeader = composable(function SheetHeader({
  percentExpanded,
  label,
  type,
  accounts,
  selectedAccount,
  toAccount,
  onSelectedAccountChanged,
  onToAccountChanged,
  onAddNewAccount,
}: {
  percentExpanded: number;
  label: string;
  type: TransactionType;
  accounts: readonly AccountModel[];
  selectedAccount: AccountModel | null;
  toAccount: AccountModel | null;
  onSelectedAccountChanged: (account: AccountModel) => void;
  onToAccountChanged: (account: AccountModel) => void;
  onAddNewAccount: () => void;
}) {
  const density = LocalDensity.current;
  // NOTE(port): `Modifier.layout { layout(width, height * percentExpanded) { placeRelative(0, -(height * (1 - percentExpanded))) } }`
  // -> an outer Box sized to the fraction of the column's measured height + an `offset` of the column.
  const measured = remember(() => mutableStateOf<IntSize | null>(null));

  if (percentExpanded > 0.01) {
    //                    val x = lerp(0, ivyContext.screenWidth, (1f - percentExpanded))
    const height = measured.value != null ? measured.value.height * percentExpanded : null;
    const layoutModifier = height != null ? Modifier.height(density.toDp(roundToInt(height))) : Modifier;
    const offsetY = height != null ? density.toDp(-roundToInt(height * (1 - percentExpanded))) : 0;

    return (
      <Box modifier={layoutModifier.alpha(percentExpanded)}>
        <Column
          modifier={Modifier.onSizeChanged((it) => {
            measured.value = it;
          }).offset(0, offsetY)}
        >
          <Spacer modifier={Modifier.height(32)} />

          <Text
            modifier={Modifier.padding({ start: 32 })}
            text={label}
            style={UI.typo.b1.style({
              color: UI.colors.pureInverse,
              fontWeight: FontWeight.ExtraBold,
            })}
          />

          <Spacer modifier={Modifier.height(type === TransactionType.TRANSFER ? 8 : 16)} />

          <AccountsRow
            accounts={accounts}
            selectedAccount={selectedAccount}
            onSelectedAccountChanged={onSelectedAccountChanged}
            onAddNewAccount={onAddNewAccount}
            childrenTestTag="from_account"
          />

          {type === TransactionType.TRANSFER ? (
            <>
              <Spacer modifier={Modifier.height(24)} />

              <Text
                modifier={Modifier.padding({ start: 32 })}
                text={stringResource(R.string.to)}
                style={UI.typo.b1.style({
                  color: UI.colors.pureInverse,
                  fontWeight: FontWeight.ExtraBold,
                })}
              />

              <Spacer modifier={Modifier.height(8)} />

              <AccountsRow
                accounts={accounts}
                selectedAccount={toAccount}
                onSelectedAccountChanged={onToAccountChanged}
                onAddNewAccount={onAddNewAccount}
                childrenTestTag="to_account"
              />
            </>
          ) : null}
        </Column>
      </Box>
    );
  }
  return null;
});

const AccountsRow = composable(function AccountsRow({
  accounts,
  selectedAccount,
  onSelectedAccountChanged,
  modifier = Modifier,
  childrenTestTag = null,
  onAddNewAccount,
}: {
  accounts: readonly AccountModel[];
  selectedAccount: AccountModel | null;
  onSelectedAccountChanged: (account: AccountModel) => void;
  modifier?: ModifierImpl;
  childrenTestTag?: string | null;
  onAddNewAccount: () => void;
}) {
  const lazyState = rememberLazyListState();

  LaunchedEffect([accounts, selectedAccount], () =>
    Effect.gen(function* () {
      if (selectedAccount != null) {
        const selectedIndex = kIndexOf(accounts, selectedAccount);
        if (selectedIndex !== -1) {
          // launch {
          if (TestingContext.inTest) return; // breaks UI tests

          yield* lazyState.scrollToItem(
            selectedIndex, // +1 because Spacer width 24.dp
          );
          // }
        }
      }
    }),
  );

  return (
    <LazyRow modifier={modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically} state={lazyState}>
      {(scope) => {
        scope.item(() => <Spacer modifier={Modifier.width(24)} />);

        scope.itemsIndexed(accounts, (_, account) => (
          // NOTE(port): a lazy item with several roots stacks them along the main axis (Compose
          // `LazyListMeasuredItem`), hence the Row.
          <Row verticalAlignment={Alignment.CenterVertically}>
            <Account
              account={account}
              selected={kEquals(selectedAccount, account)}
              testTag={childrenTestTag ?? 'account'}
              onClick={() => {
                onSelectedAccountChanged(account);
              }}
            />
            <Spacer modifier={Modifier.width(8)} />
          </Row>
        ));

        scope.item(() => (
          <AddAccount
            onClick={() => {
              onAddNewAccount();
            }}
          />
        ));

        scope.item(() => <Spacer modifier={Modifier.width(24)} />);
      }}
    </LazyRow>
  );
});

const Account = composable(function Account({
  account,
  selected,
  testTag,
  onClick,
}: {
  account: AccountModel;
  selected: boolean;
  testTag: string;
  onClick: () => void;
}) {
  const accountColor = toComposeColor(account.color);
  const textColor = selected ? findContrastTextColor(accountColor) : UI.colors.pureInverse;

  const medium = UI.colors.medium;
  const rFull = UI.shapes.rFull;

  return (
    <Row
      modifier={Modifier.clip(UI.shapes.rFull)
        .thenIf(!selected, (m: ModifierImpl) => m.border(2, medium, rFull))
        .thenIf(selected, (m: ModifierImpl) => m.background(accountColor, rFull))
        .clickable({ onClick: onClick })
        .testTag(testTag)
        .padding(8)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(12)} />

      <ItemIconSDefaultIcon iconName={account.icon} defaultIcon={R.drawable.ic_custom_account_s} tint={textColor} />

      <Spacer modifier={Modifier.width(4)} />

      <Text
        modifier={Modifier.padding({ vertical: 10 })}
        text={account.name}
        style={UI.typo.b2.style({
          color: textColor,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

const AddAccount = composable(function AddAccount({ onClick }: { onClick: () => void }) {
  return (
    <Row
      modifier={Modifier.clip(UI.shapes.rFull)
        .border(2, UI.colors.medium, UI.shapes.rFull)
        .clickable({ onClick: onClick })
        .padding(8)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(12)} />

      <IvyIcon icon={R.drawable.ic_plus} tint={UI.colors.pureInverse} />

      <Spacer modifier={Modifier.width(4)} />

      <Text
        modifier={Modifier.padding({ vertical: 10 })}
        text={stringResource(R.string.add_account)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

const Amount = composable(function Amount({
  type,
  amount,
  currency,
  percentExpanded,
  label,
  account,
  onShowAmountModal,
  showConvertedAmountText = null,
  onAccountMiniClick,
}: {
  type: TransactionType;
  amount: number;
  currency: string;
  percentExpanded: number;
  label: string;
  account: AccountModel | null;
  onShowAmountModal: () => void;
  showConvertedAmountText?: string | null;
  onAccountMiniClick: () => void;
}) {
  const percentCollapsed = 1 - percentExpanded;
  const balanceFontSize = lerpInt(40, 30, percentCollapsed);
  const currencyFontSize = lerpInt(30, 18, percentCollapsed);
  const interactionSource = rememberInteractionSource();

  return (
    <Row modifier={Modifier} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(32)} />

      {percentExpanded > 0.01 ? <Spacer modifier={Modifier.weight(coerceAtLeast(1 * percentExpanded, 0.01))} /> : null}

      <Column>
        <BalanceRow
          modifier={Modifier.clickableNoIndication(interactionSource, () => {
            onShowAmountModal();
          }).testTag('edit_amount_balance_row')}
          currency={currency}
          balance={amount}
          spacerCurrency={8}
          balanceFontSize={balanceFontSize}
          currencyFontSize={currencyFontSize}
          currencyUpfront={false}
        />
        {showConvertedAmountText != null ? (
          <Text
            text={showConvertedAmountText}
            style={UI.typo.nB2.style({
              color: UI.colors.pureInverse,
              fontWeight: FontWeight.SemiBold,
            })}
          />
        ) : null}
      </Column>

      <Spacer modifier={Modifier.weight(1)} />

      {percentExpanded < 1 && type !== TransactionType.TRANSFER ? (
        <LabelAccountMini
          percentExpanded={percentExpanded}
          label={label}
          account={account}
          onClick={onAccountMiniClick}
        />
      ) : null}

      <Spacer modifier={Modifier.width(32)} />
    </Row>
  );
});

const LabelAccountMini = composable(function LabelAccountMini({
  percentExpanded,
  label,
  account,
  onClick,
}: {
  percentExpanded: number;
  label: string;
  account: AccountModel | null;
  onClick: () => void;
}) {
  const density = LocalDensity.current;
  const interactionSource = rememberInteractionSource();
  // NOTE(port): `Modifier.layout { layout(width * (1 - percentExpanded), height) { placeRelative(0, 0) } }` -> an
  // outer Box sized to the fraction of the column's measured width (content overflows unclipped, like Compose).
  const measured = remember(() => mutableStateOf<IntSize | null>(null));
  const layoutModifier =
    measured.value != null
      ? Modifier.width(density.toDp(roundToInt(measured.value.width * (1 - percentExpanded))))
      : Modifier;

  return (
    <Box modifier={layoutModifier}>
      <Column
        modifier={Modifier.onSizeChanged((it) => {
          measured.value = it;
        })
          .alpha(1 - percentExpanded)
          .clickableNoIndication(interactionSource, onClick)}
        horizontalAlignment={Alignment.CenterHorizontally}
      >
        <Text
          text={label}
          style={UI.typo.nC.style({
            color: UI.colors.mediumInverse,
            fontWeight: FontWeight.Medium,
          })}
        />

        <Spacer modifier={Modifier.height(2)} />

        <Text
          text={account?.name?.toUpperCase() ?? ''}
          style={UI.typo.nB2.style({
            color: UI.colors.pureInverse,
            fontWeight: FontWeight.ExtraBold,
          })}
        />
      </Column>
    </Box>
  );
});

// @Preview Preview omitted
// @Preview Preview_Transfer omitted
