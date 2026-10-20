/**
 * `react-native-reanimated` for unit tests (aliased in vitest.config.mts). No UI thread: animations jump to their
 * target value (`withTiming(v)` → `v`, completion callbacks fire immediately), `useAnimatedStyle(fn)` evaluates `fn`
 * on render, shared values are plain `{ value }` refs (with `get()` / `set()`) and layout animations are chainable
 * no-ops.
 */
import { useState, type ComponentType } from 'react';
import { host } from './host';

type AnimationCallback = (finished?: boolean) => void;

export function createAnimatedComponent<P>(component: ComponentType<P>): ComponentType<P> {
  return component;
}

const Animated = {
  View: host('Animated.View'),
  Text: host('Animated.Text'),
  ScrollView: host('Animated.ScrollView'),
  createAnimatedComponent,
};
export default Animated;

export type SharedValue<T> = { value: T; get(): T; set(value: T): void };

function sharedValue<T>(initial: T): SharedValue<T> {
  const shared: SharedValue<T> = {
    value: initial,
    get: () => shared.value,
    set: (value: T) => {
      shared.value = value;
    },
  };
  return shared;
}

export function useSharedValue<T>(initial: T): SharedValue<T> {
  return useState(() => sharedValue(initial))[0];
}

export function useAnimatedStyle<T>(updater: () => T, _deps?: readonly unknown[]): T {
  return updater();
}

export function withTiming<T>(toValue: T, _config?: unknown, callback?: AnimationCallback): T {
  callback?.(true);
  return toValue;
}

export function withSpring<T>(toValue: T, _config?: unknown, callback?: AnimationCallback): T {
  callback?.(true);
  return toValue;
}

export function withSequence<T>(...animations: T[]): T {
  return animations[animations.length - 1] as T;
}

export function withRepeat<T>(
  animation: T,
  _numberOfReps?: number,
  _reverse?: boolean,
  callback?: AnimationCallback,
): T {
  callback?.(true);
  return animation;
}

/** Linear interpolation; extrapolates past the ends like `Extrapolation.EXTEND` (reanimated's default). */
export function interpolate(value: number, input: readonly number[], output: readonly number[]): number {
  let i = 1;
  while (i < input.length - 1 && value > input[i]!) i++;
  const [x0, x1, y0, y1] = [input[i - 1]!, input[i]!, output[i - 1]!, output[i]!];
  return x1 === x0 ? y0 : y0 + ((value - x0) * (y1 - y0)) / (x1 - x0);
}

/** Picks the output color of the nearest input stop (no color blending). */
export function interpolateColor<T>(value: number, input: readonly number[], output: readonly T[]): T {
  let best = 0;
  input.forEach((x, i) => {
    if (Math.abs(value - x) < Math.abs(value - input[best]!)) best = i;
  });
  return output[best]!;
}

type EasingFn = (t: number) => number;
export const Easing = {
  linear: ((t) => t) as EasingFn,
  ease: ((t) => t) as EasingFn,
  quad: ((t) => t * t) as EasingFn,
  cubic: ((t) => t * t * t) as EasingFn,
  bezier:
    (_x1: number, _y1: number, _x2: number, _y2: number): EasingFn =>
    (t) =>
      t,
  in: (easing: EasingFn): EasingFn => easing,
  out:
    (easing: EasingFn): EasingFn =>
    (t) =>
      1 - easing(1 - t),
  inOut:
    (easing: EasingFn): EasingFn =>
    (t) =>
      t < 0.5 ? easing(t * 2) / 2 : 1 - easing((1 - t) * 2) / 2,
};

/** Entering/exiting/layout animation builder: every modifier (`.duration(…)`, `.springify()`, …) returns itself. */
function layoutAnimation(name: string): object {
  const builder: object = new Proxy(
    { name },
    { get: (target, prop) => (prop in target ? target[prop as keyof typeof target] : () => builder) },
  );
  return builder;
}

export const FadeIn = layoutAnimation('FadeIn');
export const FadeInDown = layoutAnimation('FadeInDown');
export const LinearTransition = layoutAnimation('LinearTransition');
