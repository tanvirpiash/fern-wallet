/**
 * NOTE(port): How `BoxScope.IvyModal` is realized on React Native.
 *
 * Kotlin emits three sibling nodes (blur backdrop, the modal `Column`, `ModalActionsRow`) straight into the
 * caller's `Box` and positions them with `Modifier.layout {}` + `zIndex`. In the compat layer the parent
 * `Box` only sees the `<IvyModal>`/`<XxxModal>` element (wrapped in an absolutely-positioned, full-size,
 * `pointerEvents="box-none"` view when it is not the Box's first child), so `IvyModal` renders a single
 * holder `Box(Modifier.matchParentSize(), contentAlignment = BottomCenter)` and puts the three nodes inside it:
 *   - the backdrop uses `matchParentSize()` (instead of `fillMaxSize()`) so it is overlaid and does not
 *     take the in-flow slot;
 *   - the modal `Column` is the in-flow child, bottom aligned; the slide animation of `Modifier.layout {}`
 *     (`placeRelative(0, height * (1 - modalPercentVisible))`) becomes `Modifier.offset(0, …)` using the
 *     height reported by `onSizeChanged`;
 *   - `ModalActionsRow` is overlaid at the bottom; its `layout {}` placement at
 *     `screenHeight - visibleHeight - keyboardInset` becomes an `offset` from the bottom edge.
 * Compose bounds the modal by the parent constraints; RN views do not shrink by default, so the holder's
 * measured height bounds the modal (`heightIn`) when it scrolls, and fills it when `scrollState == null`
 * (every such caller has a `weight(1f)`/`fillMaxSize()` child, which makes the Compose `Column` take the
 * max height).
 * The holder is only emitted while the backdrop or the modal is shown, so it never blocks touches.
 */
