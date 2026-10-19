/**
 * Resolves a `Modifier` chain into nested React Native views, following Compose's ordering semantics.
 *
 * Each "layer" is one RN view with three phases, like a CSS box:
 *   phase 0 (outer)  — `padding` before anything else becomes *margin*
 *   phase 1 (box)    — size / fill / background / clip / border / click / transforms
 *   phase 2 (inner)  — `padding` after a box element becomes *padding*
 * Any box element arriving after phase 2 (e.g. `.padding(8).background(c)` after a background) opens a
 * nested layer. Parent-data (`weight`, `align`, `zIndex`) applies to the outermost layer.
 */
import React, { createContext, use, useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  PanResponder,
  PixelRatio,
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path as SvgPath, Rect as SvgRect, Text as SvgText } from 'react-native-svg';
import { DrawScope, Fill, type DrawOp } from './DrawScope';
import { IntSize, Size } from './graphics';
import type { LayoutCoordinates, ModifierElement, ModifierImpl, PointerInputScope, ScrollStateLike } from './Modifier';

// ---------------------------------------------------------------- parent kind & insets contexts

export type ParentKind = 'column' | 'row' | 'box' | 'lazyColumn' | 'lazyRow' | 'none';

export const ParentKindContext = createContext<ParentKind>('none');

/** IME (keyboard) bottom inset in dp, provided at the app root. */
export const ImeInsetContext = createContext<number>(0);

// ---------------------------------------------------------------- layer model

/** RN 0.88 style types are readonly; layers are built with a mutable copy. */
export type MutableViewStyle = { -readonly [K in keyof ViewStyle]: ViewStyle[K] };
type TransformItem = Exclude<NonNullable<ViewStyle['transform']>, string>[number];

interface Layer {
  style: MutableViewStyle;
  phase: 0 | 1 | 2;
  hasBg: boolean;
  hasClip: boolean;
  hasBorder: boolean;
  click?: Extract<ModifierElement, { t: 'clickable' }>;
  consumeClicks?: boolean;
  scroll?: Extract<ModifierElement, { t: 'scroll' }>;
  transforms: TransformItem[];
  overlays: ((key: number) => ReactNode)[];
  underlays: ((key: number) => ReactNode)[];
  sizeCbs: ((s: IntSize) => void)[];
  globalCbs: ((c: LayoutCoordinates) => void)[];
  pointer: Extract<ModifierElement, { t: 'pointerInput' }>[];
  testID?: string;
  definiteHeight: boolean;
}

function newLayer(definiteHeight = false): Layer {
  return {
    style: {},
    phase: 0,
    hasBg: false,
    hasClip: false,
    hasBorder: false,
    transforms: [],
    overlays: [],
    underlays: [],
    sizeCbs: [],
    globalCbs: [],
    pointer: [],
    definiteHeight,
  };
}

interface Env {
  parentKind: ParentKind;
  insets: { top: number; bottom: number; left: number; right: number };
  ime: () => number;
}

function addSpacing(style: MutableViewStyle, prefix: 'margin' | 'padding', s: number, t: number, e: number, b: number) {
  const st = style as Record<string, number | undefined>;
  st[`${prefix}Left`] = (st[`${prefix}Left`] ?? 0) + s;
  st[`${prefix}Top`] = (st[`${prefix}Top`] ?? 0) + t;
  st[`${prefix}Right`] = (st[`${prefix}Right`] ?? 0) + e;
  st[`${prefix}Bottom`] = (st[`${prefix}Bottom`] ?? 0) + b;
}

const BOX_ELEMENTS = new Set<ModifierElement['t']>([
  'size',
  'sizeIn',
  'fillMaxWidth',
  'fillMaxHeight',
  'wrapContent',
  'aspectRatio',
  'background',
  'border',
  'clip',
  'shadow',
  'alpha',
  'rotate',
  'scale',
  'offset',
  'graphicsLayer',
  'clickable',
  'consumeClicks',
  'drawBehind',
  'drawWithContent',
  'pointerInput',
  'overlay',
]);

