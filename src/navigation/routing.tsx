/**
 * Expo Router helpers (user decision 2026-10-19: navigation fully on Expo Router; replaces the ported `Navigation`
 * back stack, `NavigationRoot` and the nav graph).
 *
 * - Screens with arguments are `ParamRoute`s: `router.push(Routes.editTransaction.href({ … }))`; the route file reads
 *   them back with `Routes.editTransaction.useScreen()`. Arguments travel as URL params (`Param` codecs); values that
 *   can't (transaction lists) go through an in-memory payload store and the URL holds their id.
 * - Kotlin `resetBackStack(); navigateTo(X)` → `resetTo(href)`.
 * - Kotlin `nav.onBackPressed[screen] = { … }` → `useBackHandler(() => …)` in the screen (active while focused).
 */
import {
  type Href,
  type NativeStackNavigationProp,
  router,
  useFocusEffect,
  useLocalSearchParams,
  useNavigation,
} from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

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
    decode: (r) => (r == null || r === '' ? [] : r.split(',')),
  } satisfies Param<readonly string[]>,
  /** A list that doesn't fit in a URL: passed by reference (in-memory), empty when the payload is gone. */
  payloadList<T>(): Param<readonly T[]> {
    return {
      encode: (v) => (v.length === 0 ? undefined : putPayload(v)),
      decode: (r) => (r == null ? [] : ((payloads.get(r) as readonly T[] | undefined) ?? [])),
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
 * For work that ends by leaving the screen (a delete, then `router.back()`): while it runs, hardware back is ignored,
 * so a back press meanwhile doesn't pop this screen and the work's own `router.back()` the one below it too.
 *
 *   const holdBack = useHoldBack();
 *   await holdBack(deleteAccount(id));
 *   router.back();
 */
/**
 * Runs `onOpened` once, when the screen's opening slide has finished (later `transitionEnd`s, e.g. a screen above it
 * closing, are ignored). For work that would compete with the slide, like opening a sheet's window.
 */
export function useAfterOpenTransition(onOpened: () => void): void {
  const navigation = useNavigation<NativeStackNavigationProp<Record<string, object | undefined>>>();
  const latest = useRef(onOpened);
  useEffect(() => {
    latest.current = onOpened;
  });
  useEffect(() => {
    let done = false;
    return navigation.addListener('transitionEnd', (e) => {
      if (done || e.data.closing) return;
      done = true;
      latest.current();
    });
  }, [navigation]);
}

export function useHoldBack(): <T>(work: Promise<T>) => Promise<T> {
  const running = useRef(0);
  useBackHandler(() => running.current > 0);
  return (work) => {
    running.current++;
    return work.finally(() => {
      running.current--;
    });
  };
}
