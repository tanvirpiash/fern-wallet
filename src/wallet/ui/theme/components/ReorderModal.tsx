import { Fragment, type ReactNode } from 'react';
import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { rememberScrollState } from '@ivy/compose/foundation/lazy';
import { Text } from '@ivy/compose/material3';
import { LocalDensity } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, type MutableState, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { getOrNull } from '@ivy/kotlin/collections';
import { error, nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { numberBetween, swap } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import type { Reorderable } from '@ivy/wallet/domain/data/Reorderable';
import { GradientGreen, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { CircleButtonFilled } from './CircleButtons';
import { IvyCircleButton } from './IvyCircleButton';
import { IvyIcon } from './IvyIcon';

/** Default `TitleContent: @Composable ColumnScope.() -> Unit` */
function DefaultTitleContent(): ReactNode {
  return (
    <Text
      modifier={Modifier.padding({ start: 32 })}
      text={stringResource(R.string.reorder)}
      style={UI.typo.b1.style({ color: UI.colors.pureInverse, fontWeight: FontWeight.ExtraBold })}
    />
  );
}

interface ReorderModalSingleTypeProps<T extends Reorderable> {
  visible: boolean;
  id?: UUID;
  TitleContent?: () => ReactNode;
  initialItems: readonly T[];
  dismiss: () => void;
  onUpdateItemOrderNum?: (item: T, newOrderNum: number) => void;
  onReordered?: ((items: readonly T[]) => void) | null;
  ItemContent: (index: number, item: T) => ReactNode;
}

/**
 * Kotlin receiver `BoxScope.ReorderModalSingleType` dropped.
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const ReorderModalSingleType = composable(function ReorderModalSingleType({
  visible,
  // NOTE(port): like Kotlin, the default id is a new random UUID on every recomposition.
  id = UUID.randomUUID(),
  TitleContent = DefaultTitleContent,
  initialItems,
  dismiss,
  onUpdateItemOrderNum = () => {},
  onReordered = null,
  ItemContent,
}: ReorderModalSingleTypeProps<Reorderable>) {
  return (
    <ReorderModal
      visible={visible}
      id={id}
      initialItems={initialItems}
      TitleContent={TitleContent}
      dismiss={dismiss}
      onUpdateItemOrderNum={(_, item, newOrderNum) => {
        onUpdateItemOrderNum(item, newOrderNum);
      }}
      onReordered={(listAny) => {
        // `listAny as? List<T> ?: error("List<T> cast exception.")` (unchecked cast)
        onReordered?.((listAny as readonly Reorderable[] | null) ?? error('List<T> cast exception.'));
      }}
      ItemContent={(index, itemAny) => ItemContent(index, itemAny as Reorderable)}
    />
  );
}) as <T extends Reorderable>(props: ReorderModalSingleTypeProps<T>) => ReactNode;

interface ReorderModalProps<T extends Reorderable> {
  visible: boolean;
  id?: UUID;
  TitleContent?: () => ReactNode;
  initialItems: readonly unknown[];
  dismiss: () => void;
  onUpdateItemOrderNum?: (itemsInNewOrder: readonly unknown[], item: T, newOrderNum: number) => void;
  onReordered?: ((items: readonly unknown[]) => void) | null;
  /** `ItemContent: @Composable RowScope.(Int, Any) -> Unit` */
  ItemContent: (index: number, item: unknown) => ReactNode;
}

/**
 * Kotlin receiver `BoxScope.ReorderModal` dropped.
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const ReorderModal = overlayComposable(function ReorderModal({
  visible,
  // NOTE(port): like Kotlin, the default id is a new random UUID on every recomposition.
  id = UUID.randomUUID(),
  TitleContent = DefaultTitleContent,
  initialItems,
  dismiss,
  onUpdateItemOrderNum = () => {},
  onReordered = null,
  ItemContent,
}: ReorderModalProps<Reorderable>) {
  const items = remember(() => mutableStateOf(initialItems), [id, initialItems]);
  const reOrderedList = remember(() => mutableStateOf<readonly unknown[] | null>(null));
  // NOTE(port): Kotlin `Map<T, Double>` uses data-class equality for keys; JS `Map` uses identity.
  const orderNumUpdates = remember(() => mutableStateOf<ReadonlyMap<Reorderable, number>>(new Map()));

  const colorMedium = UI.colors.medium;
  // AndroidView `factory` (runs once): RecyclerView + ItemTouchHelper + Adapter
  const recycler = remember(() => {
    const touchHelper = itemTouchHelper<Reorderable>(colorMedium);
    const adapter = new Adapter<Reorderable>(
      touchHelper,
      ItemContent,
      (item, newOrderNum) => {
        const updated = new Map(orderNumUpdates.value);
        updated.set(item, newOrderNum);
        orderNumUpdates.value = updated;
      },
      (reorderedItems) => {
        items.value = reorderedItems;
        reOrderedList.value = reorderedItems;
      },
    );
    touchHelper.attachToRecyclerView(adapter);

    adapter.display(items.value);
    return { adapter, itemTouchHelper: touchHelper };
  });

  return (
    <IvyModal
      id={id}
      visible={visible}
      scrollState={null}
      dismiss={dismiss}
      PrimaryAction={() => (
        <IvyCircleButton
          modifier={Modifier.size(48).testTag('reorder_done')}
          backgroundGradient={GradientGreen}
          icon={R.drawable.ic_check}
          tint={White}
          onClick={() => {
            orderNumUpdates.value.forEach((newOrderNum, item) => {
              onUpdateItemOrderNum(items.value, item, newOrderNum);
            });

            onReordered?.(reOrderedList.value ?? items.value);
            dismiss();
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      {TitleContent()}

      <Spacer modifier={Modifier.height(24)} />

      <RecyclerView
        modifier={Modifier.fillMaxWidth().weight(1)}
        adapter={recycler.adapter}
        itemTouchHelper={recycler.itemTouchHelper}
      />
    </IvyModal>
  );
}) as <T extends Reorderable>(props: ReorderModalProps<T>) => ReactNode;

// ------------------------------------------------------------------------------------------------
// NOTE(port): Android `RecyclerView` + `ItemTouchHelper` (embedded via `AndroidView`) have no React
// Native equivalent in the runtime. They are replaced by a small Compose-style implementation with the
// same structure: `Adapter` holds the data and the reorder logic verbatim, `ItemTouchHelper` drives a
// vertical drag started from the drag handle (`detectTapGestures(onPress)` like Kotlin) and calls the
// same `SimpleCallback` hooks (`onMove`, `onSelectedChanged`, `clearView`). The list is a scrolling
// `Column`; the dragged row follows the finger with `Modifier.offset` and swaps with its neighbour when it
// crosses half of the neighbour's height (like ItemTouchHelper).
// ------------------------------------------------------------------------------------------------

const ACTION_STATE_IDLE = 0;
const ACTION_STATE_DRAG = 2;

/** `RecyclerView.ViewHolder` stand-in: a row position plus its measured height (px). */
interface ViewHolder {
  readonly adapterPosition: number;
}

/** `ItemTouchHelper.SimpleCallback(UP or DOWN, 0)` */
interface SimpleCallback {
  onMove(recyclerView: Adapter<Reorderable>, viewHolder: ViewHolder, target: ViewHolder): boolean;
  onSwiped(viewHolder: ViewHolder, direction: number): void;
  onSelectedChanged(viewHolder: ViewHolder | null, actionState: number): void;
  clearView(recyclerView: Adapter<Reorderable>, viewHolder: ViewHolder): void;
}

/** `androidx.recyclerview.widget.ItemTouchHelper` (vertical drag only). */
class ItemTouchHelper {
  private recyclerView: Adapter<Reorderable> | null = null;
  /** position of the row being dragged (`null` = idle) */
  readonly dragging: MutableState<number | null> = mutableStateOf<number | null>(null);
  /** finger offset (px) of the dragged row relative to its laid-out position */
  readonly dragOffsetPx: MutableState<number> = mutableStateOf(0);
  /** highlighted row (`viewHolder.itemView.setBackgroundColor(color)`) */
  readonly highlighted: MutableState<{ position: number; color: ComposeColor } | null> = mutableStateOf<{
    position: number;
    color: ComposeColor;
  } | null>(null);
  /** measured row heights in px, by position */
  readonly heights: number[] = [];

  constructor(readonly callback: SimpleCallback) {}

  attachToRecyclerView(recyclerView: Adapter<Reorderable>): void {
    this.recyclerView = recyclerView;
  }

  startDrag(viewHolder: ViewHolder): void {
    this.dragging.value = viewHolder.adapterPosition;
    this.dragOffsetPx.value = 0;
    this.callback.onSelectedChanged(viewHolder, ACTION_STATE_DRAG);
  }

  /** @internal vertical finger movement (px) while dragging */
  onDrag(dy: number): void {
    const recyclerView = this.recyclerView;
    let position = this.dragging.value;
    if (recyclerView == null || position == null) return;
    let offset = this.dragOffsetPx.value + dy;
    for (;;) {
      if (offset > 0 && position < recyclerView.getItemCount() - 1) {
        const nextHeight = this.heights[position + 1] ?? 0;
        if (offset <= nextHeight / 2) break;
        if (!this.callback.onMove(recyclerView, { adapterPosition: position }, { adapterPosition: position + 1 }))
          break;
        swapHeights(this.heights, position, position + 1);
        offset -= nextHeight;
        position += 1;
      } else if (offset < 0 && position > 0) {
        const prevHeight = this.heights[position - 1] ?? 0;
        if (-offset <= prevHeight / 2) break;
        if (!this.callback.onMove(recyclerView, { adapterPosition: position }, { adapterPosition: position - 1 }))
          break;
        swapHeights(this.heights, position, position - 1);
        offset += prevHeight;
        position -= 1;
      } else {
        break;
      }
    }
    this.dragging.value = position;
    const highlighted = this.highlighted.value;
    if (highlighted != null) this.highlighted.value = { ...highlighted, position };
    this.dragOffsetPx.value = offset;
  }

  /** @internal finger released */
  onDragEnd(): void {
    const recyclerView = this.recyclerView;
    const position = this.dragging.value;
    this.dragging.value = null;
    this.dragOffsetPx.value = 0;
    if (recyclerView == null || position == null) return;
    this.callback.onSelectedChanged(null, ACTION_STATE_IDLE);
    this.callback.clearView(recyclerView, { adapterPosition: position });
  }
}

function swapHeights(heights: number[], a: number, b: number): void {
  const tmp = heights[a];
  heights[a] = heights[b];
  heights[b] = tmp;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
class Adapter<T extends Reorderable> {
  readonly data: unknown[] = [];
  /** @internal stable React keys, moved together with `data` */
  readonly keys: number[] = [];
  private nextKey = 0;
  /** @internal bumped by `notify*` to re-render the list */
  readonly version: MutableState<number> = mutableStateOf(0);

  constructor(
    readonly itemTouchHelper: ItemTouchHelper,
    readonly ItemContent: (index: number, item: unknown) => ReactNode,
    private readonly addItemOrderNumUpdate: (item: T, orderNum: number) => void,
    private readonly onReorderInternalListCallback: (items: readonly unknown[]) => void,
  ) {}

  display(items: readonly unknown[]): void {
    this.data.length = 0;
    this.data.push(...items);
    this.keys.length = 0;
    for (let i = 0; i < items.length; i++) this.keys.push(this.nextKey++);
    this.notifyDataSetChanged();
  }

  moveItem(from: number, to: number): void {
    swap(this.data, from, to);
    const tmp = this.keys[from];
    this.keys[from] = this.keys[to];
    this.keys[to] = tmp;
    this.notifyItemMoved(from, to);
  }

  onItemMoved(item: T, to: number): void {
    const newOrderNum = calculateOrderNum<T>(this.data, to);

    this.data[to] =
      (item.withNewOrderNum(newOrderNum) as T | null) ??
      error(`Incorrect Reorderable implementation for ${String(item)}`);
    this.addItemOrderNumUpdate(item, newOrderNum);
  }

  onReorderInternalList(): void {
    // NOTE(port): a copy is passed so later in-place moves don't mutate the published list.
    this.onReorderInternalListCallback([...this.data]);
  }

  getItemCount(): number {
    return this.data.length;
  }

  private notifyDataSetChanged(): void {
    this.version.value += 1;
  }

  private notifyItemMoved(_from: number, _to: number): void {
    this.version.value += 1;
  }
}

/** The `RecyclerView` + `LinearLayoutManager` stand-in. */
const RecyclerView = composable(function RecyclerView({
  modifier,
  adapter,
  itemTouchHelper,
}: {
  modifier: ModifierImpl;
  adapter: Adapter<Reorderable>;
  itemTouchHelper: ItemTouchHelper;
}) {
  // read to re-render on notify*
  void adapter.version.value;
  const scrollState = rememberScrollState();
  const dragging = itemTouchHelper.dragging.value;
  return (
    <Column modifier={modifier.verticalScroll(scrollState, dragging == null)}>
      {adapter.data.map((item, position) => (
        <Fragment key={adapter.keys[position]}>
          <ItemViewHolder
            item={item}
            ItemContent={adapter.ItemContent}
            position={position}
            itemTouchHelper={itemTouchHelper}
          />
        </Fragment>
      ))}
    </Column>
  );
});

/** `Adapter.ItemViewHolder.display(item, ItemContent, position)` */
const ItemViewHolder = composable(function ItemViewHolder({
  item,
  ItemContent,
  position,
  itemTouchHelper,
}: {
  item: unknown;
  ItemContent: (index: number, item: unknown) => ReactNode;
  position: number;
  itemTouchHelper: ItemTouchHelper;
}) {
  const density = LocalDensity.current;
  const isDragged = itemTouchHelper.dragging.value === position;
  const highlighted = itemTouchHelper.highlighted.value;
  const holder: ViewHolder = { adapterPosition: position };
  return (
    <Row
      modifier={Modifier.onSizeChanged((size) => {
        itemTouchHelper.heights[position] = size.height;
      })
        .thenIfElement(isDragged, (m) => m.zIndex(1).offset(0, density.toDp(itemTouchHelper.dragOffsetPx.value)))
        .thenIfElement(highlighted?.position === position, (m) => m.background(nn(highlighted).color))
        .fillMaxWidth()}
      verticalAlignment={Alignment.CenterVertically}
    >
      {/* `item as? T != null` — unchecked cast (T is erased), so true for every non-null item */}
      {item != null ? (
        <>
          <Spacer modifier={Modifier.width(24)} />

          <IvyIcon
            modifier={Modifier.pointerInput(null, (scope) => {
              scope.detectTapGestures({
                onPress: () => {
                  itemTouchHelper.startDrag(holder);
                },
              });
            })
              .pointerInput(null, (scope) => {
                scope.detectVerticalDragGestures({
                  onVerticalDrag: (_change, dragAmount) => {
                    itemTouchHelper.onDrag(dragAmount);
                  },
                  onDragEnd: () => {
                    itemTouchHelper.onDragEnd();
                  },
                  onDragCancel: () => {
                    itemTouchHelper.onDragEnd();
                  },
                });
              })
              .testTag('reorder_drag_handle')}
            icon={R.drawable.ic_drag_handle}
            tint={UI.colors.gray}
            contentDescription={`reorder_${position}`}
          />

          <Spacer modifier={Modifier.width(4)} />
        </>
      ) : null}

      {ItemContent(position, item)}
    </Row>
  );
});

function itemTouchHelper<T extends Reorderable>(colorMedium: ComposeColor): ItemTouchHelper {
  // 1. Note that I am specifying all 4 directions.
  //    Specifying START and END also allows
  //    more organic dragging than just specifying UP and DOWN.
  const simpleItemTouchCallback = new (class implements SimpleCallback {
    movedItem: T | null = null;
    finalTo: number | null = null;
    /** @internal the owning helper (stands in for `viewHolder.itemView`) */
    helper: ItemTouchHelper | null = null;

    onMove(recyclerView: Adapter<Reorderable>, viewHolder: ViewHolder, target: ViewHolder): boolean {
      const adapter = adapterOf<T>(recyclerView);

      const from = viewHolder.adapterPosition;
      const to = target.adapterPosition;

      // `adapter.data[from] as? T ?: return false` (unchecked cast)
      const targetItem = (adapter.data[from] as T | undefined) ?? null;
      if (targetItem == null) return false;

      if (this.movedItem == null) {
        this.movedItem = targetItem;
      }
      this.finalTo = to;

      adapter.moveItem(from, to);

      return true;
    }

    onSwiped(_viewHolder: ViewHolder, _direction: number): void {
      // 4. Code block for horizontal swipe.
      //    ItemTouchHelper handles horizontal swipe as well, but
      //    it is not relevant with reordering. Ignoring here.
    }

    // 1. This callback is called when a ViewHolder is selected.
    //    We highlight the ViewHolder here.
    onSelectedChanged(viewHolder: ViewHolder | null, actionState: number): void {
      if (actionState === ACTION_STATE_DRAG && viewHolder != null && this.helper != null) {
        // viewHolder?.itemView?.setBackgroundColor(colorMedium.toArgb())
        this.helper.highlighted.value = { position: viewHolder.adapterPosition, color: colorMedium };
      }
    }

    clearView(recyclerView: Adapter<Reorderable>, _viewHolder: ViewHolder): void {
      // viewHolder.itemView.background = null
      if (this.helper != null) this.helper.highlighted.value = null;
      const adapter = adapterOf<T>(recyclerView);
      if (this.movedItem != null && this.finalTo != null) {
        adapter.onItemMoved(nn(this.movedItem), nn(this.finalTo));
      }
      adapter.onReorderInternalList();

      this.movedItem = null;
      this.finalTo = null;
    }
  })();
  const helper = new ItemTouchHelper(simpleItemTouchCallback);
  simpleItemTouchCallback.helper = helper;
  return helper;
}

/** `RecyclerView.adapter<T>()` */
function adapterOf<T extends Reorderable>(recyclerView: Adapter<Reorderable> | null): Adapter<T> {
  return (recyclerView as Adapter<T> | null) ?? error('Adapter not set or wrong adapter set to recyclerview.');
}

export const ReorderButton = composable(function ReorderButton({
  modifier = Modifier,
  onClick,
}: {
  modifier?: ModifierImpl;
  onClick: () => void;
}) {
  return (
    <CircleButtonFilled modifier={modifier.testTag('reorder_button')} icon={R.drawable.ic_reorder} onClick={onClick} />
  );
});

function calculateOrderNum<T extends Reorderable>(itemsInNewOrder: readonly unknown[], to: number): number {
  // `as? T` — unchecked casts (T is erased)
  const itemBefore = getOrNull(itemsInNewOrder, to - 1) as T | null;
  const itemAfter = getOrNull(itemsInNewOrder, to + 1) as T | null;

  if (itemBefore != null && itemAfter != null) {
    return numberBetween(itemBefore.getItemOrderNum(), itemAfter.getItemOrderNum());
  } else if (itemBefore != null && itemAfter == null) {
    // It's last in it's priority
    return itemBefore.getItemOrderNum() + 1;
  } else if (itemBefore == null && itemAfter != null) {
    // It's first in it's priority
    return itemAfter.getItemOrderNum() - 1;
  } else {
    return 0.0;
  }
}
