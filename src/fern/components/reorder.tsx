/**
 * `ReorderSheet` — reorder any list in a sheet: drag a row by its grip (the other rows make room), or use the ↑/↓
 * buttons (also exposed as accessibility actions). "Save" returns the new order; the VMs then store the index as the
 * order number (accounts, categories, budgets, loans).
 *
 *   <ReorderSheet visible={state.reorderVisible} onDismiss={() => onEvent(OnReorderModalVisible({ reorderVisible: false }))}
 *     items={state.accountsData} keyOf={(d) => d.account.id}
 *     renderItem={(d) => <ReorderItemLabel iconName={d.account.icon ?? 'account'}
 *                                          color={d.account.color} title={d.account.name} />}
 *     onReordered={(reorderedList) => onEvent(OnReorder({ reorderedList }))} />
 */
import { useLayoutEffect, useRef, useState, type ReactNode, useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Button, FText, Icon, IconButton, Icons, ItemIcon, Sheet, useFern } from '@fern/fern/ui';
import { useOpenSession } from './internal';
import { t } from '@fern/core/i18n';

export interface ReorderSheetProps<T> {
  visible: boolean;
  onDismiss: () => void;
  /** the items in their current order */
  items: readonly T[];
  /** stable unique key per item */
  keyOf: (item: T) => string;
  /** the row content (e.g. `ReorderItemLabel`); the grip and ↑/↓ are added around it */
  renderItem: (item: T) => ReactNode;
  /** "Save": the items in the new order; the sheet closes itself */
  onReordered: (items: T[]) => void;
  /** default `R.string.reorder` */
  title?: string;
}

export function ReorderSheet<T>(props: ReorderSheetProps<T>): ReactNode {
  const session = useOpenSession(props.visible);
  return <ReorderSheetBody key={session} {...props} />;
}

/** Icon tile + title (+ subtitle): the usual reorder row content. */
export function ReorderItemLabel({
  iconName,
  color,
  title,
  subtitle,
}: {
  iconName: string | null;
  color: number | null;
  title: string;
  subtitle?: string | null;
}): ReactNode {
  const { space } = useFern();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <ItemIcon iconName={iconName} color={color} size="s" />
      <View style={{ flex: 1 }}>
        <FText variant="bodyStrong" numberOfLines={1}>
          {title}
        </FText>
        {subtitle ? (
          <FText variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </FText>
        ) : null}
      </View>
    </View>
  );
}

function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const copy = [...list];
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}

