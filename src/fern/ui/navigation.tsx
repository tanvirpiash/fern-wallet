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
import { composeModifiers, composeTextStyle, composeViews } from './compose';
import { GlyphView, HostedContent } from './glyphView';
import { MaterialHost } from './materialHost';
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
  const { colors, space, type } = useFern();
  const views = composeViews();
  const bar = transparent ? 'transparent' : colors.bg;
  // Material 3's top app bar (Expo UI, Compose; it pads for the status bar). Back is a Compose icon button; the
  // title (or `content`, e.g. a search field) and the actions are in its slots; a large title and `bottom` follow.
  return (
    <View style={{ backgroundColor: bar, borderBottomWidth: border ? 1 : 0, borderBottomColor: colors.border }}>
      <MaterialHost matchContents={{ vertical: true }}>
        <views.TopAppBar
          colors={{
            containerColor: bar,
            titleContentColor: colors.text,
            navigationIconContentColor: colors.text,
            actionIconContentColor: colors.text,
          }}
        >
          <views.TopAppBar.Title>
            {content != null ? (
              <views.RNHostView matchContents={{ vertical: true }}>
                <View>{content}</View>
              </views.RNHostView>
            ) : !large && title != null ? (
              <views.Column>
                <views.Text maxLines={1} overflow="ellipsis" style={composeTextStyle(type.h3)}>
                  {title}
                </views.Text>
                {subtitle != null && (
                  <views.Text
                    maxLines={1}
                    overflow="ellipsis"
                    color={colors.textMuted}
                    style={composeTextStyle(type.caption)}
                  >
                    {subtitle}
                  </views.Text>
                )}
              </views.Column>
            ) : null}
          </views.TopAppBar.Title>
          {onBack != null && (
            <views.TopAppBar.NavigationIcon>
              <views.IconButton
                onClick={onBack}
                modifiers={[composeModifiers().semantics({ contentDescription: 'Back' })]}
              >
                <GlyphView icon={backIcon} size={22} color={colors.text} />
              </views.IconButton>
            </views.TopAppBar.NavigationIcon>
          )}
          {actions != null && (
            <views.TopAppBar.Actions>
              <HostedContent>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>{actions}</View>
              </HostedContent>
            </views.TopAppBar.Actions>
          )}
        </views.TopAppBar>
      </MaterialHost>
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
  const { colors, type } = useFern();
  const views = composeViews();
  // Material 3's navigation bar (Expo UI, Compose; it pads for the navigation bar; items report tab role and
  // selection). The center action stays a Fern view (tap, long press, swipe shortcuts) between the two items.
  const tab = (item: BottomNavItem<T>): ReactNode => {
    const active = item.key === selected;
    return (
      <views.NavigationBarItem
        key={item.key}
        selected={active}
        onClick={() => onSelect(item.key)}
        colors={{
          selectedIconColor: colors.onPrimarySoft,
          selectedIndicatorColor: colors.primarySoft,
          selectedTextColor: colors.text,
          unselectedIconColor: colors.textMuted,
          unselectedTextColor: colors.textMuted,
        }}
      >
        <views.NavigationBarItem.Icon>
          <GlyphView icon={item.icon} size={22} color={active ? colors.onPrimarySoft : colors.textMuted} />
        </views.NavigationBarItem.Icon>
        <views.NavigationBarItem.Label>
          <views.Text style={composeTextStyle(type.caption)}>{item.label}</views.Text>
        </views.NavigationBarItem.Label>
      </views.NavigationBarItem>
    );
  };
  return (
    <MaterialHost matchContents={{ vertical: true }}>
      <views.NavigationBar containerColor={colors.surface}>
        {tab(items[0])}
        {centerAction && (
          <views.RNHostView matchContents>
            <GestureDetector gesture={swipe}>
              <View collapsable={false}>
                <CenterAction
                  icon={centerAction.icon}
                  label={centerAction.label}
                  onPress={centerAction.onPress}
                  onLongPress={centerAction.onLongPress}
                />
              </View>
            </GestureDetector>
          </views.RNHostView>
        )}
        {tab(items[1])}
      </views.NavigationBar>
    </MaterialHost>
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
