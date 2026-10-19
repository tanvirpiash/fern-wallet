/**
 * Area-local helpers for the "misc" Fresh UI screens (search, features, attributions).
 *
 * - Extra Lucide glyphs that the curated `Icons` set doesn't have yet (deep imports, like `@ivy/fern/ui/icons`).
 * - `GroupedRow`: one row of a card-grouped list rendered item-by-item (FlatList friendly).
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import ToggleRightIcon from 'lucide-react-native/icons/toggle-right';
import { Divider, useFern, type FernIcon } from '@ivy/fern/ui';

export const MiscIcons = {
  Toggle: ToggleRightIcon,
} as const satisfies Record<string, FernIcon>;

export type GroupPosition = 'single' | 'first' | 'middle' | 'last';

export function groupPosition(index: number, count: number): GroupPosition {
  if (count <= 1) return 'single';
  if (index === 0) return 'first';
  if (index === count - 1) return 'last';
  return 'middle';
}

/**
 * A row that is part of a card group: the first row rounds the top corners, the last the bottom ones, rows in
 * between are separated by an inset hairline. Lets a FlatList render "one card per section" row by row.
 */
export function GroupedRow({
  position,
  dividerInset = 0,
  style,
  children,
}: {
  position: GroupPosition;
  /** left inset of the hairline above this row (to line up with the row text) */
  dividerInset?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}): ReactNode {
  const { colors, radius } = useFern();
  const top = position === 'single' || position === 'first';
  const bottom = position === 'single' || position === 'last';
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderTopWidth: top ? 1 : 0,
          borderBottomWidth: bottom ? 1 : 0,
          borderTopLeftRadius: top ? radius.l : 0,
          borderTopRightRadius: top ? radius.l : 0,
          borderBottomLeftRadius: bottom ? radius.l : 0,
          borderBottomRightRadius: bottom ? radius.l : 0,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {!top && <Divider inset={dividerInset} />}
      {children}
    </View>
  );
}

/** Text after the scheme, without a trailing slash: `https://fonts.google.com/icons` -> `fonts.google.com/icons`. */
export function displayUrl(url: string): string {
  return url.replace(/^[a-z]+:\/\//i, '').replace(/\/$/, '');
}
