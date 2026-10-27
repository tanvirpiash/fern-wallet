/**
 * `react-native` for unit tests (aliased in vitest.config.mts). The real package is Flow + native modules and can't
 * load on Node. Components are host elements (see ./host); APIs are inert and return Android-like defaults
 * (`Platform.OS = 'android'`, a 411×891 dp @2.625x window, light scheme, `AppState` active). Covers what `src/` uses;
 * add members here when the app starts importing new ones. Spy with `vi.spyOn(Linking, 'openURL')` etc. in tests.
 */
import { createElement, Fragment, type ReactNode } from 'react';
import { host, subscription } from './host';

// RN defines requestIdleCallback as a global (Libraries/Core/setUpTimers); here it runs on the next macrotask.
globalThis.requestIdleCallback ??= (
  callback: (deadline: { didTimeout: boolean; timeRemaining: () => number }) => void,
) => setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 50 }), 0) as unknown as number;

export const View = host('View');
export const Text = host('Text');
export const TextInput = host('TextInput');
export const Image = host('Image');
export const ScrollView = host('ScrollView');
export const VirtualizedList = host('VirtualizedList');
export const Pressable = host('Pressable');
export const Modal = host('Modal');
export const Switch = host('Switch');
export const ActivityIndicator = host('ActivityIndicator');

type FlatListProps<T> = {
  data?: readonly T[] | null;
  renderItem?: (info: { item: T; index: number; separators: Record<string, () => void> }) => ReactNode;
  keyExtractor?: (item: T, index: number) => string;
  ListHeaderComponent?: ReactNode;
  ListFooterComponent?: ReactNode;
  [prop: string]: unknown;
};

/** Renders every item (no virtualization). */
export function FlatList<T>(props: FlatListProps<T>): ReactNode {
  const { data, renderItem, keyExtractor, ListHeaderComponent, ListFooterComponent, ...rest } = props;
  const separators = { highlight: () => {}, unhighlight: () => {}, updateProps: () => {} };
  const items = (data ?? []).map((item, index) =>
    createElement(
      Fragment,
      { key: keyExtractor?.(item, index) ?? String(index) },
      renderItem?.({ item, index, separators }),
    ),
  );
  return createElement('FlatList', rest, ListHeaderComponent, ...items, ListFooterComponent);
}

const windowMetrics = { width: 411, height: 891, scale: 2.625, fontScale: 1 };

export const Dimensions = {
  get: (_dim: 'window' | 'screen') => windowMetrics,
  addEventListener: (_type: 'change', _handler: unknown) => subscription(),
};

export const PixelRatio = {
  get: () => windowMetrics.scale,
  getFontScale: () => windowMetrics.fontScale,
  getPixelSizeForLayoutSize: (size: number) => Math.round(size * windowMetrics.scale),
  roundToNearestPixel: (size: number) => Math.round(size * windowMetrics.scale) / windowMetrics.scale,
};

export const Platform = {
  OS: 'android' as const,
  Version: 35,
  isTV: false,
  select: <T>(spec: { android?: T; native?: T; default?: T }): T | undefined =>
    spec.android ?? spec.native ?? spec.default,
};

const absoluteFill = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

export const StyleSheet = {
  create: <T>(styles: T): T => styles,
  flatten: (style: unknown): Record<string, unknown> =>
    Array.isArray(style)
      ? Object.assign({}, ...style.map((s) => StyleSheet.flatten(s)))
      : style && typeof style === 'object'
        ? { ...style }
        : {},
  compose: (a: unknown, b: unknown) => (a && b ? [a, b] : (a ?? b)),
  absoluteFill,
  absoluteFillObject: absoluteFill,
  hairlineWidth: 1 / windowMetrics.scale,
};

type AppStateStatus = 'active' | 'background' | 'inactive';
const appStateHandlers = new Map<string, Set<(state?: AppStateStatus) => void>>();

export const AppState = {
  currentState: 'active' as AppStateStatus,
  addEventListener: (type: string, handler: (state?: AppStateStatus) => void) => {
    const handlers = appStateHandlers.get(type) ?? new Set();
    appStateHandlers.set(type, handlers);
    handlers.add(handler);
    return { remove: () => handlers.delete(handler) };
  },
};

/**
 * Tests: emits an `AppState` event like the native module — `'change'` with the new state (also sets
 * `currentState`), Android's window `'focus'` / `'blur'` without one.
 */
export const appStateStub = {
  emit(type: 'change' | 'focus' | 'blur', state?: AppStateStatus): void {
    if (type === 'change' && state != null) AppState.currentState = state;
    for (const handler of appStateHandlers.get(type) ?? []) handler(state);
  },
};

const backHandlers: (() => boolean | null | undefined)[] = [];

export const BackHandler = {
  addEventListener: (_type: 'hardwareBackPress', handler: () => boolean | null | undefined) => {
    backHandlers.push(handler);
    return {
      remove: () => {
        const i = backHandlers.lastIndexOf(handler);
        if (i >= 0) backHandlers.splice(i, 1);
      },
    };
  },
  exitApp: () => {},
};

/** Tests: a hardware back press like the native module (newest handler first); `true` = a handler consumed it. */
export const backHandlerStub = {
  press(): boolean {
    for (const handler of backHandlers.toReversed()) if (handler()) return true;
    return false;
  },
};

export const Keyboard = {
  addListener: (_type: string, _handler: unknown) => subscription(),
  dismiss: () => {},
  isVisible: () => false,
  metrics: (): { height: number } | undefined => undefined,
};

export const Linking = {
  openURL: async (_url: string): Promise<true> => true,
  canOpenURL: async (_url: string) => true,
  getInitialURL: async (): Promise<string | null> => null,
  openSettings: async () => {},
  addEventListener: (_type: 'url', _handler: unknown) => subscription(),
};

export const Share = {
  share: async (_content: unknown, _options?: unknown) => ({ action: 'sharedAction' as const }),
  sharedAction: 'sharedAction' as const,
  dismissedAction: 'dismissedAction' as const,
};

export const ToastAndroid = {
  SHORT: 0,
  LONG: 1,
  show: (_message: string, _duration: number) => {},
};

export const PanResponder = {
  create: (_config: unknown) => ({ panHandlers: {} }),
};

export function useWindowDimensions() {
  return windowMetrics;
}

export function useColorScheme(): 'light' | 'dark' | null {
  return 'light';
}

export const Appearance = {
  getColorScheme: (): 'light' | 'dark' | null => 'light',
};

export default {
  ActivityIndicator,
  Appearance,
  AppState,
  BackHandler,
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  Linking,
  Modal,
  PanResponder,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  Share,
  VirtualizedList,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  ToastAndroid,
  View,
  useColorScheme,
  useWindowDimensions,
};
