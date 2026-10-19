/**
 * Fern screen chrome: Screen, TopBar, BottomNav, PeriodSelector.
 *
 *   <Screen topBar={<TopBar title="Budgets" onBack={() => nav.back()} />} scroll>
 *     …content…
 *   </Screen>
 */
import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fab, IconButton } from './actions';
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
  const bottom = (insetBottom ?? !footer) ? insets.bottom : 0;
  const pad: ViewStyle = { paddingHorizontal: padded ? space.gutter : 0 };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {topBar ?? <View style={{ height: insets.top }} />}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[pad, { paddingBottom: bottom + (fab ? 96 : space.xxl) }, contentStyle]}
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
            paddingBottom: insets.bottom + space.m,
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
        style={{ height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.s, gap: space.xs }}
      >
        {onBack ? <IconButton icon={backIcon} label="Back" onPress={onBack} /> : <View style={{ width: space.m }} />}
        <View style={{ flex: 1, paddingHorizontal: space.xs }}>
          {content}
          {content == null && !large && title != null && (
            <FText variant="h3" numberOfLines={1}>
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
          <FText variant="h1">{title}</FText>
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

/** Bottom tab bar with a raised center action (Main screen: Home · + · Accounts). */
export function BottomNav<T extends string>({
  items,
  selected,
  onSelect,
  centerAction,
}: {
  items: readonly [BottomNavItem<T>, BottomNavItem<T>];
  selected: T;
  onSelect: (key: T) => void;
  centerAction?: { icon: FernIcon; label: string; onPress: () => void; onLongPress?: () => void };
}): ReactNode {
  const { colors, space } = useFern();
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
        style={{ flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 4 }}
      >
        <View
          style={{
            width: 56,
            height: 30,
            borderRadius: 15,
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
        <View style={{ width: 84, alignItems: 'center' }}>
          <Fab
            icon={centerAction.icon}
            label={centerAction.label}
            onPress={centerAction.onPress}
            style={{ marginTop: -28 }}
          />
        </View>
      )}
      {tab(items[1])}
    </View>
  );
}

// ---------------------------------------------------------------- PeriodSelector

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
  const { colors, radius, space } = useFern();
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
      {showArrows && <IconButton icon={Icons.ChevronLeft} label="Previous period" onPress={onPrevious} size={36} />}
      <Tappable
        onPress={onPress}
        disabled={!onPress}
        scale={false}
        accessibilityLabel={`Period ${label}`}
        style={{
          paddingHorizontal: space.m,
          height: 36,
          borderRadius: radius.pill,
          justifyContent: 'center',
          minWidth: 120,
        }}
      >
        <FText variant="label" align="center" numberOfLines={1}>
          {label}
        </FText>
      </Tappable>
      {showArrows && <IconButton icon={Icons.ChevronRight} label="Next period" onPress={onNext} size={36} />}
    </View>
  );
}