/** @internal exported for tests */
export function resolveLayers(modifier: ModifierImpl, env: Env): { layers: Layer[]; outer: MutableViewStyle } {
  const layers: Layer[] = [newLayer()];
  const outer: MutableViewStyle = {};
  let cur = layers[0];

  const push = () => {
    const l = newLayer(cur.definiteHeight || cur.style.height != null || cur.style.flexGrow != null);
    layers.push(l);
    cur = l;
  };

  const kindOf = (layer: Layer): ParentKind => (layer === layers[0] ? env.parentKind : 'column');

  for (const el of modifier.elements) {
    if (BOX_ELEMENTS.has(el.t)) {
      const conflict =
        cur.phase === 2 ||
        (el.t === 'background' && (cur.hasBg || cur.hasClip)) ||
        (el.t === 'clip' && cur.hasBg) ||
        (el.t === 'border' && cur.hasBorder) ||
        (el.t === 'clickable' && (cur.click != null || cur.consumeClicks)) ||
        cur.scroll != null;
      if (conflict) push();
      cur.phase = 1;
    }

    switch (el.t) {
      case 'padding':
        addSpacing(cur.style, cur.phase === 0 ? 'margin' : 'padding', el.start, el.top, el.end, el.bottom);
        if (cur.phase === 1) cur.phase = 2;
        break;

      case 'insetsPadding': {
        const i = env.insets;
        let top = 0;
        let bottom = 0;
        let left = 0;
        let right = 0;
        switch (el.kind) {
          case 'statusBars':
            top = i.top;
            break;
          case 'navigationBars':
            bottom = i.bottom;
            left = i.left;
            right = i.right;
            break;
          case 'systemBars':
          case 'safeDrawing':
          case 'displayCutout':
            top = i.top;
            bottom = i.bottom;
            left = i.left;
            right = i.right;
            break;
          case 'ime':
            bottom = env.ime();
            break;
        }
        if (el.sides) {
          if (!el.sides.includes('top')) top = 0;
          if (!el.sides.includes('bottom')) bottom = 0;
          if (!el.sides.includes('start')) left = 0;
          if (!el.sides.includes('end')) right = 0;
        }
        addSpacing(cur.style, cur.phase === 0 ? 'margin' : 'padding', left, top, right, bottom);
        if (cur.phase === 1) cur.phase = 2;
        break;
      }

      case 'size':
        if (el.width != null && !Number.isNaN(el.width)) cur.style.width = el.width;
        if (el.height != null && !Number.isNaN(el.height)) {
          cur.style.height = el.height;
          cur.definiteHeight = true;
        }
        break;

      case 'sizeIn':
        if (el.minWidth != null && !Number.isNaN(el.minWidth)) cur.style.minWidth = el.minWidth;
        if (el.minHeight != null && !Number.isNaN(el.minHeight)) cur.style.minHeight = el.minHeight;
        if (el.maxWidth != null && Number.isFinite(el.maxWidth)) cur.style.maxWidth = el.maxWidth;
        if (el.maxHeight != null && Number.isFinite(el.maxHeight)) cur.style.maxHeight = el.maxHeight;
        break;

      case 'fillMaxWidth': {
        const k = kindOf(cur);
        if (el.fraction < 1) cur.style.width = `${el.fraction * 100}%`;
        else if (k === 'row' || k === 'lazyRow') {
          cur.style.flexGrow = 1;
          cur.style.flexShrink = 1;
        } else cur.style.alignSelf = 'stretch';
        break;
      }

      case 'fillMaxHeight': {
        const k = kindOf(cur);
        if (el.fraction < 1) cur.style.height = `${el.fraction * 100}%`;
        else if (k === 'row' || k === 'lazyRow') cur.style.alignSelf = 'stretch';
        else if (k !== 'lazyColumn') {
          cur.style.flexGrow = 1;
          cur.style.flexShrink = 1;
        }
        cur.definiteHeight = true;
        break;
      }

      case 'wrapContent':
        if (el.axis !== 'height') cur.style.alignSelf = el.align?.horizontalFlex ?? 'center';
        break;

      case 'aspectRatio':
        cur.style.aspectRatio = el.ratio;
        break;

      case 'weight': {
        const target = layers[0];
        target.style.flexGrow = el.weight;
        target.style.flexShrink = 1;
        target.style.flexBasis = 0;
        if (env.parentKind === 'column') target.definiteHeight = true;
        break;
      }

      case 'align': {
        const target = layers[0];
        if (env.parentKind === 'column' || env.parentKind === 'lazyColumn') {
          const a = el.alignment.horizontalFlex;
          if (a) target.style.alignSelf = a;
        } else if (env.parentKind === 'row' || env.parentKind === 'lazyRow') {
          const a = el.alignment.verticalFlex;
          if (a) target.style.alignSelf = a;
        }
        // Box alignment is applied by the Box wrapper.
        break;
      }

      case 'matchParentSize':
        cur.style.position = 'absolute';
        cur.style.top = 0;
        cur.style.left = 0;
        cur.style.right = 0;
        cur.style.bottom = 0;
        break;

      case 'background': {
        cur.hasBg = true;
        if (el.brush) cur.style.backgroundImage = el.brush.toCss();
        else if (el.color) cur.style.backgroundColor = el.color.toRN();
        if (el.shape && !cur.hasClip) Object.assign(cur.style, el.shape.toRadiusStyle());
        if (el.alpha != null && el.alpha < 1) {
          // brush alpha: approximate by an underlay with opacity
          const bgStyle: MutableViewStyle = {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            opacity: el.alpha,
            backgroundImage: cur.style.backgroundImage,
            backgroundColor: cur.style.backgroundColor,
            ...(el.shape ? el.shape.toRadiusStyle() : {}),
          };
          delete cur.style.backgroundImage;
          delete cur.style.backgroundColor;
          cur.underlays.push((key) => <View key={key} pointerEvents="none" style={bgStyle} />);
        }
        break;
      }

      case 'border': {
        cur.hasBorder = true;
        const radius = el.shape ? el.shape.toRadiusStyle() : radiusOf(cur.style);
        const color = (el.color ?? el.brush?.fallbackColor)?.toRN() ?? 'transparent';
        const borderStyle: ViewStyle = {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderWidth: el.width,
          borderColor: color,
          ...radius,
        };
        cur.overlays.push((key) => <View key={key} pointerEvents="none" style={borderStyle} />);
        break;
      }

      case 'clip':
        cur.hasClip = true;
        Object.assign(cur.style, el.shape.toRadiusStyle());
        cur.style.overflow = 'hidden';
        break;

      case 'shadow':
        if (el.elevation > 0) {
          const e = el.elevation;
          const c = el.color?.toRN() ?? 'rgba(0, 0, 0, 0.3)';
          cur.style.boxShadow = `0px ${Math.round(e * 0.5)}px ${Math.round(e * 1.2)}px ${c}`;
        }
        if (el.shape) Object.assign(cur.style, el.shape.toRadiusStyle());
        if (el.clip) {
          cur.hasClip = true;
          cur.style.overflow = 'hidden';
        }
        break;

      case 'alpha':
        cur.style.opacity = (cur.style.opacity ?? 1) * el.alpha;
        break;

      case 'rotate':
        cur.transforms.push({ rotate: `${el.degrees}deg` });
        break;

      case 'scale':
        cur.transforms.push({ scaleX: el.scaleX }, { scaleY: el.scaleY });
        break;

      case 'offset':
        cur.transforms.push({ translateX: el.x }, { translateY: el.y });
        break;

      case 'graphicsLayer': {
        const g = el.spec;
        if (g.alpha != null) cur.style.opacity = (cur.style.opacity ?? 1) * g.alpha;
        const d = PixelRatio.get();
        if (g.translationX) cur.transforms.push({ translateX: g.translationX / d });
        if (g.translationY) cur.transforms.push({ translateY: g.translationY / d });
        if (g.rotationZ) cur.transforms.push({ rotate: `${g.rotationZ}deg` });
        if (g.scaleX != null) cur.transforms.push({ scaleX: g.scaleX });
        if (g.scaleY != null) cur.transforms.push({ scaleY: g.scaleY });
        if (g.clip && g.shape) {
          Object.assign(cur.style, g.shape.toRadiusStyle());
          cur.style.overflow = 'hidden';
        }
        break;
      }

      case 'zIndex':
        outer.zIndex = el.zIndex;
        break;

      case 'clickable':
        cur.click = el;
        break;

      case 'consumeClicks':
        cur.consumeClicks = true;
        break;

      case 'scroll':
        cur.scroll = el;
        push();
        break;

      case 'onSizeChanged':
        cur.sizeCbs.push(el.cb);
        break;

      case 'onGloballyPositioned':
        cur.globalCbs.push(el.cb);
        break;

      case 'testTag':
        cur.testID = el.tag;
        break;

      case 'pointerInput':
        cur.pointer.push(el);
        break;

      case 'drawBehind': {
        const draw = el.draw;
        cur.underlays.push((key) => <DrawLayer key={key} draw={draw} />);
        break;
      }

      case 'drawWithContent':
      case 'overlay': {
        if (el.t === 'overlay') {
          const render = el.render;
          cur.overlays.push((key) => <React.Fragment key={key}>{render()}</React.Fragment>);
        } else {
          const draw = el.draw;
          cur.overlays.push((key) => <DrawLayer key={key} draw={draw} />);
        }
        break;
      }

      case 'focusRequester':
      case 'onFocusChanged':
        // consumed by text fields
        break;
    }
  }

  if (outer.zIndex != null) layers[0].style.zIndex = outer.zIndex;
  return { layers, outer };
}

