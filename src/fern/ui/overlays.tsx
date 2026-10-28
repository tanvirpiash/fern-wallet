/**
 * Fern overlays: Sheet (bottom sheet), Dialog and ProgressDialog. All render in an RN `Modal` (own window, React context kept),
 * close on hardware back, and animate in/out themselves — keep them mounted and drive them with `visible`.
 *
 *   <Sheet visible={open} onDismiss={() => setOpen(false)} title="New category"
 *          footer={<Button label="Save" onPress={save} fullWidth />}>
 *     …form…
 *   </Sheet>
 */
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { Dimensions, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useKeyboardInset, useRegisterOverlay } from './keyboard';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Button } from './actions';
import { Spinner } from './feedback';
import { FText } from './primitives';
import { useFern } from './theme/FernTheme';

// ---------------------------------------------------------------- OverlayGate

const OverlaysHidden = createContext(false);

/**
 * Hides every `Sheet` / `Dialog` / `ProgressDialog` below it while `hidden`. They are RN `Modal`s, i.e. windows of
 * their own above the app's window: without this, an open sheet stayed on top of the app lock screen (readable and
 * usable while locked) and of a screen pushed over its own screen (a deep link while a sheet was open). Hidden
 * overlays come back when `hidden` turns false (their `visible` prop is untouched). Gates nest: hidden if any is.
 * Used by the app lock gate (locked) and the root stack's screen layout (screen not focused).
 */
export function OverlayGate({ hidden, children }: { hidden: boolean; children?: ReactNode }): ReactNode {
  const parent = use(OverlaysHidden);
  return <OverlaysHidden value={parent || hidden}>{children}</OverlaysHidden>;
}

/** Whether an `OverlayGate` above hides overlays (overlays of their own, e.g. the date / time dialogs). */
export function useOverlaysHidden(): boolean {
  return use(OverlaysHidden);
}

/**
 * `shown`: `visible` and no `OverlayGate` above hides overlays. `gated`: a gate hides it — it leaves at once, without
 * the exit animation: its screen is about to be frozen (covered), and a Modal window left in a frozen tree stayed on
 * top of the new screen.
 */
function useGate(visible: boolean): { shown: boolean; gated: boolean } {
  const gated = use(OverlaysHidden);
  return { shown: visible && !gated, gated };
}

/**
 * Keeps the overlay mounted while it animates out; `progress` goes 0 → 1 → 0. A closed overlay that was never shown
 * starts no animation (a screen mounts many of them).
 */
