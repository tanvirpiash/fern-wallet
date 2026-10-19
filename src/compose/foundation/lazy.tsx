/**
 * LazyColumn / LazyRow / LazyListState / ScrollState.
 *
 *   LazyColumn(modifier, state = listState, contentPadding = PaddingValues(…)) {
 *       item { Header() }
 *       items(list, key = { it.id }) { Row(it) }
 *       itemsIndexed(list) { i, it -> … }
 *   }
 *   ->
 *   <LazyColumn modifier={…} state={listState} contentPadding={…}>
 *     {(scope) => {
 *       scope.item(() => <Header />);
 *       scope.items(list, (it) => <Row it={it} />, { key: (it) => it.id });
 *       scope.itemsIndexed(list, (i, it) => …);
 *     }}
 *   </LazyColumn>
 */
import React, { useRef, type ReactNode } from 'react';
import { FlatList, PixelRatio, ScrollView, View, type ViewStyle } from 'react-native';
import { observable, runInAction } from 'mobx';
import * as Effect from 'effect/Effect';
import { remember } from '../runtime';
import { Alignment, Arrangement, PaddingValues, type ArrangementImpl } from '../ui/Alignment';
import { Modifier, type ModifierImpl, type ScrollStateLike } from '../ui/Modifier';
import { ModifiedView, ParentKindContext } from '../ui/ModifiedView';

// ---------------------------------------------------------------- ScrollState

export class ScrollState implements ScrollStateLike {
  private readonly state = observable({ value: 0, maxValue: Number.MAX_SAFE_INTEGER }, {}, { deep: false });
  private ref: React.ComponentRef<typeof ScrollView> | null = null;

  constructor(initial = 0) {
    this.state.value = initial;
  }

  /** current scroll offset in px */
  get value(): number {
    return this.state.value;
  }

  get maxValue(): number {
    return this.state.maxValue;
  }

  get isScrollInProgress(): boolean {
    return false;
  }

  attach(ref: unknown): void {
    this.ref = ref as React.ComponentRef<typeof ScrollView> | null;
  }

  onScroll(offset: number, maxOffset: number): void {
    runInAction(() => {
      this.state.value = offset;
      this.state.maxValue = maxOffset;
    });
  }

  /** `scrollState.animateScrollTo(px)` */
  animateScrollTo(px: number): Effect.Effect<void> {
    return Effect.sync(() =>
      this.ref?.scrollTo({ y: px / PixelRatio.get(), x: px / PixelRatio.get(), animated: true }),
    );
  }

  scrollTo(px: number): Effect.Effect<void> {
    return Effect.sync(() =>
      this.ref?.scrollTo({ y: px / PixelRatio.get(), x: px / PixelRatio.get(), animated: false }),
    );
  }
}

export function rememberScrollState(initial = 0): ScrollState {
  return remember(() => new ScrollState(initial));
}

// ---------------------------------------------------------------- LazyListState

export class LazyListState {
  private readonly state = observable(
    { firstVisibleItemIndex: 0, firstVisibleItemScrollOffset: 0, canScrollForward: true, canScrollBackward: false },
    {},
    { deep: false },
  );
  /** @internal */
  listRef: FlatList<unknown> | null = null;
  /** @internal */
  itemHeights: number[] = [];

  constructor(firstVisibleItemIndex = 0, firstVisibleItemScrollOffset = 0) {
    this.state.firstVisibleItemIndex = firstVisibleItemIndex;
    this.state.firstVisibleItemScrollOffset = firstVisibleItemScrollOffset;
  }

  get firstVisibleItemIndex(): number {
    return this.state.firstVisibleItemIndex;
  }

  get firstVisibleItemScrollOffset(): number {
    return this.state.firstVisibleItemScrollOffset;
  }

  get canScrollForward(): boolean {
    return this.state.canScrollForward;
  }

  get canScrollBackward(): boolean {
    return this.state.canScrollBackward;
  }

  get isScrollInProgress(): boolean {
    return false;
  }

