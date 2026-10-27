/**
 * Fern overlays: Sheet (bottom sheet), Dialog and ProgressDialog — Material 3's modal bottom sheet and dialogs (Expo UI,
 * Compose; each its own window, React context kept), closed by hardware back where allowed. Keep them mounted and drive
 * them with `visible`.
 *
 *   <Sheet visible={open} onDismiss={() => setOpen(false)} title="New category"
 *          footer={<Button label="Save" onPress={save} fullWidth />}>
 *     …form…
 *   </Sheet>
 */
import type { ModalBottomSheetRef } from '@expo/ui/jetpack-compose';
import { createContext, use, useEffect, useRef, useState, type Context, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, VirtualizedList } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { composeModifiers, composeTextStyle, composeViews } from './compose';
import { useKeyboardInset, useRegisterOverlay } from './keyboard';
import { FText } from './primitives';
import { MaterialHost } from './materialHost';
import { useFern } from './theme/FernTheme';

// ---------------------------------------------------------------- OverlayGate

const OverlaysHidden = createContext(false);

/**
 * Hides every `Sheet` / `Dialog` / `ProgressDialog` below it while `hidden`. They are windows of their own above the
 * app's window (Compose sheets and dialogs): without this, an open sheet stayed on top of the app lock screen (readable and
 * usable while locked) and of a screen pushed over its own screen (a deep link while a sheet was open). Hidden
 * overlays come back when `hidden` turns false (their `visible` prop is untouched). Gates nest: hidden if any is.
 * Used by the app lock gate (locked) and the root stack's screen layout (screen not focused).
 */
export function OverlayGate({ hidden, children }: { hidden: boolean; children?: ReactNode }): ReactNode {
  const parent = use(OverlaysHidden);
  return <OverlaysHidden value={parent || hidden}>{children}</OverlaysHidden>;
}

/**
 * `shown`: `visible` and no `OverlayGate` above hides overlays. `gated`: a gate hides it — it leaves at once, without
 * the exit animation: its screen is about to be frozen (covered), and a window left in a frozen tree stayed on
 * top of the new screen.
 */
function useGate(visible: boolean): { shown: boolean; gated: boolean } {
  const gated = use(OverlaysHidden);
  return { shown: visible && !gated, gated };
}

// ---------------------------------------------------------------- Sheet

export interface SheetProps {
  visible: boolean;
  onDismiss: () => void;
  title?: string;
  subtitle?: string;
  /** right side of the header (e.g. a delete IconButton) */
  headerAction?: ReactNode;
  /** sticky bottom area (primary action) */
  footer?: ReactNode;
  /** wrap content in a ScrollView (default true) */
  scroll?: boolean;
  /** back/scrim/drag close it (default true) */
  dismissible?: boolean;
  /**
   * the sheet moves with a drag and shows the drag handle (default: `dismissible`). Off for content that takes
   * vertical drags itself (reordering): the sheet's drag would take the gesture over; back / scrim still close it
   */
  draggable?: boolean;
  children?: ReactNode;
}

/** Material 3's drag handle: 22 dp above and below a 4 dp bar */
const DRAG_HANDLE = 48;

/**
 * A bottom sheet: Material 3's modal bottom sheet (Expo UI, Compose; its own window, which keeps its content above the
 * keyboard and the navigation bar) with the Fern header, body and footer inside. Closed, it is only this outer part (a
 * screen mounts many sheets); `visible` → false plays the sheet's own exit before it unmounts, a gate removes it at
 * once.
 */
export function Sheet(props: SheetProps): ReactNode {
  const { shown, gated } = useGate(props.visible);
  // on screen: shown, or animating out
  const [open, setOpen] = useState(shown);
  if (shown && !open) setOpen(true);
  if (gated && open) setOpen(false);
  useRegisterOverlay(open);
  if (!open) return null;
  return <SheetWindow {...props} shown={shown} onClosed={() => setOpen(false)} />;
}

/** Plays the sheet's exit, then `done` (also when it can't: the sheet is gone either way). */
function hideSheet(sheet: ModalBottomSheetRef | null, done: () => void): void {
  void (sheet?.hide() ?? Promise.resolve()).catch(() => undefined).finally(done);
}

