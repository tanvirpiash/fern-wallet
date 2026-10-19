import { Fragment, type ReactNode } from 'react';
import { FlowRow } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Arrangement } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';

/**
 * NOTE(port): Kotlin uses a custom `Layout { measurables, constraints -> … }` that wraps items into rows
 * (every row is as tall as the tallest item). Approximated with `FlowRow` using the same horizontal /
 * vertical margins as gaps; rows are sized by their own tallest item.
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const WrapContentRow = composable(function WrapContentRow<T>({
  modifier = Modifier,
  items,
  verticalMarginBetweenRows = 8,
  horizontalMarginBetweenItems = 8,
  ItemContent,
}: {
  modifier?: ModifierImpl;
  items: readonly T[];
  verticalMarginBetweenRows?: Dp;
  horizontalMarginBetweenItems?: Dp;
  ItemContent: (item: T) => ReactNode;
}) {
  if (items.length === 0) return null;

  return (
    <FlowRow
      modifier={modifier}
      horizontalArrangement={Arrangement.spacedBy(horizontalMarginBetweenItems)}
      verticalArrangement={Arrangement.spacedBy(verticalMarginBetweenRows)}
    >
      {items.map((item, index) => (
        <Fragment key={index}>{ItemContent(item)}</Fragment>
      ))}
    </FlowRow>
  );
}) as <T>(props: {
  modifier?: ModifierImpl;
  items: readonly T[];
  verticalMarginBetweenRows?: Dp;
  horizontalMarginBetweenItems?: Dp;
  ItemContent: (item: T) => ReactNode;
}) => ReactNode;

// @Preview PreviewWrapContentRow omitted