  /** @internal */
  update(index: number, offsetPx: number, canForward: boolean, canBackward: boolean): void {
    if (
      index === this.state.firstVisibleItemIndex &&
      offsetPx === this.state.firstVisibleItemScrollOffset &&
      canForward === this.state.canScrollForward &&
      canBackward === this.state.canScrollBackward
    ) {
      return;
    }
    runInAction(() => {
      this.state.firstVisibleItemIndex = index;
      this.state.firstVisibleItemScrollOffset = offsetPx;
      this.state.canScrollForward = canForward;
      this.state.canScrollBackward = canBackward;
    });
  }

  scrollToItem(index: number, scrollOffset = 0): Effect.Effect<void> {
    return Effect.sync(() => {
      try {
        this.listRef?.scrollToIndex({ index, viewOffset: -scrollOffset / PixelRatio.get(), animated: false });
      } catch {
        // index out of rendered range
      }
    });
  }

  animateScrollToItem(index: number, scrollOffset = 0): Effect.Effect<void> {
    return Effect.sync(() => {
      try {
        this.listRef?.scrollToIndex({ index, viewOffset: -scrollOffset / PixelRatio.get(), animated: true });
      } catch {
        // index out of rendered range
      }
    });
  }
}

export function rememberLazyListState(
  initialFirstVisibleItemIndex = 0,
  initialFirstVisibleItemScrollOffset = 0,
): LazyListState {
  return remember(() => new LazyListState(initialFirstVisibleItemIndex, initialFirstVisibleItemScrollOffset));
}

// ---------------------------------------------------------------- DSL

interface LazyItem {
  key: string;
  contentType?: unknown;
  render: () => ReactNode;
  sticky?: boolean;
}

export class LazyListScope {
  /** @internal */
  readonly entries: LazyItem[] = [];
  private auto = 0;

  item(content: () => ReactNode, options: { key?: unknown; contentType?: unknown } = {}): void {
    this.entries.push({
      key: options.key != null ? `k:${String(options.key)}` : `i:${this.auto++}`,
      contentType: options.contentType,
      render: content,
    });
  }

  /** `items(list, key = { }) { item -> }` */
  items<T>(
    items: readonly T[],
    content: (item: T) => ReactNode,
    options: { key?: (item: T) => unknown; contentType?: (item: T) => unknown } = {},
  ): void {
    const base = this.auto++;
    items.forEach((it, i) => {
      this.entries.push({
        key: options.key ? `k:${String(options.key(it))}` : `i:${base}:${i}`,
        contentType: options.contentType?.(it),
        render: () => content(it),
      });
    });
  }

  /** `items(count) { index -> }` */
  itemsCount(
    count: number,
    content: (index: number) => ReactNode,
    options: { key?: (index: number) => unknown } = {},
  ): void {
    const base = this.auto++;
    for (let i = 0; i < count; i++) {
      this.entries.push({
        key: options.key ? `k:${String(options.key(i))}` : `i:${base}:${i}`,
        render: () => content(i),
      });
    }
  }

  itemsIndexed<T>(
    items: readonly T[],
    content: (index: number, item: T) => ReactNode,
    options: { key?: (index: number, item: T) => unknown } = {},
  ): void {
    const base = this.auto++;
    items.forEach((it, i) => {
      this.entries.push({
        key: options.key ? `k:${String(options.key(i, it))}` : `i:${base}:${i}`,
        render: () => content(i, it),
      });
    });
  }

  stickyHeader(content: () => ReactNode, options: { key?: unknown } = {}): void {
    this.entries.push({
      key: options.key != null ? `k:${String(options.key)}` : `i:${this.auto++}`,
      render: content,
      sticky: true,
    });
  }
}

// ---------------------------------------------------------------- LazyColumn / LazyRow

export interface LazyListProps {
  modifier?: ModifierImpl;
  state?: LazyListState;
  contentPadding?: PaddingValues;
  reverseLayout?: boolean;
  verticalArrangement?: ArrangementImpl;
  horizontalArrangement?: ArrangementImpl;
  horizontalAlignment?: Alignment;
  verticalAlignment?: Alignment;
  userScrollEnabled?: boolean;
  children: (scope: LazyListScope) => void;
}