function SheetWindow({
  onDismiss,
  title,
  subtitle,
  headerAction,
  footer,
  scroll = true,
  dismissible = true,
  draggable = dismissible,
  children,
  shown,
  onClosed,
}: SheetProps & { shown: boolean; onClosed: () => void }): ReactNode {
  const { colors, space } = useFern();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const keyboard = useKeyboardInset(true);
  const sheet = useRef<ModalBottomSheetRef>(null);
  // the window keeps the sheet above the keyboard: the content is at most as tall as the space left above it
  const maxHeight = Math.max(
    0,
    (keyboard > 0 ? height - keyboard - insets.top - space.s : Math.round(height * 0.92) - insets.bottom) -
      (draggable ? DRAG_HANDLE : 0),
  );

  useEffect(() => {
    if (!shown) hideSheet(sheet.current, onClosed);
  }, [shown, onClosed]);

  const { ModalBottomSheet, RNHostView } = composeViews();
  return (
    <MaterialHost style={{ position: 'absolute', width }} pointerEvents="none">
      <ModalBottomSheet
        ref={sheet}
        // a swipe, back or a tap outside: the sheet is already gone; while it animates out nothing more happens
        onDismissRequest={() => {
          onClosed();
          if (shown) onDismiss();
        }}
        skipPartiallyExpanded
        containerColor={colors.surfaceRaised}
        contentColor={colors.text}
        scrimColor={colors.scrim}
        showDragHandle={draggable}
        sheetGesturesEnabled={draggable}
        properties={{ shouldDismissOnBackPress: dismissible, shouldDismissOnClickOutside: dismissible }}
      >
        <RNHostView matchContents>
          {/* No touches while it animates out: a second tap on Save / Add during the exit saved twice. */}
          <View style={{ width, maxHeight }} pointerEvents={shown ? 'auto' : 'none'}>
            <SheetScrollContextReset>
              <GestureHandlerRootView style={{ flexShrink: 1 }}>
                <View
                  style={{
                    paddingTop: draggable ? 0 : space.l,
                    paddingHorizontal: space.gutter,
                  }}
                >
                  {(title != null || headerAction) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingBottom: space.m }}>
                      <View style={{ flex: 1, gap: space.xxs }}>
                        {title != null && (
                          <FText variant="h2" accessibilityRole="header">
                            {title}
                          </FText>
                        )}
                        {subtitle != null && (
                          <FText variant="body" color="textMuted">
                            {subtitle}
                          </FText>
                        )}
                      </View>
                      {headerAction}
                    </View>
                  )}
                </View>
                {scroll ? (
                  <ScrollView
                    style={{ flexGrow: 0 }}
                    contentContainerStyle={{
                      paddingHorizontal: space.gutter,
                      paddingBottom: footer ? space.l : space.xl,
                    }}
                    keyboardShouldPersistTaps="handled"
                  >
                    {children}
                  </ScrollView>
                ) : (
                  <View
                    style={{
                      paddingHorizontal: space.gutter,
                      paddingBottom: footer ? space.l : space.xl,
                      flexShrink: 1,
                    }}
                  >
                    {children}
                  </View>
                )}
                {footer && (
                  <View
                    style={{
                      paddingHorizontal: space.gutter,
                      paddingTop: space.m,
                      paddingBottom: space.m,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    {footer}
                  </View>
                )}
              </GestureHandlerRootView>
            </SheetScrollContextReset>
          </View>
        </RNHostView>
      </ModalBottomSheet>
    </MaterialHost>
  );
}

const VirtualizedListContext = (VirtualizedList as unknown as { contextType?: Context<unknown> }).contextType;
const ScrollViewContext = (ScrollView as unknown as { Context?: Context<unknown> }).Context;

/**
 * A sheet's lists aren't nested in the screen's (React Native's `Modal` does the same; Expo UI's community bottom
 * sheet too): inside a screen's FlatList a sheet's FlatList would render as a plain view and not scroll.
 */
function SheetScrollContextReset({ children }: { children: ReactNode }): ReactNode {
  let node = children;
  if (ScrollViewContext) node = <ScrollViewContext.Provider value={null}>{node}</ScrollViewContext.Provider>;
  if (VirtualizedListContext)
    node = <VirtualizedListContext.Provider value={null}>{node}</VirtualizedListContext.Provider>;
  return node;
}

// ---------------------------------------------------------------- Dialog

export interface DialogProps {
  visible: boolean;
  onDismiss: () => void;
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm: () => void;
  cancelLabel?: string;
  /** confirm in `danger` color (deletes) */
  destructive?: boolean;
  loading?: boolean;
  /** confirm can't be pressed yet (e.g. until a typed name matches) */
  confirmDisabled?: boolean;
  children?: ReactNode;
}

/**
 * Confirmations only (delete, restore, discard). Forms go in a `Sheet`. Material 3's dialog (Expo UI, Compose, its own
 * window: back and a tap outside dismiss it, the keyboard of a text field in it is handled by the window). Closed, only
 * this outer part runs.
 */
export function Dialog(props: DialogProps): ReactNode {
  const { shown } = useGate(props.visible);
  useRegisterOverlay(shown);
  if (!shown) return null;
  return <DialogWindow {...props} />;
}