function usePresence(visible: boolean, duration: number): { mounted: boolean; progress: SharedValue<number> } {
  const [mounted, setMounted] = useState(visible);
  // mount immediately when shown (state adjusted during render, React's documented pattern)
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  useEffect(() => {
    if (visible) {
      progress.set(withTiming(1, { duration, easing: Easing.out(Easing.cubic) }));
    } else if (mounted) {
      progress.set(
        withTiming(0, { duration: duration * 0.8, easing: Easing.in(Easing.cubic) }, (done) => {
          if (done) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, mounted, duration, progress]);
  return { mounted, progress };
}

/** What the window of an open overlay gets from its outer part (which alone runs while it is closed). */
interface OpenOverlay {
  /** visible (false while it animates out) */
  readonly shown: boolean;
  readonly progress: SharedValue<number>;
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
  children?: ReactNode;
}

const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 900;

/**
 * A bottom sheet. Closed, it is only this outer part (a screen mounts many sheets): the window with its gesture,
 * animations and keyboard handling mounts when it opens.
 */
export function Sheet(props: SheetProps): ReactNode {
  const { motion } = useFern();
  const { shown, gated } = useGate(props.visible);
  const { mounted, progress } = usePresence(shown, motion.slow);
  useRegisterOverlay(mounted && !gated);
  if (!mounted || gated) return null;
  return <SheetWindow {...props} shown={shown} progress={progress} />;
}

function SheetWindow({
  onDismiss,
  title,
  subtitle,
  headerAction,
  footer,
  scroll = true,
  dismissible = true,
  children,
  shown,
  progress,
}: SheetProps & OpenOverlay): ReactNode {
  const { colors, radius, space, motion, elevation } = useFern();
  const insets = useSafeAreaInsets();
  const [height, setHeight] = useState(Dimensions.get('window').height);
  // the Modal window's height (edge-to-edge: the whole screen; RN's Modal window doesn't resize for the IME)
  const [areaHeight, setAreaHeight] = useState(Dimensions.get('window').height);
  const drag = useSharedValue(0);
  const keyboard = useKeyboardInset(true);
  // The sheet sits on the keyboard, so it may only be as tall as the space above it, below the status bar: a
  // window-relative 92% pushed the title and the first fields of tall sheets off the top of the screen.
  const maxHeight =
    keyboard > 0 ? Math.max(0, areaHeight - keyboard - insets.top - space.s) : Math.round(areaHeight * 0.92);

  useEffect(() => {
    if (shown) drag.set(0);
  }, [shown, drag]);

  const pan = usePanGesture({
    enabled: dismissible,
    activeOffsetY: 8,
    onUpdate: (e) => {
      'worklet';
      drag.set(Math.max(0, e.translationY));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > DISMISS_DISTANCE || e.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(onDismiss);
      } else {
        drag.set(withSpring(0, motion.spring.snappy));
      }
    },
  });

  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const sheet = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [height, 0]) + drag.get() }],
  }));

  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => {
        if (dismissible && shown) onDismiss();
      }}
    >
      {/* No touches while it animates out: a second tap on Save / Add during the exit animation saved twice. */}
      <GestureHandlerRootView
        style={StyleSheet.absoluteFill}
        pointerEvents={shown ? 'auto' : 'none'}
        onLayout={(e) => setAreaHeight(e.nativeEvent.layout.height)}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrim]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={dismissible ? onDismiss : undefined}
            accessibilityLabel="Close"
            accessibilityRole="button"
          />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: keyboard,
              maxHeight,
              backgroundColor: colors.surfaceRaised,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              ...elevation.overlay,
            },
            sheet,
          ]}
        >
          <GestureDetector gesture={pan}>
            <View style={{ paddingTop: space.s, paddingHorizontal: space.gutter }}>
              <View
                style={{
                  alignSelf: 'center',
                  width: 40,
                  height: 4,
                  borderRadius: radius.pill,
                  backgroundColor: colors.borderStrong,
                  marginBottom: space.m,
                }}
              />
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
          </GestureDetector>
          {scroll ? (
            <ScrollView
              style={{ flexGrow: 0 }}
              contentContainerStyle={{
                paddingHorizontal: space.gutter,
                paddingBottom: footer ? space.l : insets.bottom + space.xl,
              }}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View
              style={{
                paddingHorizontal: space.gutter,
                paddingBottom: footer ? space.l : insets.bottom + space.xl,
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
                paddingBottom: (keyboard > 0 ? 0 : insets.bottom) + space.m,
                borderTopWidth: 1,
                borderTopColor: colors.border,
              }}
            >
              {footer}
            </View>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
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

/** Confirmations only (delete, restore, discard). Forms go in a `Sheet`. Closed, only this outer part runs. */
export function Dialog(props: DialogProps): ReactNode {
  const { motion } = useFern();
  const { shown, gated } = useGate(props.visible);
  const { mounted, progress } = usePresence(shown, motion.base);
  useRegisterOverlay(mounted && !gated);
  if (!mounted || gated) return null;
  return <DialogWindow {...props} shown={shown} progress={progress} />;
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
  shown,
  progress,
}: DialogProps & OpenOverlay): ReactNode {
  const { colors, radius, space, elevation } = useFern();
  // a text field in the dialog (type the name to delete) opens the keyboard over the window's lower part (edge-to-edge,
  // never resized): center the card in the space above it, or the confirm button sat under the keyboard
  const keyboard = useKeyboardInset(true);
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const card = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.94, 1]) }],
  }));
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => {
        if (shown) onDismiss();
      }}
    >
      {/* No touches while it animates out: a second tap on the confirm button confirmed twice. A Modal is a window
          outside the app's view tree: without a gesture-handler root of its own, its buttons (gesture-handler
          Tappables) would never get a tap. */}
      <GestureHandlerRootView style={StyleSheet.absoluteFill} pointerEvents={shown ? 'box-none' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrim]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onDismiss}
            accessibilityLabel="Close"
            accessibilityRole="button"
          />
        </Animated.View>
        <View
          style={[
            StyleSheet.absoluteFill,
            { alignItems: 'center', justifyContent: 'center', padding: space.xxl, paddingBottom: space.xxl + keyboard },
          ]}
          pointerEvents="box-none"
        >
          <Animated.View
            accessibilityRole="alert"
            style={[
              {
                width: '100%',
                maxWidth: 360,
                backgroundColor: colors.surfaceRaised,
                borderRadius: radius.xl,
                padding: space.xxl,
                gap: space.m,
                ...elevation.overlay,
              },
              card,
            ]}
          >
            <FText variant="h3">{title}</FText>
            {message && (
              <FText variant="body" color="textMuted">
                {message}
              </FText>
            )}
            {children}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.s, marginTop: space.s }}>
              <Button label={cancelLabel} onPress={onDismiss} variant="ghost" size="s" />
              <Button
                label={confirmLabel}
                onPress={onConfirm}
                variant={destructive ? 'danger' : 'primary'}
                size="s"
                loading={loading}
                disabled={confirmDisabled}
              />
            </View>
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

// ---------------------------------------------------------------- ProgressDialog

/**
 * Blocking "please wait" card for long, non-cancellable work (Kotlin `ProgressModal`: export, loan recalculation,
 * report generation). No buttons; the scrim doesn't close it and hardware back does nothing unless `onRequestClose`
 * is given. Spinners are only for blocking work like this.
 */
export function ProgressDialog(props: ProgressDialogProps): ReactNode {
  const { motion } = useFern();
  const { shown, gated } = useGate(props.visible);
  const { mounted, progress } = usePresence(shown, motion.base);
  useRegisterOverlay(mounted && !gated);
  if (!mounted || gated) return null;
  return <ProgressDialogWindow {...props} shown={shown} progress={progress} />;
}

interface ProgressDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  /** hardware back while it shows (default: ignored) */
  onRequestClose?: () => void;
}

function ProgressDialogWindow({
  title,
  message,
  onRequestClose,
  progress,
}: ProgressDialogProps & OpenOverlay): ReactNode {
  const { colors, radius, space, elevation } = useFern();
  const scrim = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const card = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.94, 1]) }],
  }));
  return (
    <Modal
      transparent
      visible
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={() => onRequestClose?.()}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }, scrim]} />
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: space.xxl }]}>
        <Animated.View
          accessibilityRole="progressbar"
          accessibilityLabel={title}
          accessibilityLiveRegion="polite"
          style={[
            {
              width: '100%',
              maxWidth: 360,
              backgroundColor: colors.surfaceRaised,
              borderRadius: radius.xl,
              padding: space.xxl,
              gap: space.l,
              alignItems: 'center',
              ...elevation.overlay,
            },
            card,
          ]}
        >
          <Spinner />
          <FText variant="h3" align="center">
            {title}
          </FText>
          {message != null && (
            <FText variant="body" color="textMuted" align="center">
              {message}
            </FText>
          )}
        </Animated.View>
      </View>
    </Modal>
  );
}
