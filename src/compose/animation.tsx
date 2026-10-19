/**
 * androidx.compose.animation(.core) equivalents (JS-driven, frame-by-frame like Compose).
 *
 *   val alpha by animateFloatAsState(if (v) 1f else 0f, tween(200))
 *   -> const alpha = animateFloatAsState(v ? 1 : 0, { animationSpec: tween(200) }).value
 *   AnimatedVisibility(visible, enter = fadeIn(), exit = fadeOut()) { … }
 *   -> <AnimatedVisibility visible={visible} enter={fadeIn()} exit={fadeOut()}>…</AnimatedVisibility>
 *   Crossfade(targetState = s) { state -> … } -> <Crossfade targetState={s}>{(state) => …}</Crossfade>
 */
import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Color, lerpColor, type ComposeColor, type Dp } from './ui/graphics';
import { Modifier, ModifierImpl } from './ui/Modifier';
import { ModifiedView } from './ui/ModifiedView';
import type { State } from './runtime';

// ---------------------------------------------------------------- easing & specs

export type Easing = (t: number) => number;

function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-5) break;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    return sampleY(t);
  };
}

export const FastOutSlowInEasing = cubicBezier(0.4, 0, 0.2, 1);
export const LinearOutSlowInEasing = cubicBezier(0, 0, 0.2, 1);
export const FastOutLinearInEasing = cubicBezier(0.4, 0, 1, 1);
export const LinearEasing: Easing = (t) => t;
export const EaseInOut = cubicBezier(0.42, 0, 0.58, 1);
export function CubicBezierEasing(a: number, b: number, c: number, d: number): Easing {
  return cubicBezier(a, b, c, d);
}

export type AnimationSpec =
  | { kind: 'tween'; durationMillis: number; delayMillis: number; easing: Easing }
  | { kind: 'spring'; dampingRatio: number; stiffness: number }
  | { kind: 'snap'; delayMillis: number };

export function tween(durationMillis = 300, delayMillis = 0, easing: Easing = FastOutSlowInEasing): AnimationSpec {
  return { kind: 'tween', durationMillis, delayMillis, easing };
}

export const Spring = {
  DampingRatioHighBouncy: 0.2,
  DampingRatioMediumBouncy: 0.5,
  DampingRatioLowBouncy: 0.75,
  DampingRatioNoBouncy: 1,
  StiffnessHigh: 10_000,
  StiffnessMedium: 1500,
  StiffnessMediumLow: 400,
  StiffnessLow: 200,
  StiffnessVeryLow: 50,
};

export function spring(dampingRatio = Spring.DampingRatioNoBouncy, stiffness = Spring.StiffnessMedium): AnimationSpec {
  return { kind: 'spring', dampingRatio, stiffness };
}

export function snap(delayMillis = 0): AnimationSpec {
  return { kind: 'snap', delayMillis };
}

// ---------------------------------------------------------------- core animator