import { type ReactNode, useRef } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { animateDpAsState, animateFloatAsState, tween } from '@ivy/compose/animation';
import { Box, Column, Spacer } from '@ivy/compose/foundation/layout';
import { rememberScrollState, type ScrollState } from '@ivy/compose/foundation/lazy';
import { LocalDensity, LocalView } from '@ivy/compose/platform';
import {
  composable,
  DisposableEffect,
  mutableIntStateOf,
  mutableStateOf,
  overlayComposable,
  remember,
  rememberUpdatedState,
} from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { rememberInteractionSource } from '@ivy/design/utils/Compose';
import '@ivy/design/utils/Compose';
import type { UUID } from '@ivy/kotlin/UUID';
import { nn } from '@ivy/kotlin/Kotlin';
import '@ivy/legacy/utils/ComposeExt';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { Navigation } from '@ivy/navigation/Navigation';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { ActionsRow } from '@ivy/wallet/ui/theme/components/IvyComponents';
import { CloseButton } from '@ivy/wallet/ui/theme/components/CircleButtons';
import '@ivy/wallet/ui/theme/IvyColors';
import { mediumBlur } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
const DURATION_BACKGROUND_BLUR_ANIM = 400;

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const DURATION_MODAL_ANIM = 200;

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxScope` dropped (see the file header for how it is positioned).
 */
export const IvyModal = overlayComposable(function IvyModal({
  id,
  visible,
  dismiss,
  SecondaryActions = null,
  PrimaryAction,
  scrollState: scrollStateParam,
  shiftIfKeyboardShown = true,
  includeActionsRowPadding = true,
  children,
}: {
  id: UUID | null;
  visible: boolean;
  dismiss: () => void;
  SecondaryActions?: (() => ReactNode) | null;
  PrimaryAction: () => ReactNode;
  /** `null` disables scrolling; omitted -> `rememberScrollState()` */
  scrollState?: ScrollState | null;
  shiftIfKeyboardShown?: boolean;
  includeActionsRowPadding?: boolean;
  children?: ReactNode;
}) {
  // NOTE(port): `scrollState: ScrollState? = rememberScrollState()` — the default is remembered unconditionally
  // (rules of hooks) and used when the caller omits the parameter.
  const defaultScrollState = rememberScrollState();
  const scrollState = scrollStateParam === undefined ? defaultScrollState : scrollStateParam;

  const rootView = LocalView.current;
  const keyboardShown = remember(() => mutableStateOf(false));

  // NOTE(port): Kotlin's `View.addKeyboardListener` reports the initial state and is never removed; the RN
  // listener reports changes only, so the initial state is read here, and it is removed on dispose (it would
  // leak otherwise).
  const removeKeyboardListener = useRef<(() => void) | null>(null);
  onScreenStart(() => {
    removeKeyboardListener.current?.();
    keyboardShown.value = rootView.keyboardHeight() > 0;
    removeKeyboardListener.current = rootView.addKeyboardListener((it) => {
      keyboardShown.value = it;
    });
  });
  DisposableEffect([], () => () => {
    removeKeyboardListener.current?.();
    removeKeyboardListener.current = null;
  });

  const density = LocalDensity.current;
  // NOTE(port): `navigationBarInsets()` / `statusBarsPadding()` insets come from react-native-safe-area-context
  const insets = useSafeAreaInsets();

  const keyboardShownInsetDp = animateDpAsState(
    // NOTE(port): `keyboardOnlyWindowInsets().bottom.toDp()` -> the IME height (dp) tracked by `rootView`
    keyboardShown.value ? rootView.keyboardHeight() : 0,
    { animationSpec: tween(DURATION_MODAL_ANIM) },
  ).value;
  const navBarPadding = animateDpAsState(keyboardShown.value ? 0 : insets.bottom, {
    animationSpec: tween(DURATION_MODAL_ANIM),
  }).value;
  const blurAlpha = animateFloatAsState(visible ? 1 : 0, {
    animationSpec: tween(DURATION_BACKGROUND_BLUR_ANIM),
    visibilityThreshold: 0.01,
  }).value;
  const modalPercentVisible = animateFloatAsState(visible ? 1 : 0, {
    animationSpec: tween(DURATION_MODAL_ANIM),
    visibilityThreshold: 0.01,
  }).value;

  // NOTE(port): hoisted out of `if (visible || modalPercentVisible > 0.01f)` (rules of hooks).
  const actionsRowHeight = remember(() => mutableIntStateOf(0));
  const interactionSource = rememberInteractionSource();
  // NOTE(port): replaces `Modifier.layout {}` measurement — modal height in px and holder (parent) height in dp.
  const modalHeightPx = remember(() => mutableIntStateOf(0));
  const parentHeightDp = remember(() => mutableIntStateOf(0));

  const blurShown = visible || blurAlpha > 0.01;
  const modalShown = visible || modalPercentVisible > 0.01;
  if (!blurShown && !modalShown) return null;

  const parentHeight = parentHeightDp.value;
  const modalHeightDp = density.toDp(modalHeightPx.value);

  return (
    <Box
      modifier={Modifier.matchParentSize()
        .zIndex(1000)
        .onSizeChanged((it) => {
          parentHeightDp.value = density.toDp(it.height);
        })}
      contentAlignment={Alignment.BottomCenter}
    >
      {blurShown ? (
        <Box
          key="blur"
          modifier={Modifier.matchParentSize() // NOTE(port): `fillMaxSize()` -> overlaid, see the header
            .alpha(blurAlpha)
            .background(mediumBlur())
            .testTag('modal_outside_blur')
            .clickable({
              onClick: () => {
                hideKeyboard(rootView);
                dismiss();
              },
              enabled: visible,
            })
            .zIndex(1000)}
        />
      ) : null}

      {modalShown ? (
        <Column
          key="modal"
          modifier={Modifier.align(Alignment.BottomCenter)
            // NOTE(port): `.layout { … placeRelative(0, (height * (1 - modalPercentVisible)).roundToInt()) }`
            .onSizeChanged((it) => {
              modalHeightPx.value = it.height;
            })
            .offset(0, modalHeightDp * (1 - modalPercentVisible))
            // NOTE(port): hidden until measured, otherwise the first frame would show it fully expanded
            .alpha(modalHeightPx.value > 0 ? 1 : 0)
            .thenIf(scrollState == null && parentHeight > 0, (m) => m.height(parentHeight))
            .fillMaxWidth()
            .statusBarsPadding()
            .padding({ top: 24 })
            .background(UI.colors.pure, UI.shapes.r2Top)
            .consumeClicks(interactionSource)
            // NOTE(port): Compose measures the Column with the parent's max height; RN needs explicit bounds
            .thenIf(scrollState != null && parentHeight > 0, (m) =>
              m.heightIn(undefined, parentHeight - insets.top - 24),
            )
            .thenIf(scrollState == null, (m) => m.fillMaxHeight())
            .thenIf(scrollState != null, (m) => m.verticalScroll(nn(scrollState)))
            .zIndex(1000)}
        >
          <ModalBackHandling modalId={id} visible={visible} dismiss={dismiss} />

          {children}

          {/* Bottom padding */}
          {includeActionsRowPadding ? (
            <Spacer modifier={Modifier.height(density.toDp(actionsRowHeight.value))} />
          ) : null}

          {shiftIfKeyboardShown ? <Spacer modifier={Modifier.height(keyboardShownInsetDp)} /> : null}
        </Column>
      ) : null}

      {modalShown ? (
        <ModalActionsRow
          key="actions"
          visible={visible}
          modalPercentVisible={modalPercentVisible}
          keyboardShownInsetDp={keyboardShownInsetDp}
          navBarPadding={navBarPadding}
          onHeightChanged={(it) => {
            actionsRowHeight.value = it;
          }}
          onClose={() => {
            hideKeyboard(rootView);
            dismiss();
          }}
          SecondaryActions={SecondaryActions}
          PrimaryAction={PrimaryAction}
        />
      ) : null}
    </Box>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
function ModalBackHandling({
  modalId,
  visible,
  dismiss,
}: {
  modalId: UUID | null;
  visible: boolean;
  dismiss: () => void;
}): null {
  return AddModalBackHandling({
    modalId: modalId,
    visible: visible,
    action: () => {
      dismiss();
    },
  });
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): a hook-like composable that emits nothing. It is a plain function (not wrapped in `composable`),
 * so it can be rendered as `<AddModalBackHandling … />` or called during render as `AddModalBackHandling({ … })`.
 */
export function AddModalBackHandling({
  modalId,
  visible,
  action,
}: {
  modalId: UUID | null;
  visible: boolean;
  action: () => void;
}): null {
  const latestAction = rememberUpdatedState(action);
  const nav = navigation();
  DisposableEffect([visible], () => {
    if (visible) {
      const lastModalBackHandlingId = nav.lastModalBackHandlerId();

      if (modalId != null && modalId !== lastModalBackHandlingId) {
        nav.modalBackHandling.push(
          Navigation.ModalBackHandler({
            id: modalId,
            onBackPressed: () => {
              if (visible) {
                latestAction.value();
                return true;
              } else {
                return false;
              }
            },
          }),
        );
      }
    }

    return () => {
      const lastModalBackHandlingId = nav.lastModalBackHandlerId();
      if (modalId != null && lastModalBackHandlingId === modalId) {
        removeLastBackHandlerSafe(nav);
      }
    };
  });
  return null;
}

function removeLastBackHandlerSafe(nav: Navigation): void {
  if (nav.modalBackHandling.length > 0) {
    nav.modalBackHandling.pop();
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalActionsRow = composable(function ModalActionsRow({
  visible,
  modalPercentVisible,
  keyboardShownInsetDp,
  navBarPadding,

  onHeightChanged,

  onClose,
  SecondaryActions = null,
  PrimaryAction,
}: {
  visible: boolean;
  modalPercentVisible: number;
  keyboardShownInsetDp: number;
  navBarPadding: number;

  onHeightChanged: (height: number) => void;

  onClose: () => void;
  SecondaryActions?: (() => ReactNode) | null;
  PrimaryAction: () => ReactNode;
}) {
  const density = LocalDensity.current;
  // NOTE(port): measured height (px) for the `layout {}` placement below.
  const heightPx = remember(() => mutableIntStateOf(0));
  if (visible || modalPercentVisible > 0.01) {
    // NOTE(port): Kotlin places the row at `ivyContext.screenHeight - visibleHeight - keyboardInset` from the top
    // of the (full screen) parent; here it is bottom-aligned by `IvyModal`, so the same placement is the offset
    // `height * (1 - modalPercentVisible) - keyboardInset` (`ivyWalletCtx()` is not needed).
    const visibleHeightDp = density.toDp(heightPx.value) * modalPercentVisible;
    return (
      <ActionsRow
        modifier={Modifier.onSizeChanged((it) => {
          heightPx.value = it.height;
          onHeightChanged(it.height);
        })
          // NOTE(port): ActionsRow's own `fillMaxWidth()` lands on an inner layer after the paddings below.
          .fillMaxWidth()
          .offset(0, density.toDp(heightPx.value) - visibleHeightDp - keyboardShownInsetDp)
          // NOTE(port): hidden until measured (`layout {}` places it before the first draw in Compose)
          .alpha(heightPx.value > 0 ? 1 : 0)
          .gradientCutBackgroundTop(UI.colors.pure, density, 16)
          .padding({ top: 8, bottom: 12 })
          .padding({ bottom: navBarPadding })
          .zIndex(1100)}
      >
        <Spacer modifier={Modifier.width(24)} />

        <CloseButton modifier={Modifier.testTag('modal_close_button')} onClick={onClose} />

        {SecondaryActions?.()}

        <Spacer modifier={Modifier.weight(1)} />

        {PrimaryAction()}

        <Spacer modifier={Modifier.width(24)} />
      </ActionsRow>
    );
  }
  return null;
});

// @Preview PreviewIvyModal_minimal omitted

export const ModalPreviewActionRowSpacer = composable(function ModalPreviewActionRowSpacer() {
  return <Spacer modifier={Modifier.height(modalPreviewActionRowHeight())} />;
});

export function modalPreviewActionRowHeight(): number {
  return 80;
}
