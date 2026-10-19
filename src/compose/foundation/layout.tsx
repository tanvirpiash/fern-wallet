/**
 * androidx.compose.foundation.layout: Box, Column, Row, Spacer, BoxWithConstraints, FlowRow.
 *
 *   Column(modifier, verticalArrangement = …, horizontalAlignment = …) { … }
 *   -> <Column modifier={…} verticalArrangement={…} horizontalAlignment={…}>…</Column>
 *
 * Box stacks children: the first child is laid out in flow (it sizes the Box), later children are
 * overlaid in absolutely-positioned full-size wrappers aligned by `contentAlignment` or the child's
 * `Modifier.align(…)`. A composable that emits several root nodes into a Box should give them explicit
 * positioning (`Modifier.matchParentSize()`, `align`, or `fillMaxSize`).
 */
import React, {
  Children,
  createContext,
  isValidElement,
  use,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { Dimensions, PixelRatio, View, type ViewStyle } from 'react-native';
import { Alignment, Arrangement, type ArrangementImpl } from '../ui/Alignment';
import type { Dp } from '../ui/graphics';
import { Modifier, type ModifierImpl } from '../ui/Modifier';
import { ModifiedView } from '../ui/ModifiedView';

type ChildrenProp = { children?: ReactNode };

// ---------------------------------------------------------------- Column / Row

export interface ColumnProps extends ChildrenProp {
  modifier?: ModifierImpl;
  verticalArrangement?: ArrangementImpl;
  horizontalAlignment?: Alignment;
}

export function Column({
  modifier = Modifier,
  verticalArrangement = Arrangement.Top,
  horizontalAlignment = Alignment.Start,
  children,
}: ColumnProps): ReactNode {
  const contentStyle: ViewStyle = {
    flexDirection: 'column',
    alignItems: horizontalAlignment.horizontalFlex ?? 'flex-start',
    ...verticalArrangement.toFlex(),
  };
  return (
    <ModifiedView modifier={modifier} contentStyle={contentStyle} childKind="column">
      {children}
    </ModifiedView>
  );
}

export interface RowProps extends ChildrenProp {
  modifier?: ModifierImpl;
  horizontalArrangement?: ArrangementImpl;
  verticalAlignment?: Alignment;
}

export function Row({
  modifier = Modifier,
  horizontalArrangement = Arrangement.Start,
  verticalAlignment = Alignment.Top,
  children,
}: RowProps): ReactNode {
  const contentStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: verticalAlignment.verticalFlex ?? 'flex-start',
    ...horizontalArrangement.toFlex(),
  };
  return (
    <ModifiedView modifier={modifier} contentStyle={contentStyle} childKind="row">
      {children}
    </ModifiedView>
  );
}

/** `FlowRow` — wrapping row. */
export function FlowRow({
  modifier = Modifier,
  horizontalArrangement = Arrangement.Start,
  verticalArrangement,
  children,
}: ChildrenProp & {
  modifier?: ModifierImpl;
  horizontalArrangement?: ArrangementImpl;
  verticalArrangement?: ArrangementImpl;
}): ReactNode {
  const h = horizontalArrangement.toFlex();
  const contentStyle: ViewStyle = {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: h.justifyContent,
    columnGap: h.gap,
    rowGap: verticalArrangement?.spacing,
  };
  return (
    <ModifiedView modifier={modifier} contentStyle={contentStyle} childKind="row">
      {children}
    </ModifiedView>
  );
}

// ---------------------------------------------------------------- Spacer

export function Spacer({ modifier = Modifier }: { modifier?: ModifierImpl }): ReactNode {
  return <ModifiedView modifier={modifier} />;
}

// ---------------------------------------------------------------- Box

export interface BoxProps extends ChildrenProp {
  modifier?: ModifierImpl;
  contentAlignment?: Alignment;
  propagateMinConstraints?: boolean;
}

/** zIndex of a child declared with `overlayComposable` (always overlaid), else undefined. */
function overlayZIndex(child: ReactNode): number | undefined {
  if (!isValidElement(child)) return undefined;
  const t = child.type as { boxOverlay?: number };
  return typeof t === 'object' || typeof t === 'function' ? t.boxOverlay : undefined;
}

function isOverlayChild(child: ReactNode): boolean {
  if (!isValidElement(child)) return false;
  if (overlayZIndex(child) !== undefined) return true;
  const m = (child as ReactElement<{ modifier?: ModifierImpl }>).props.modifier;
  return m?.find('matchParentSize') != null;
}