/** Animates `target` with `spec`, re-rendering every frame. Returns the current value. */
function useAnimatedNumber(target: number, spec: AnimationSpec, onFinished?: (v: number) => void): number {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);
  const velocityRef = useRef(0);
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;

  useEffect(() => {
    const from = valueRef.current;
    if (from === target) return;
    let raf = 0;
    let cancelled = false;
    const start = Date.now();

    const set = (v: number) => {
      valueRef.current = v;
      setValue(v);
    };

    if (spec.kind === 'snap') {
      const t = setTimeout(() => {
        set(target);
        finishedRef.current?.(target);
      }, spec.delayMillis);
      return () => clearTimeout(t);
    }

    if (spec.kind === 'tween') {
      const step = () => {
        if (cancelled) return;
        const elapsed = Date.now() - start - spec.delayMillis;
        const p = spec.durationMillis <= 0 ? 1 : Math.max(0, Math.min(1, elapsed / spec.durationMillis));
        set(from + (target - from) * spec.easing(p));
        if (p < 1) raf = requestAnimationFrame(step);
        else finishedRef.current?.(target);
      };
      raf = requestAnimationFrame(step);
    } else {
      // damped harmonic oscillator, unit mass
      const k = spec.stiffness;
      const c = 2 * spec.dampingRatio * Math.sqrt(k);
      let x = from - target;
      let v = velocityRef.current;
      let last = Date.now();
      const scale = Math.max(1e-3, Math.abs(from - target));
      const step = () => {
        if (cancelled) return;
        const now = Date.now();
        let dt = Math.min(0.064, (now - last) / 1000);
        last = now;
        while (dt > 0) {
          const h = Math.min(dt, 0.004);
          const a = -k * x - c * v;
          v += a * h;
          x += v * h;
          dt -= h;
        }
        velocityRef.current = v;
        if (Math.abs(x) / scale < 0.001 && Math.abs(v) / scale < 0.01) {
          velocityRef.current = 0;
          set(target);
          finishedRef.current?.(target);
          return;
        }
        set(target + x);
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return value;
}

export interface AnimateOptions {
  animationSpec?: AnimationSpec;
  visibilityThreshold?: number;
  label?: string;
  finishedListener?: (value: number) => void;
}

export function animateFloatAsState(targetValue: number, options: AnimateOptions = {}): State<number> {
  const v = useAnimatedNumber(targetValue, options.animationSpec ?? spring(), options.finishedListener);
  return { value: v };
}

export function animateDpAsState(targetValue: Dp, options: AnimateOptions = {}): State<Dp> {
  return animateFloatAsState(targetValue, options);
}

export function animateIntAsState(targetValue: number, options: AnimateOptions = {}): State<number> {
  const s = animateFloatAsState(targetValue, options);
  return { value: Math.round(s.value) };
}

export function animateColorAsState(
  targetValue: ComposeColor,
  options: { animationSpec?: AnimationSpec; label?: string; finishedListener?: (c: ComposeColor) => void } = {},
): State<ComposeColor> {
  // Each new target bumps a generation counter; the animated counter's fractional progress drives a lerp
  // from the color shown at that moment to the new target.
  const fromRef = useRef(targetValue);
  const toRef = useRef(targetValue);
  const shownRef = useRef(targetValue);
  const genRef = useRef(0);
  if (!toRef.current.equals(targetValue)) {
    fromRef.current = shownRef.current;
    toRef.current = targetValue;
    genRef.current += 1;
  }
  const p = useAnimatedNumber(genRef.current, options.animationSpec ?? spring());
  const fraction = Math.max(0, Math.min(1, 1 - (genRef.current - p)));
  const shown = fraction >= 1 ? toRef.current : lerpColor(fromRef.current, toRef.current, fraction);
  shownRef.current = shown;
  return { value: shown };
}

// ---------------------------------------------------------------- AnimatedVisibility

export interface EnterExit {
  readonly fade: boolean;
  readonly slideY?: (fullHeight: number) => number;
  readonly slideX?: (fullWidth: number) => number;
  readonly scale?: number;
  readonly expand: boolean;
  readonly spec: AnimationSpec;
  plus(other: EnterExit): EnterExit;
}

function enterExit(p: Partial<Omit<EnterExit, 'plus'>>): EnterExit {
  const self: EnterExit = {
    fade: p.fade ?? false,
    slideY: p.slideY,
    slideX: p.slideX,
    scale: p.scale,
    expand: p.expand ?? false,
    spec: p.spec ?? tween(300),
    plus(other: EnterExit): EnterExit {
      return enterExit({
        fade: self.fade || other.fade,
        slideY: self.slideY ?? other.slideY,
        slideX: self.slideX ?? other.slideX,
        scale: self.scale ?? other.scale,
        expand: self.expand || other.expand,
        spec: self.spec,
      });
    },
  };
  return self;
}

export type EnterTransition = EnterExit;
export type ExitTransition = EnterExit;

export const fadeIn = (p: { animationSpec?: AnimationSpec } = {}) => enterExit({ fade: true, spec: p.animationSpec });
export const fadeOut = (p: { animationSpec?: AnimationSpec } = {}) => enterExit({ fade: true, spec: p.animationSpec });
export const expandVertically = (p: { animationSpec?: AnimationSpec } = {}) =>
  enterExit({ expand: true, spec: p.animationSpec });
export const shrinkVertically = expandVertically;
export const expandHorizontally = expandVertically;
export const shrinkHorizontally = expandVertically;
export const expandIn = expandVertically;
export const shrinkOut = expandVertically;
export const scaleIn = (p: { initialScale?: number; animationSpec?: AnimationSpec } = {}) =>
  enterExit({ scale: p.initialScale ?? 0, spec: p.animationSpec });
export const scaleOut = (p: { targetScale?: number; animationSpec?: AnimationSpec } = {}) =>
  enterExit({ scale: p.targetScale ?? 0, spec: p.animationSpec });
export const slideInVertically = (
  p: { initialOffsetY?: (fullHeight: number) => number; animationSpec?: AnimationSpec } = {},
) => enterExit({ slideY: p.initialOffsetY ?? ((h) => -h / 2), spec: p.animationSpec });
export const slideOutVertically = (
  p: { targetOffsetY?: (fullHeight: number) => number; animationSpec?: AnimationSpec } = {},
) => enterExit({ slideY: p.targetOffsetY ?? ((h) => -h / 2), spec: p.animationSpec });
export const slideInHorizontally = (
  p: { initialOffsetX?: (fullWidth: number) => number; animationSpec?: AnimationSpec } = {},
) => enterExit({ slideX: p.initialOffsetX ?? ((w) => -w / 2), spec: p.animationSpec });
export const slideOutHorizontally = (
  p: { targetOffsetX?: (fullWidth: number) => number; animationSpec?: AnimationSpec } = {},
) => enterExit({ slideX: p.targetOffsetX ?? ((w) => -w / 2), spec: p.animationSpec });

export function AnimatedVisibility({
  visible,
  modifier = Modifier,
  enter = fadeIn().plus(expandVertically()),
  exit = fadeOut().plus(shrinkVertically()),
  children,
}: {
  visible: boolean;
  modifier?: ModifierImpl;
  enter?: EnterTransition;
  exit?: ExitTransition;
  children?: ReactNode;
}): ReactNode {
  const [mounted, setMounted] = useState(visible);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);
  const t = useAnimatedNumber(visible ? 1 : 0, (visible ? enter : exit).spec, (v) => {
    if (v === 0) setMounted(false);
  });
  if (!mounted && !visible) return null;
  const tr = visible ? enter : exit;
  const style: { -readonly [K in keyof ViewStyle]: ViewStyle[K] } = {};
  if (tr.fade) style.opacity = t;
  const transform: { translateX?: number; translateY?: number; scale?: number }[] = [];
  if (tr.slideY) transform.push({ translateY: (1 - t) * tr.slideY(size.h) });
  if (tr.slideX) transform.push({ translateX: (1 - t) * tr.slideX(size.w) });
  if (tr.scale != null) transform.push({ scale: tr.scale + (1 - tr.scale) * t });
  if (transform.length > 0) style.transform = transform as ViewStyle['transform'];
  if (tr.expand && size.h > 0 && t < 1) {
    style.height = size.h * t;
    style.overflow = 'hidden';
  }
  return (
    <ModifiedView modifier={modifier}>
      <View style={style}>
        <View
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
          }}
        >
          {children}
        </View>
      </View>
    </ModifiedView>
  );
}

