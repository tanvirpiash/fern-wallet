/**
 * Fern screen chrome: Screen, TopBar, BottomNav, PeriodSelector.
 *
 *   <Screen topBar={<TopBar title="Budgets" onBack={() => router.back()} />} scroll>
 *     …content…
 *   </Screen>
 */
import type { ReactNode } from 'react';
import { PixelRatio, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useKeyboardInset, useOverlayOpen } from './keyboard';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { IconButton } from './actions';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { FText, Icon, Tappable } from './primitives';
import { useFern } from './theme/FernTheme';

// ---------------------------------------------------------------- Screen

export interface ScreenProps {
  topBar?: ReactNode;
  /** wrap content in a ScrollView (use FlatList yourself for long lists) */
  scroll?: boolean;
  /** horizontal gutter padding for the content (default true) */
  padded?: boolean;
  /** sticky bottom area (form buttons); gets the bottom inset */
  footer?: ReactNode;
  /** floating element (e.g. `Fab`), positioned bottom-right above the inset */
  fab?: ReactNode;
  /** apply the bottom inset to the content (default true when there is no footer) */
  insetBottom?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

export function Screen({
  topBar,
  scroll,
  padded = true,
  footer,
  fab,
  insetBottom,
  contentStyle,
  children,
}: ScreenProps): ReactNode {
  const { colors, space } = useFern();
  const insets = useSafeAreaInsets();
  // the window doesn't resize for the keyboard (edge-to-edge): make room for it, so a footer (Save) and the focused
  // field stay above it; the keyboard also covers the navigation bar, so no bottom inset while it's open. A keyboard
  // opened in a sheet / dialog belongs to that window: the screen under it stays as it is
  const keyboard = useKeyboardInset(!useOverlayOpen());
  const navInset = keyboard > 0 ? 0 : insets.bottom;
  const bottom = (insetBottom ?? !footer) ? navInset : 0;
  const pad: ViewStyle = { paddingHorizontal: padded ? space.gutter : 0 };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingBottom: keyboard }}>
      {topBar ?? <View style={{ height: insets.top }} />}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            pad,
            { paddingBottom: bottom + (fab ? space.fabClearance : space.xxl) },
            contentStyle,
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1, paddingBottom: bottom }, pad, contentStyle]}>{children}</View>
      )}
      {footer && (
        <View
          style={{
            paddingHorizontal: space.gutter,
            paddingTop: space.m,
            paddingBottom: navInset + space.m,
            backgroundColor: colors.bg,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          {footer}
        </View>
      )}
      {fab && (
        <View style={{ position: 'absolute', right: space.gutter, bottom: insets.bottom + space.xl }}>{fab}</View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------- TopBar

export function TopBar({
  title,
  subtitle,
  onBack,
  backIcon = Icons.Back,
  actions,
  large,
  border,
  transparent,
  content,
  bottom,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  /** `Icons.Close` for modal-like screens */
  backIcon?: FernIcon;
  actions?: ReactNode;
  /** big title under the bar (top-level screens) */
  large?: boolean;
  /** hairline under the bar (when content scrolls under it) */
  border?: boolean;
  transparent?: boolean;
  /** replaces the title area between back and actions (e.g. a `SearchField`) */
  content?: ReactNode;
  /** extra row under the bar, inside it (step progress, tabs, filters) */
  bottom?: ReactNode;
}): ReactNode {
  const { colors, space } = useFern();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top,
        backgroundColor: transparent ? 'transparent' : colors.bg,
        borderBottomWidth: border ? 1 : 0,
        borderBottomColor: colors.border,
      }}
    >
      <View
        // min: title + subtitle at a large font scale are taller than 56 dp (they ran into the content below)
        style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, gap: space.xs }}
      >
        {/* no back button: the title starts on the screen gutter like the content */}
        {onBack ? (
          <IconButton icon={backIcon} label="Back" onPress={onBack} />
        ) : (
          <View style={{ width: space.gutter - space.s - space.xs * 2 }} />
        )}
        <View style={{ flex: 1, paddingHorizontal: space.xs }}>
          {content}
          {content == null && !large && title != null && (
            <FText variant="h3" numberOfLines={1} accessibilityRole="header">
              {title}
            </FText>
          )}
          {content == null && !large && subtitle != null && (
            <FText variant="caption" color="textMuted" numberOfLines={1}>
              {subtitle}
            </FText>
          )}
        </View>
        {actions && <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>{actions}</View>}
      </View>
      {large && title != null && (
        <View style={{ paddingHorizontal: space.gutter, paddingBottom: space.m, gap: space.xs }}>
          <FText variant="h1" accessibilityRole="header">
            {title}
          </FText>
          {subtitle != null && (
            <FText variant="body" color="textMuted">
              {subtitle}
            </FText>
          )}
        </View>
      )}
      {bottom}
    </View>
  );
}

