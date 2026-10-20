/**
 * Expo Router helpers (user decision 2026-10-19: navigation fully on Expo Router; replaces the ported `Navigation`
 * back stack, `NavigationRoot` and `IvyNavGraph`).
 *
 * - Screens with arguments are `ParamRoute`s: `router.push(Routes.editTransaction.href({ … }))`; the route file reads
 *   them back with `Routes.editTransaction.useScreen()`. Arguments travel as URL params (`Param` codecs); values that
 *   can't (transaction lists) go through an in-memory payload store and the URL holds their id.
 * - Kotlin `resetBackStack(); navigateTo(X)` → `resetTo(href)`.
 * - Kotlin `nav.onBackPressed[screen] = { … }` → `useBackHandler(() => …)` in the screen (active while focused).
 * - Kotlin composes only the current screen, so returning to it re-runs its "on start": `RestartOnFocus`.
 */
import { type Href, router, useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { type ImmutableList, persistentListOf, toImmutableList } from '@ivy/kotlin/collections';

// ---------------------------------------------------------------- params

/** One screen argument ↔ one URL param (`undefined` = param omitted). */
export interface Param<T> {
  encode(value: T): string | undefined;
  decode(raw: string | undefined): T;
}

const payloads = new Map<string, unknown>();
let nextPayloadId = 1;
/** Payloads are only needed while their screen can still be (re)shown; keep the most recent ones. */
const MAX_PAYLOADS = 32;

function putPayload(value: unknown): string {
  const id = String(nextPayloadId++);
  payloads.set(id, value);
  if (payloads.size > MAX_PAYLOADS) payloads.delete(payloads.keys().next().value as string);
  return id;
}

export const P = {
  boolean: { encode: (v) => String(v), decode: (r) => r === 'true' } satisfies Param<boolean>,
  nullableBoolean: {
    encode: (v) => (v == null ? undefined : String(v)),
    decode: (r) => (r == null ? null : r === 'true'),
  } satisfies Param<boolean | null>,
  string: { encode: (v) => v, decode: (r) => r ?? '' } satisfies Param<string>,
  nullableString: { encode: (v) => v ?? undefined, decode: (r) => r ?? null } satisfies Param<string | null>,
  nullableNumber: {
    encode: (v) => (v == null ? undefined : String(v)),
    decode: (r) => (r == null || r === '' ? null : Number(r)),
  } satisfies Param<number | null>,
  enumOf<E extends string>(values: Record<string, E>): Param<E> {
    const all = new Set<string>(Object.values(values));
    return {
      encode: (v) => v,
      decode: (r) => {
        if (r == null || !all.has(r)) throw new Error(`Invalid route param: ${r}`);
        return r as E;
      },
    };
  },
  nullableEnumOf<E extends string>(values: Record<string, E>): Param<E | null> {
    const all = new Set<string>(Object.values(values));
    return { encode: (v) => v ?? undefined, decode: (r) => (r != null && all.has(r) ? (r as E) : null) };
  },
  stringList: {
    encode: (v) => (v.length === 0 ? undefined : v.join(',')),
    decode: (r) => (r == null || r === '' ? persistentListOf() : toImmutableList(r.split(','))),
  } satisfies Param<ImmutableList<string>>,
  /** A list that doesn't fit in a URL: passed by reference (in-memory), empty when the payload is gone. */
  payloadList<T>(): Param<ImmutableList<T>> {
    return {
      encode: (v) => (v.length === 0 ? undefined : putPayload(v)),
      decode: (r) =>
        r == null ? persistentListOf() : ((payloads.get(r) as ImmutableList<T> | undefined) ?? persistentListOf()),
    };
  },
} as const;

// ---------------------------------------------------------------- routes

export interface ParamRoute<S, In> {
  readonly pathname: string;
  /** The href to push / replace for these arguments (defaults filled in like the Kotlin data class). */
  href(input: In): Href;
  /** The route file's hook: the screen arguments, stable for the route's life. */
  useScreen(): S;
  /** URL params → arguments (exposed for tests). */
  decode(raw: Record<string, string | string[] | undefined>): S;
}

export function paramRoute<S extends object, In>(
  pathname: string,
  make: (input: In) => S,
  spec: { readonly [K in keyof S]-?: Param<S[K]> },
): ParamRoute<S, In> {
  const keys = Object.keys(spec) as (keyof S & string)[];
  const decode = (raw: Record<string, string | string[] | undefined>): S => {
    const out: Partial<S> = {};
    for (const k of keys) {
      const r = raw[k];
      out[k] = spec[k].decode(Array.isArray(r) ? r[0] : r);
    }
    return out as S;
  };
  return {
    pathname,
    href(input: In): Href {
      const screen = make(input);
      const params: Record<string, string> = {};
      for (const k of keys) {
        const v = spec[k].encode(screen[k]);
        if (v !== undefined) params[k] = v;
      }
      return { pathname, params } as Href;
    },
    useScreen(): S {
      const raw = useLocalSearchParams();
      const [screen] = useState(() => decode(raw));
      return screen;
    },
    decode,
  };
}

// ---------------------------------------------------------------- navigation

/** Kotlin `resetBackStack(); navigateTo(X)`: X becomes the only screen. */
export function resetTo(href: Href): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(href);
}

/**
 * Kotlin `nav.onBackPressed[screen] = { … }`: while the screen is focused, a hardware back press first asks `onBack`;
 * `true` = handled, `false` = Expo Router's default (pop, or leave the app at the root).
 */
export function useBackHandler(onBack: () => boolean): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => latest.current());
      return () => sub.remove();
    }, []),
  );
}

/**
 * Kotlin composes only the current screen: a screen covered by another one isn't composed until it's shown (Onboarding
 * under the Disclaimer, pushed right after it on the first start), and showing a screen again re-runs its "on start".
 * So `children` render only once the route is on top, and remount each time it's on top again after being covered.
 * NOTE(port): driven by `useIsFocused` (the navigator's focused-route context, current during render), not the focus
 * events: a screen covered before its first focus event was never restarted and its "on start" ran while frozen under
 * the cover (CI walk run 13: no onboarding login section after the disclaimer). `navigation.isFocused()` +
 * `addListener('state')` didn't work either (run 15: blank screen after the disclaimer; `isFocused()` is stale during
 * render and the state event doesn't re-render a frozen screen).
 */
export function RestartOnFocus({ children }: { children?: ReactNode }): ReactNode {
  const focused = useIsFocused();
  // -1 = not composed yet (covered since the first render)
  const [generation, setGeneration] = useState(focused ? 0 : -1);
  const covered = useRef(!focused);
  useEffect(() => {
    if (!focused) {
      covered.current = true;
    } else if (covered.current) {
      covered.current = false;
      setGeneration((g) => g + 1);
    }
  }, [focused]);
  return generation < 0 ? null : <RestartKey key={generation}>{children}</RestartKey>;
}

function RestartKey({ children }: { children?: ReactNode }): ReactNode {
  return children;
}