function radiusOf(style: MutableViewStyle): ViewStyle {
  return {
    borderTopLeftRadius: style.borderTopLeftRadius,
    borderTopRightRadius: style.borderTopRightRadius,
    borderBottomLeftRadius: style.borderBottomLeftRadius,
    borderBottomRightRadius: style.borderBottomRightRadius,
  };
}

// ---------------------------------------------------------------- rendering

export interface ModifiedViewProps {
  modifier?: ModifierImpl;
  /** layout style of the content container (flexDirection, alignItems, …) */
  contentStyle?: ViewStyle;
  /** parent kind exposed to the children */
  childKind?: ParentKind;
  /**
   * Render a leaf (Text, TextInput, FlatList, Image) inside the innermost layer instead of `children`.
   * Receives the style the leaf should merge.
   */
  leaf?: (leafStyle: ViewStyle) => ReactNode;
  children?: ReactNode;
}

export function ModifiedView({
  modifier,
  contentStyle,
  childKind = 'column',
  leaf,
  children,
}: ModifiedViewProps): ReactNode {
  const parentKind = use(ParentKindContext);
  const insets = useSafeAreaInsets();
  const imeCtx = ImeInsetContext;
  // `use` may be called conditionally (React 19); only subscribe to IME changes when needed.
  const needsIme = modifier?.elements.some((e) => e.t === 'insetsPadding' && e.kind === 'ime') ?? false;
  const ime = needsIme ? use(imeCtx) : 0;

  const elements = modifier?.elements;
  const resolved = useMemo(
    () => (elements && elements.length > 0 ? resolveLayers(modifier!, { parentKind, insets, ime: () => ime }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [elements, parentKind, insets.top, insets.bottom, insets.left, insets.right, ime],
  );

  const content = leaf ? leaf({}) : children;

  if (!resolved) {
    if (leaf) return content;
    return (
      <View style={contentStyle}>
        <ParentKindContext value={childKind}>{children}</ParentKindContext>
      </View>
    );
  }

  return (
    <LayerChain
      layers={resolved.layers}
      index={0}
      contentStyle={contentStyle}
      childKind={childKind}
      isLeaf={!!leaf}
      content={content}
    />
  );
}

function LayerChain({
  layers,
  index,
  contentStyle,
  childKind,
  isLeaf,
  content,
}: {
  layers: Layer[];
  index: number;
  contentStyle?: ViewStyle;
  childKind: ParentKind;
  isLeaf: boolean;
  content: ReactNode;
}): ReactNode {
  const layer = layers[index];
  const isInnermost = index === layers.length - 1;

  let inner: ReactNode;
  if (isInnermost) {
    inner = isLeaf ? content : <ParentKindContext value={childKind}>{content}</ParentKindContext>;
  } else {
    inner = (
      <LayerChain
        layers={layers}
        index={index + 1}
        contentStyle={contentStyle}
        childKind={childKind}
        isLeaf={isLeaf}
        content={content}
      />
    );
  }

  const style: MutableViewStyle = { ...layer.style };
  if (layer.transforms.length > 0) style.transform = layer.transforms;
  if (index > 0 && layer.definiteHeight && style.height == null) {
    style.flexGrow = style.flexGrow ?? 1;
  }
  if (isInnermost && !isLeaf && contentStyle && !layer.scroll) Object.assign(style, contentStyle);

  return (
    <LayerView layer={layer} style={style} contentStyle={isInnermost && !isLeaf ? contentStyle : undefined}>
      {inner}
    </LayerView>
  );
}

function LayerView({
  layer,
  style,
  contentStyle,
  children,
}: {
  layer: Layer;
  style: ViewStyle;
  contentStyle?: ViewStyle;
  children: ReactNode;
}): ReactNode {
  const lastSize = useRef<{ w: number; h: number } | null>(null);
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  const pan = usePointerInput(layer.pointer);

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      const d = PixelRatio.get();
      if (layer.sizeCbs.length > 0) {
        const prev = lastSize.current;
        if (!prev || prev.w !== width || prev.h !== height) {
          lastSize.current = { w: width, h: height };
          const s = new IntSize(Math.round(width * d), Math.round(height * d));
          layer.sizeCbs.forEach((cb) => cb(s));
        }
      }
      if (layer.globalCbs.length > 0) {
        const parentX = e.nativeEvent.layout.x;
        const parentY = e.nativeEvent.layout.y;
        viewRef.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
          const coords: LayoutCoordinates = {
            size: new IntSize(Math.round(w * d), Math.round(h * d)),
            positionInRoot: () => ({ x: x * d, y: y * d }),
            positionInWindow: () => ({ x: x * d, y: y * d }),
            positionInParent: () => ({ x: parentX * d, y: parentY * d }),
          };
          layer.globalCbs.forEach((cb) => cb(coords));
        });
      }
    },
    [layer],
  );

  const needsLayout = layer.sizeCbs.length > 0 || layer.globalCbs.length > 0;
  const decorated = (
    <>
      {layer.underlays.map((u, i) => u(i))}
      {children}
      {layer.overlays.map((o, i) => o(1000 + i))}
    </>
  );

  if (layer.scroll) {
    const sc = layer.scroll;
    return (
      <ScrollView
        ref={(r) => sc.state.attach(r)}
        horizontal={sc.axis === 'horizontal'}
        scrollEnabled={sc.enabled}
        style={style}
        contentContainerStyle={contentStyle}
        testID={layer.testID}
        onLayout={needsLayout ? onLayout : undefined}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
          const n = e.nativeEvent;
          const d = PixelRatio.get();
          if (sc.axis === 'vertical') {
            sc.state.onScroll(
              n.contentOffset.y * d,
              Math.max(0, n.contentSize.height - n.layoutMeasurement.height) * d,
            );
          } else {
            sc.state.onScroll(n.contentOffset.x * d, Math.max(0, n.contentSize.width - n.layoutMeasurement.width) * d);
          }
        }}
      >
        {decorated}
      </ScrollView>
    );
  }

  if (layer.click || layer.consumeClicks) {
    const click = layer.click;
    const enabled = click ? click.enabled : true;
    return (
      <Pressable
        ref={viewRef}
        style={style}
        testID={layer.testID}
        disabled={!enabled}
        onLayout={needsLayout ? onLayout : undefined}
        onPress={click ? makeOnPress(click) : () => undefined}
        onLongPress={click?.onLongClick}
        android_ripple={
          click && click.indication ? { color: 'rgba(127, 127, 127, 0.25)', foreground: true } : undefined
        }
        {...pan}
      >
        {decorated}
      </Pressable>
    );
  }

  return (
    <View ref={viewRef} style={style} testID={layer.testID} onLayout={needsLayout ? onLayout : undefined} {...pan}>
      {decorated}
    </View>
  );
}