function modifierOf(child: ReactNode): ModifierImpl | undefined {
  if (!isValidElement(child)) return undefined;
  return (child as ReactElement<{ modifier?: ModifierImpl }>).props.modifier;
}

/**
 * Every child gets a wrapper View with a stable key and element type; only its style differs between
 * the in-flow child and overlaid children. This keeps children mounted (e.g. a focused TextField) when an
 * earlier conditional sibling appears/disappears.
 */
function boxChildren(children: ReactNode, contentAlignment: Alignment): ReactNode[] {
  const items = Children.toArray(children);
  let inFlowUsed = false;
  return items.map((child, i) => {
    const m = modifierOf(child);
    const childAlign = m?.find('align')?.alignment;
    const align = childAlign ?? contentAlignment;
    const key = (child as ReactElement).key ?? i;
    let style: ViewStyle;
    if (!inFlowUsed && !isOverlayChild(child)) {
      inFlowUsed = true;
      const fillW = m?.find('fillMaxWidth') != null;
      const fillH = m?.find('fillMaxHeight') != null;
      style = {
        alignSelf: fillW ? 'stretch' : (childAlign?.horizontalFlex ?? contentAlignment.horizontalFlex ?? 'flex-start'),
        ...(fillH ? { flexGrow: 1 } : {}),
      };
    } else {
      const z = overlayZIndex(child) ?? m?.find('zIndex')?.zIndex;
      style = {
        position: 'absolute',
        ...(z !== undefined ? { zIndex: z, elevation: z > 0 ? 1 : 0 } : {}),
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        flexDirection: 'column',
        alignItems: align.horizontalFlex ?? 'flex-start',
        justifyContent: align.verticalFlex ?? 'flex-start',
      };
    }
    return (
      <View key={key} pointerEvents="box-none" style={style}>
        {child}
      </View>
    );
  });
}

export function Box({ modifier = Modifier, contentAlignment = Alignment.TopStart, children }: BoxProps): ReactNode {
  const contentStyle: ViewStyle = {
    flexDirection: 'column',
    alignItems: contentAlignment.horizontalFlex ?? 'flex-start',
    justifyContent: contentAlignment.verticalFlex ?? 'flex-start',
  };
  return (
    <ModifiedView modifier={modifier} contentStyle={contentStyle} childKind="box">
      {boxChildren(children, contentAlignment)}
    </ModifiedView>
  );
}

// ---------------------------------------------------------------- BoxWithConstraints

export interface BoxWithConstraintsScope {
  readonly maxWidth: Dp;
  readonly maxHeight: Dp;
  readonly minWidth: Dp;
  readonly minHeight: Dp;
}

const window = Dimensions.get('window');

/** Ambient `BoxWithConstraintsScope` (Kotlin receiver `BoxWithConstraintsScope.Foo()`). */
export const BoxWithConstraintsScopeContext = createContext<BoxWithConstraintsScope>({
  maxWidth: window.width,
  maxHeight: window.height,
  minWidth: 0,
  minHeight: 0,
});

/** Read the nearest `BoxWithConstraintsScope` (replaces the Kotlin receiver). */
export function useBoxWithConstraintsScope(): BoxWithConstraintsScope {
  return use(BoxWithConstraintsScopeContext);
}

export function BoxWithConstraints({
  modifier = Modifier,
  contentAlignment = Alignment.TopStart,
  children,
}: {
  modifier?: ModifierImpl;
  contentAlignment?: Alignment;
  children?: ReactNode | ((scope: BoxWithConstraintsScope) => ReactNode);
}): ReactNode {
  const [size, setSize] = useState<{ w: number; h: number }>({ w: window.width, h: window.height });
  const scope: BoxWithConstraintsScope = { maxWidth: size.w, maxHeight: size.h, minWidth: 0, minHeight: 0 };
  const content = typeof children === 'function' ? children(scope) : children;
  return (
    <BoxWithConstraintsScopeContext value={scope}>
      <Box
        modifier={modifier.onSizeChanged((s) => {
          const d = PixelRatio.get();
          const w = s.width / d;
          const h = s.height / d;
          if (Math.abs(w - size.w) > 0.5 || Math.abs(h - size.h) > 0.5) setSize({ w, h });
        })}
        contentAlignment={contentAlignment}
      >
        {content}
      </Box>
    </BoxWithConstraintsScopeContext>
  );
}