// ---------------------------------------------------------------- BottomNav

export interface BottomNavItem<T extends string> {
  readonly key: T;
  readonly label: string;
  readonly icon: FernIcon;
}

export type SwipeDirection = 'up' | 'upLeft' | 'upRight';

export interface BottomNavCenterAction {
  icon: FernIcon;
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  /** drag the button straight up (Kotlin FAB: add expense) */
  onSwipeUp?: () => void;
  /** drag it up and to the left (Kotlin: add income) */
  onSwipeUpLeft?: () => void;
  /** drag it up and to the right (Kotlin: add transfer) */
  onSwipeUpRight?: () => void;
}

/**
 * Kotlin `MainBottomBar` FAB drag thresholds (px, compared to the drag offset while dragging): |x| < 40 and y < −60 is
 * "up", x < −40 / x > 40 with y < −60 is "up-left" / "up-right".
 */
const SWIPE_H_PX = 40;
const SWIPE_V_PX = 60;

/**
 * The center action's swipe shortcuts. Fires once per drag as soon as a direction is reached (like Kotlin); a tap
 * still goes to `onPress`. Disabled when no swipe callback is set.
 */
function useCenterSwipe(action: BottomNavCenterAction | undefined): ReturnType<typeof usePanGesture> {
  const fired = useSharedValue(false);
  const h = SWIPE_H_PX / PixelRatio.get();
  const v = SWIPE_V_PX / PixelRatio.get();
  const enabled = action?.onSwipeUp != null || action?.onSwipeUpLeft != null || action?.onSwipeUpRight != null;
  const fire = (dir: SwipeDirection): void => {
    if (dir === 'up') action?.onSwipeUp?.();
    else if (dir === 'upLeft') action?.onSwipeUpLeft?.();
    else action?.onSwipeUpRight?.();
  };
  return usePanGesture({
    enabled,
    minDistance: 8,
    onBegin: () => {
      'worklet';
      fired.set(false);
    },
    onUpdate: (e) => {
      'worklet';
      if (fired.get() || e.translationY >= -v) return;
      const dir: SwipeDirection | null =
        Math.abs(e.translationX) < h ? 'up' : e.translationX < -h ? 'upLeft' : e.translationX > h ? 'upRight' : null;
      if (dir == null) return;
      fired.set(true);
      scheduleOnRN(fire, dir);
    },
  });
}

/**
 * Bottom tab bar with a raised center action (Main screen: Home · + · Accounts). The center action can also take swipe
 * shortcuts (`onSwipeUp` / `onSwipeUpLeft` / `onSwipeUpRight`, Kotlin's FAB on Home); a tap always calls `onPress`.
 */