function LazyList({ horizontal, ...props }: LazyListProps & { horizontal: boolean }): ReactNode {
  const {
    modifier = Modifier,
    state,
    contentPadding,
    reverseLayout = false,
    verticalArrangement = Arrangement.Top,
    horizontalArrangement = Arrangement.Start,
    horizontalAlignment = Alignment.Start,
    verticalAlignment = Alignment.Top,
    userScrollEnabled = true,
    children,
  } = props;
  const scope = new LazyListScope();
  children(scope);
  const data = scope.entries;
  const stickyIndices = data.map((d, i) => (d.sticky ? i : -1)).filter((i) => i >= 0);
  const fallbackState = useRef(new LazyListState()).current;
  const st = state ?? fallbackState;
  const heights = useRef<number[]>([]).current;

  const arrangement = horizontal ? horizontalArrangement : verticalArrangement;
  const spacing = arrangement.spacing;
  const contentContainerStyle: ViewStyle = {
    paddingLeft: contentPadding?.start,
    paddingTop: contentPadding?.top,
    paddingRight: contentPadding?.end,
    paddingBottom: contentPadding?.bottom,
    ...(arrangement.kind !== 'start' && !horizontal
      ? { flexGrow: 1, justifyContent: arrangement.toFlex().justifyContent }
      : {}),
  };
  const crossAlign = horizontal ? verticalAlignment.verticalFlex : horizontalAlignment.horizontalFlex;

  return (
    <ModifiedView
      modifier={modifier}
      leaf={() => (
        <ParentKindContext value={horizontal ? 'lazyRow' : 'lazyColumn'}>
          <FlatList
            ref={(r) => {
              st.listRef = r as FlatList<unknown> | null;
            }}
            style={{ flexGrow: 1, flexShrink: 1 }}
            data={data}
            horizontal={horizontal}
            inverted={reverseLayout}
            scrollEnabled={userScrollEnabled}
            keyExtractor={(item) => item.key}
            stickyHeaderIndices={stickyIndices.length > 0 ? stickyIndices : undefined}
            contentContainerStyle={contentContainerStyle}
            initialScrollIndex={
              st.firstVisibleItemIndex > 0 && st.firstVisibleItemIndex < data.length
                ? st.firstVisibleItemIndex
                : undefined
            }
            onScrollToIndexFailed={() => undefined}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            ItemSeparatorComponent={
              spacing ? () => <View style={horizontal ? { width: spacing } : { height: spacing }} /> : undefined
            }
            renderItem={({ item, index }) => (
              <View
                // Compose lays out multiple children of one item along the list's main axis.
                style={
                  horizontal
                    ? { flexDirection: 'row', alignItems: crossAlign ?? 'flex-start' }
                    : crossAlign
                      ? { alignItems: crossAlign }
                      : undefined
                }
                onLayout={(e) => {
                  heights[index] = horizontal ? e.nativeEvent.layout.width : e.nativeEvent.layout.height;
                }}
              >
                {item.render()}
              </View>
            )}
            onScroll={(e) => {
              const n = e.nativeEvent;
              const offset = horizontal ? n.contentOffset.x : n.contentOffset.y;
              const visible = horizontal ? n.layoutMeasurement.width : n.layoutMeasurement.height;
              const total = horizontal ? n.contentSize.width : n.contentSize.height;
              let acc = horizontal ? (contentPadding?.start ?? 0) : (contentPadding?.top ?? 0);
              let idx = 0;
              while (idx < data.length - 1 && heights[idx] != null && acc + heights[idx] + spacing <= offset) {
                acc += heights[idx] + spacing;
                idx++;
              }
              st.update(idx, Math.round((offset - acc) * PixelRatio.get()), offset + visible < total - 1, offset > 0);
            }}
          />
        </ParentKindContext>
      )}
    />
  );
}

export function LazyColumn(props: LazyListProps): ReactNode {
  return <LazyList {...props} horizontal={false} />;
}

export function LazyRow(props: LazyListProps): ReactNode {
  return <LazyList {...props} horizontal />;
}