function makeOnPress(click: Extract<ModifierElement, { t: 'clickable' }>): (e: GestureResponderEvent) => void {
  if (!click.onDoubleClick) return () => click.onClick();
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    const now = Date.now();
    if (now - last < 300 && timer) {
      clearTimeout(timer);
      timer = null;
      click.onDoubleClick?.();
    } else {
      timer = setTimeout(() => {
        timer = null;
        click.onClick();
      }, 300);
    }
    last = now;
  };
}

// ---------------------------------------------------------------- pointerInput

function usePointerInput(pointer: Extract<ModifierElement, { t: 'pointerInput' }>[]): Record<string, unknown> {
  const handlersRef = useRef<{
    tap?: Parameters<PointerInputScope['detectTapGestures']>[0];
    h?: Parameters<PointerInputScope['detectHorizontalDragGestures']>[0];
    v?: Parameters<PointerInputScope['detectVerticalDragGestures']>[0];
    drag?: Parameters<PointerInputScope['detectDragGestures']>[0];
  }>({});

  // re-run the pointerInput blocks each render (keys are honored by the latest handlers anyway)
  const h: typeof handlersRef.current = {};
  for (const p of pointer) {
    p.block({
      detectTapGestures: (x) => (h.tap = x),
      detectHorizontalDragGestures: (x) => (h.h = x),
      detectVerticalDragGestures: (x) => (h.v = x),
      detectDragGestures: (x) => (h.drag = x),
    });
  }
  handlersRef.current = h;

  const responder = useMemo(() => {
    const d = () => PixelRatio.get();
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !!handlersRef.current.tap,
      onMoveShouldSetPanResponder: (_e, g) => {
        const c = handlersRef.current;
        if (c.drag) return Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4;
        if (c.h) return Math.abs(g.dx) > Math.abs(g.dy) && Math.abs(g.dx) > 4;
        if (c.v) return Math.abs(g.dy) > Math.abs(g.dx) && Math.abs(g.dy) > 4;
        return false;
      },
      onPanResponderGrant: (e) => {
        const c = handlersRef.current;
        const pos = { x: e.nativeEvent.locationX * d(), y: e.nativeEvent.locationY * d() };
        c.tap?.onPress?.(pos);
        c.h?.onDragStart?.(pos);
        c.v?.onDragStart?.(pos);
        c.drag?.onDragStart?.(pos);
        lastMove.x = 0;
        lastMove.y = 0;
      },
      onPanResponderMove: (e, g) => {
        const c = handlersRef.current;
        const pos = { position: { x: e.nativeEvent.locationX * d(), y: e.nativeEvent.locationY * d() } };
        const dx = (g.dx - lastMove.x) * d();
        const dy = (g.dy - lastMove.y) * d();
        lastMove.x = g.dx;
        lastMove.y = g.dy;
        c.h?.onHorizontalDrag(pos, dx);
        c.v?.onVerticalDrag(pos, dy);
        c.drag?.onDrag(pos, { x: dx, y: dy });
      },
      onPanResponderRelease: (e, g) => {
        const c = handlersRef.current;
        const moved = Math.abs(g.dx) > 4 || Math.abs(g.dy) > 4;
        const pos = { x: e.nativeEvent.locationX * d(), y: e.nativeEvent.locationY * d() };
        if (!moved) c.tap?.onTap?.(pos);
        c.h?.onDragEnd?.();
        c.v?.onDragEnd?.();
        c.drag?.onDragEnd?.();
      },
      // Like Compose pointerInput: an active drag isn't stolen by a parent scroll container.
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => {
        const c = handlersRef.current;
        c.h?.onDragCancel?.();
        c.v?.onDragCancel?.();
        c.drag?.onDragCancel?.();
      },
    });
  }, []);
  const lastMove = useRef({ x: 0, y: 0 }).current;

  return pointer.length > 0 ? responder.panHandlers : {};
}