export function BottomNav<T extends string>({
  items,
  selected,
  onSelect,
  centerAction,
}: {
  items: readonly [BottomNavItem<T>, BottomNavItem<T>];
  selected: T;
  onSelect: (key: T) => void;
  centerAction?: BottomNavCenterAction;
}): ReactNode {
  const swipe = useCenterSwipe(centerAction);
  const { colors, radius, space } = useFern();
  const insets = useSafeAreaInsets();
  const tab = (item: BottomNavItem<T>): ReactNode => {
    const active = item.key === selected;
    return (
      <Tappable
        key={item.key}
        onPress={() => onSelect(item.key)}
        scale={false}
        accessibilityRole="tab"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: active }}
        style={{ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: space.xs }}
      >
        {/* Never flattened: a View that starts transparent is optimized away, and when the tab becomes active its
            new native view got the background without the rounded corners (square pill on Accounts). */}
        <View
          collapsable={false}
          style={{
            width: 56,
            height: 30,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: active ? colors.primarySoft : 'transparent',
          }}
        >
          <Icon
            icon={item.icon}
            size={22}
            color={active ? 'onPrimarySoft' : 'textMuted'}
            strokeWidth={active ? 2.4 : 2}
          />
        </View>
        <FText variant="caption" color={active ? 'text' : 'textMuted'}>
          {item.label}
        </FText>
      </Tappable>
    );
  };
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderTopWidth: 1,
        borderTopColor: colors.border,
        paddingBottom: insets.bottom,
        paddingHorizontal: space.m,
      }}
    >
      {tab(items[0])}
      {centerAction && (
        <GestureDetector gesture={swipe}>
          <View style={{ width: 84, alignItems: 'center' }} collapsable={false}>
            <CenterAction
              icon={centerAction.icon}
              label={centerAction.label}
              onPress={centerAction.onPress}
              onLongPress={centerAction.onLongPress}
              style={{ marginTop: -28 }}
            />
          </View>
        </GestureDetector>
      )}
      {tab(items[1])}
    </View>
  );
}

/**
 * The bottom bar's center button: tap, long press and swipe (Kotlin's add button). Not Material's FAB: a Compose
 * FAB takes no long press (its own click would fire too), so this stays a Fern view in the FAB's shape and colors.
 */
function CenterAction({
  icon,
  label,
  onPress,
  onLongPress,
  style,
}: {
  icon: FernIcon;
  label: string;
  onPress: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, elevation } = useFern();
  return (
    <View style={style}>
      <Tappable
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={label}
        rippleColor={colors.rippleOnPrimary}
        style={{
          height: 60,
          width: 60,
          borderRadius: radius.l,
          backgroundColor: colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          ...elevation.float,
        }}
      >
        <Icon icon={icon} size={24} color={colors.onPrimary} strokeWidth={2.4} />
      </Tappable>
    </View>
  );
}

// ---------------------------------------------------------------- PeriodSelector

/** Height of the selector's label and arrow buttons (the pill adds `xs` padding around them). */
const PERIOD_HEIGHT = 36;

/**
 * "‹  October 2026  ›" — prev/next plus a tappable label that opens the period chooser. `showArrows={false}` keeps only
 * the label (periods that can't be stepped, e.g. a custom range).
 */
export function PeriodSelector({
  label,
  onPrevious,
  onNext,
  onPress,
  showArrows = true,
  style,
}: {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  onPress?: () => void;
  /** show the ‹ › steps (default true) */
  showArrows?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, space, touch } = useFern();
  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'center',
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.pill,
          padding: space.xs,
        },
        style,
      ]}
    >
      {showArrows && (
        <IconButton icon={Icons.ChevronLeft} label="Previous period" onPress={onPrevious} size={PERIOD_HEIGHT} />
      )}
      <Tappable
        onPress={onPress}
        disabled={!onPress}
        scale={false}
        hitSlop={{ top: (touch - PERIOD_HEIGHT) / 2, bottom: (touch - PERIOD_HEIGHT) / 2 }}
        accessibilityLabel={`Period ${label}`}
        style={{
          paddingHorizontal: space.m,
          height: PERIOD_HEIGHT,
          borderRadius: radius.pill,
          justifyContent: 'center',
          minWidth: 120,
        }}
      >
        <FText variant="label" align="center" numberOfLines={1}>
          {label}
        </FText>
      </Tappable>
      {showArrows && <IconButton icon={Icons.ChevronRight} label="Next period" onPress={onNext} size={PERIOD_HEIGHT} />}
    </View>
  );
}