function DialogWindow({
  onDismiss,
  title,
  message,
  confirmLabel,
  onConfirm,
  cancelLabel = 'Cancel',
  destructive,
  loading,
  confirmDisabled,
  children,
}: DialogProps): ReactNode {
  const { colors, space, type } = useFern();
  const { AlertDialog, LoadingIndicator, RNHostView, Text, TextButton } = composeViews();
  const button = composeTextStyle(type.label);
  return (
    <MaterialHost style={styles.anchor} pointerEvents="none">
      <AlertDialog
        onDismissRequest={onDismiss}
        colors={{
          containerColor: colors.surfaceRaised,
          titleContentColor: colors.text,
          textContentColor: colors.textMuted,
        }}
      >
        <AlertDialog.Title>
          <Text style={composeTextStyle(type.h3)}>{title}</Text>
        </AlertDialog.Title>
        {(message != null || children != null) && (
          <AlertDialog.Text>
            {children == null ? (
              <Text style={composeTextStyle(type.body)}>{message}</Text>
            ) : (
              // a form in the dialog (type the name to delete): React Native views in the Compose window. That window
              // has no gesture-handler root above it (the hosted view is a root of its own): without one here, a
              // Tappable in it would never get a tap
              <RNHostView matchContents={{ vertical: true }}>
                <GestureHandlerRootView style={{ gap: space.m }}>
                  {message != null && (
                    <FText variant="body" color="textMuted">
                      {message}
                    </FText>
                  )}
                  {children}
                </GestureHandlerRootView>
              </RNHostView>
            )}
          </AlertDialog.Text>
        )}
        <AlertDialog.ConfirmButton>
          <TextButton
            onClick={onConfirm}
            enabled={!loading && !confirmDisabled}
            colors={{
              contentColor: destructive ? colors.danger : colors.primary,
              disabledContentColor: colors.textSubtle,
            }}
          >
            {loading ? (
              <LoadingIndicator color={colors.primary} modifiers={[composeModifiers().size(20, 20)]} />
            ) : (
              <Text style={button}>{confirmLabel}</Text>
            )}
          </TextButton>
        </AlertDialog.ConfirmButton>
        <AlertDialog.DismissButton>
          <TextButton onClick={onDismiss} colors={{ contentColor: colors.textMuted }}>
            <Text style={button}>{cancelLabel}</Text>
          </TextButton>
        </AlertDialog.DismissButton>
      </AlertDialog>
    </MaterialHost>
  );
}

// ---------------------------------------------------------------- ProgressDialog

/**
 * Blocking "please wait" dialog for long, non-cancellable work (Kotlin `ProgressModal`: export, loan recalculation,
 * report generation): Material 3's basic dialog with a loading indicator, no buttons; a tap outside doesn't close it
 * and hardware back does nothing unless `onRequestClose` is given. Spinners are only for blocking work like this.
 */
export function ProgressDialog(props: ProgressDialogProps): ReactNode {
  const { shown } = useGate(props.visible);
  useRegisterOverlay(shown);
  if (!shown) return null;
  return <ProgressDialogWindow {...props} />;
}

interface ProgressDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  /** hardware back while it shows (default: ignored) */
  onRequestClose?: () => void;
}

function ProgressDialogWindow({ title, message, onRequestClose }: ProgressDialogProps): ReactNode {
  const { colors, space, type } = useFern();
  const { BasicAlertDialog, Card, Column, LoadingIndicator, Text } = composeViews();
  const { paddingAll } = composeModifiers();
  return (
    <MaterialHost style={styles.anchor} pointerEvents="none">
      <BasicAlertDialog
        onDismissRequest={() => onRequestClose?.()}
        properties={{ dismissOnBackPress: onRequestClose != null, dismissOnClickOutside: false }}
      >
        <Card colors={{ containerColor: colors.surfaceRaised, contentColor: colors.text }}>
          <Column
            horizontalAlignment="center"
            verticalArrangement={{ spacedBy: space.l }}
            modifiers={[paddingAll(space.xxl)]}
          >
            <LoadingIndicator color={colors.primary} />
            <Text style={{ ...composeTextStyle(type.h3), textAlign: 'center' }}>{title}</Text>
            {message != null && (
              <Text color={colors.textMuted} style={{ ...composeTextStyle(type.body), textAlign: 'center' }}>
                {message}
              </Text>
            )}
          </Column>
        </Card>
      </BasicAlertDialog>
    </MaterialHost>
  );
}

const styles = StyleSheet.create({
  // a Compose dialog is a window of its own; the host only attaches it
  anchor: { position: 'absolute', width: 0, height: 0 },
});
