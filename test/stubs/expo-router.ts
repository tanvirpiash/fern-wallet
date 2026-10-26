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

/** Tests: whether the screen counts as focused (`useIsFocused`; re-render to apply a change). */
export const focusStub = { focused: true };

export function useIsFocused(): boolean {
  return focusStub.focused;
}

/** The screen's navigation object: its opening transition has already ended (listeners hear it at once). */
export function useNavigation() {
  return {
    addListener: (type: string, listener: (e: { data: { closing: boolean } }) => void) => {
      if (type === 'transitionEnd') listener({ data: { closing: false } });
      return () => {};
    },
  };
}

export function useNavigationContainerRef(): { isReady(): boolean } {
  return { isReady: () => true };
}

export const Stack = passThrough('Stack');
