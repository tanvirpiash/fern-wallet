/**
 * `expo-router` for unit tests (aliased in vitest.config.mts). The imperative `router` keeps an in-memory stack and
 * records every call, so tests can assert navigation: `import { routerStub } from 'expo-router'`.
 */
import { useEffect } from 'react';
import { passThrough } from './host';

type Href = string | { pathname: string; params?: Record<string, string> };

const hrefString = (h: Href): string =>
  typeof h === 'string' ? h : `${h.pathname}${h.params ? `?${new URLSearchParams(h.params).toString()}` : ''}`;

export const routerStub = {
  stack: ['/'] as string[],
  calls: [] as string[],
  reset(): void {
    routerStub.stack = ['/'];
    routerStub.calls = [];
  },
};

export const router = {
  push(h: Href): void {
    routerStub.calls.push(`push ${hrefString(h)}`);
    routerStub.stack.push(hrefString(h));
  },
  navigate(h: Href): void {
    routerStub.calls.push(`navigate ${hrefString(h)}`);
    routerStub.stack.push(hrefString(h));
  },
  replace(h: Href): void {
    routerStub.calls.push(`replace ${hrefString(h)}`);
    routerStub.stack[routerStub.stack.length - 1] = hrefString(h);
  },
  back(): void {
    routerStub.calls.push('back');
    if (routerStub.stack.length > 1) routerStub.stack.pop();
  },
  dismissAll(): void {
    routerStub.calls.push('dismissAll');
    routerStub.stack.length = 1;
  },
  canGoBack: (): boolean => routerStub.stack.length > 1,
  canDismiss: (): boolean => routerStub.stack.length > 1,
};

export function useRouter(): typeof router {
  return router;
}

export function useLocalSearchParams<T>(): T {
  return {} as T;
}

/** Runs like a mount effect (a test tree is always focused). */
export function useFocusEffect(effect: () => void | (() => void)): void {
  useEffect(effect, [effect]);
}

/** The route of a test tree: focused unless a test covers it (`navigationStub.setFocused(false)`). */
export const navigationStub = {
  focused: true,
  listeners: new Set<() => void>(),
  isFocused(): boolean {
    return navigationStub.focused;
  },
  /** Only the navigator `state` event is modeled. */
  addListener(_event: 'state', cb: () => void): () => void {
    navigationStub.listeners.add(cb);
    return () => navigationStub.listeners.delete(cb);
  },
  setFocused(focused: boolean): void {
    navigationStub.focused = focused;
    for (const cb of navigationStub.listeners) cb();
  },
};

export function useNavigation(): typeof navigationStub {
  return navigationStub;
}

export function useNavigationContainerRef(): { isReady(): boolean } {
  return { isReady: () => true };
}

export const Stack = passThrough('Stack');