export function Crossfade<T>({
  targetState,
  modifier = Modifier,
  animationSpec = tween(300),
  children,
}: {
  targetState: T;
  modifier?: ModifierImpl;
  animationSpec?: AnimationSpec;
  label?: string;
  children: (state: T) => ReactNode;
}): ReactNode {
  const [shown, setShown] = useState(targetState);
  const [phase, setPhase] = useState<'idle' | 'out' | 'in'>('idle');
  useEffect(() => {
    if (!Object.is(targetState, shown)) setPhase('out');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetState]);
  const half: AnimationSpec =
    animationSpec.kind === 'tween'
      ? { ...animationSpec, durationMillis: animationSpec.durationMillis / 2 }
      : animationSpec;
  const opacity = useAnimatedNumber(phase === 'out' ? 0 : 1, half, (v) => {
    if (v === 0) {
      setShown(targetState);
      setPhase('in');
    } else if (phase === 'in') setPhase('idle');
  });
  return (
    <ModifiedView modifier={modifier}>
      <View style={{ opacity }}>{children(shown)}</View>
    </ModifiedView>
  );
}

/** `AnimatedContent(targetState) { state -> }` */
export const AnimatedContent = Crossfade;

// ---------------------------------------------------------------- Modifier.animateContentSize()

declare module './ui/Modifier' {
  interface ModifierImpl {
    /** `animateContentSize()` — layout changes are applied immediately in this port. */
    animateContentSize(animationSpec?: AnimationSpec): ModifierImpl;
  }
}

ModifierImpl.prototype.animateContentSize = function animateContentSize(this: ModifierImpl): ModifierImpl {
  return this;
};

/** `Animatable(initial)` (used with `animateTo` inside effects) */
export { Color };