function ReorderSheetBody<T>({
  visible,
  onDismiss,
  items,
  keyOf,
  renderItem,
  onReordered,
  title,
}: ReorderSheetProps<T>): ReactNode {
  const { space } = useFern();
  const [order, setOrder] = useState<T[]>(() => [...items]);
  const [dragKey, setDragKey] = useState<string | null>(null);

  // drag bookkeeping (JS thread)
  const heights = useRef(new Map<string, number>());
  const [offsets] = useState(() => new Map<string, SharedValue<number>>());
  const drag = useRef<{ from: number; target: number } | null>(null);
  const dragY = useSharedValue(0);
  // bumped with every drop that changes the order
  const [drops, setDrops] = useState(0);

  // after a drop re-renders the new order, put every row back to its laid-out place
  useLayoutEffect(() => {
    if (drops === 0) return;
    offsets.forEach((sv) => sv.set(0));
    dragY.set(0);
  }, [drops, dragY, offsets]);

  const keys = order.map(keyOf);

  const start = (key: string): void => {
    const from = keys.indexOf(key);
    if (from < 0) return;
    drag.current = { from, target: from };
    setDragKey(key);
  };

  const move = (translationY: number): void => {
    const d = drag.current;
    if (d == null) return;
    const h = heights.current.get(keys[d.from]!) ?? 0;
    let target = d.from;
    let acc = 0;
    if (translationY > 0) {
      for (let j = d.from + 1; j < keys.length; j++) {
        const hj = heights.current.get(keys[j]!) ?? 0;
        if (translationY > acc + hj / 2) {
          target = j;
          acc += hj;
        } else break;
      }
    } else {
      for (let j = d.from - 1; j >= 0; j--) {
        const hj = heights.current.get(keys[j]!) ?? 0;
        if (-translationY > acc + hj / 2) {
          target = j;
          acc += hj;
        } else break;
      }
    }
    if (target === d.target) return;
    d.target = target;
    keys.forEach((k, j) => {
      if (j === d.from) return;
      const shift = j > d.from && j <= target ? -h : j < d.from && j >= target ? h : 0;
      offsets.get(k)?.set(withTiming(shift, { duration: 140 }));
    });
  };

  const end = (): void => {
    const d = drag.current;
    drag.current = null;
    setDragKey(null);
    if (d == null) return;
    if (d.target === d.from) {
      offsets.get(keys[d.from]!)?.set(withTiming(0, { duration: 140 }));
      return;
    }
    setDrops((n) => n + 1);
    setOrder((o) => moved(o, d.from, d.target));
  };

  const step = (index: number, delta: -1 | 1): void => {
    const to = index + delta;
    if (to < 0 || to >= order.length) return;
    setOrder((o) => moved(o, index, to));
  };

  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={title ?? t('reorder')}
      scroll={false}
      // the rows take vertical drags: the sheet's own drag would take a row's drag over
      draggable={false}
      footer={
        <Button
          label={t('save')}
          onPress={() => {
            onReordered(order);
            onDismiss();
          }}
          fullWidth
        />
      }
    >
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }}
        scrollEnabled={dragKey == null}
        contentContainerStyle={{ gap: space.s }}
      >
        {order.map((item, index) => {
          const key = keyOf(item);
          return (
            <ReorderRow
              key={key}
              itemKey={key}
              index={index}
              count={order.length}
              dragging={dragKey === key}
              dragY={dragY}
              registry={offsets}
              onHeight={(h) => heights.current.set(key, h)}
              onDragStart={() => start(key)}
              onDragMove={move}
              onDragEnd={end}
              onUp={() => step(index, -1)}
              onDown={() => step(index, 1)}
            >
              {renderItem(item)}
            </ReorderRow>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

function ReorderRow({
  itemKey,
  index,
  count,
  dragging,
  dragY,
  registry,
  onHeight,
  onDragStart,
  onDragMove,
  onDragEnd,
  onUp,
  onDown,
  children,
}: {
  itemKey: string;
  index: number;
  count: number;
  dragging: boolean;
  dragY: SharedValue<number>;
  registry: Map<string, SharedValue<number>>;
  onHeight: (h: number) => void;
  onDragStart: () => void;
  onDragMove: (translationY: number) => void;
  onDragEnd: () => void;
  onUp: () => void;
  onDown: () => void;
  children: ReactNode;
}): ReactNode {
  const { colors, radius, space, elevation } = useFern();
  const offset = useSharedValue(0);
  const active = useSharedValue(0);

  // register this row's shift with the list
  useLayoutEffect(() => {
    registry.set(itemKey, offset);
    return () => {
      registry.delete(itemKey);
    };
  }, [registry, itemKey, offset]);

  // The parent hands new callbacks on every render (they close over the order): the gesture calls the latest ones
  // through stable functions, so its config isn't sent to the native handler again on each render.
  const latest = useRef({ onDragStart, onDragMove, onDragEnd });
  useEffect(() => {
    latest.current = { onDragStart, onDragMove, onDragEnd };
  });
  const dragStarted = (): void => latest.current.onDragStart();
  const dragMoved = (translationY: number): void => latest.current.onDragMove(translationY);
  const dragEnded = (): void => latest.current.onDragEnd();

  const pan = usePanGesture({
    activeOffsetY: [-4, 4],
    onActivate: () => {
      'worklet';
      active.set(1);
      dragY.set(0);
      scheduleOnRN(dragStarted);
    },
    onUpdate: (e) => {
      'worklet';
      dragY.set(e.translationY);
      scheduleOnRN(dragMoved, e.translationY);
    },
    onFinalize: () => {
      'worklet';
      if (active.get() === 1) {
        // stay where dropped until the list re-renders in the new order
        offset.set(dragY.get());
        active.set(0);
        scheduleOnRN(dragEnded);
      }
    },
  });

  const animated = useAnimatedStyle(() => ({
    transform: [{ translateY: active.get() === 1 ? dragY.get() : offset.get() }],
    zIndex: active.get() === 1 ? 10 : 0,
  }));

  return (
    <Animated.View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height + space.s)}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s,
          minHeight: 60,
          paddingLeft: space.xs,
          paddingRight: space.xs,
          borderRadius: radius.l,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: dragging ? colors.primary : colors.border,
        },
        dragging ? elevation.float : null,
        animated,
      ]}
    >
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityLabel={`Drag to reorder, ${index + 1} of ${count}`}
          accessibilityActions={[
            { name: 'moveUp', label: 'Move up' },
            { name: 'moveDown', label: 'Move down' },
          ]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'moveUp') onUp();
            if (e.nativeEvent.actionName === 'moveDown') onDown();
          }}
          style={{ width: 40, height: 52, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon icon={Icons.DragHandle} size={20} color="textSubtle" />
        </View>
      </GestureDetector>
      <View style={{ flex: 1, paddingVertical: space.s }}>{children}</View>
      <IconButton icon={Icons.ChevronUp} label="Move up" size={36} onPress={onUp} disabled={index === 0} />
      <IconButton
        icon={Icons.ChevronDown}
        label="Move down"
        size={36}
        onPress={onDown}
        disabled={index === count - 1}
      />
    </Animated.View>
  );
}