// ---------------------------------------------------------------- draw layer (drawBehind / Canvas)

export function DrawLayer({ draw, style }: { draw: (scope: DrawScope) => void; style?: ViewStyle }): ReactNode {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const d = PixelRatio.get();
  let ops: DrawOp[] = [];
  if (size) {
    const scope = new DrawScope(new Size(size.w * d, size.h * d));
    draw(scope);
    ops = scope.ops;
  }
  return (
    <View
      pointerEvents="none"
      style={style ?? { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height });
      }}
    >
      {size ? <DrawOpsSvg ops={ops} width={size.w} height={size.h} /> : null}
    </View>
  );
}

function arcPath(x: number, y: number, w: number, h: number, start: number, sweep: number, useCenter: boolean): string {
  const rx = w / 2;
  const ry = h / 2;
  const cx = x + rx;
  const cy = y + ry;
  const clampedSweep = Math.max(-359.999, Math.min(359.999, sweep));
  const a0 = (start * Math.PI) / 180;
  const a1 = ((start + clampedSweep) * Math.PI) / 180;
  const x0 = cx + rx * Math.cos(a0);
  const y0 = cy + ry * Math.sin(a0);
  const x1 = cx + rx * Math.cos(a1);
  const y1 = cy + ry * Math.sin(a1);
  const large = Math.abs(clampedSweep) > 180 ? 1 : 0;
  const sweepFlag = clampedSweep >= 0 ? 1 : 0;
  const arc = `M${x0} ${y0} A${rx} ${ry} 0 ${large} ${sweepFlag} ${x1} ${y1}`;
  return useCenter ? `M${cx} ${cy} L${x0} ${y0} A${rx} ${ry} 0 ${large} ${sweepFlag} ${x1} ${y1} Z` : arc;
}

export function DrawOpsSvg({ ops, width, height }: { ops: DrawOp[]; width: number; height: number }): ReactNode {
  const d = PixelRatio.get();
  const paint = (color: { toRN(): string }, style: DrawOp extends infer _ ? unknown : never, alpha: number) => {
    const s = style as typeof Fill | { width: number; cap: string; pathEffect: { intervals: number[] } | null };
    if (s === Fill) return { fill: color.toRN(), fillOpacity: alpha };
    return {
      fill: 'none',
      stroke: color.toRN(),
      strokeOpacity: alpha,
      strokeWidth: s.width,
      strokeLinecap: s.cap as 'butt' | 'round' | 'square',
      strokeDasharray: s.pathEffect?.intervals,
    };
  };
  return (
    <Svg width={width} height={height}>
      <G scale={1 / d}>
        {ops.map((op, i) => {
          switch (op.op) {
            case 'rect':
              return (
                <SvgRect
                  key={i}
                  x={op.x}
                  y={op.y}
                  width={op.w}
                  height={op.h}
                  rx={op.rx}
                  ry={op.ry}
                  {...paint(op.color, op.style as never, op.alpha)}
                />
              );
            case 'circle':
              return (
                <Circle key={i} cx={op.cx} cy={op.cy} r={op.r} {...paint(op.color, op.style as never, op.alpha)} />
              );
            case 'arc':
              return (
                <SvgPath
                  key={i}
                  d={arcPath(op.x, op.y, op.w, op.h, op.startAngle, op.sweepAngle, op.useCenter)}
                  {...paint(op.color, op.style as never, op.alpha)}
                />
              );
            case 'line':
              return (
                <Line
                  key={i}
                  x1={op.x1}
                  y1={op.y1}
                  x2={op.x2}
                  y2={op.y2}
                  stroke={op.color.toRN()}
                  strokeOpacity={op.alpha}
                  strokeWidth={op.strokeWidth || 1}
                  strokeLinecap={op.cap}
                  strokeDasharray={op.pathEffect?.intervals}
                />
              );
            case 'path':
              return <SvgPath key={i} d={op.d} {...paint(op.color, op.style as never, op.alpha)} />;
            case 'text':
              return (
                <SvgText
                  key={i}
                  x={op.x}
                  y={op.y}
                  fill={op.color}
                  fontSize={op.size}
                  textAnchor={op.anchor}
                  fontWeight={op.bold ? 'bold' : 'normal'}
                >
                  {op.text}
                </SvgText>
              );
          }
        })}
      </G>
    </Svg>
  );
}

export type { ScrollStateLike };
