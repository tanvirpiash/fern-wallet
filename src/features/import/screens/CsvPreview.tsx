/**
 * Kotlin `csvTable`: the first 10 CSV rows (row 0 = header), fixed 140dp cells, horizontally scrollable.
 */
import { useMemo, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { FText, useFern } from '@ivy/fern/ui';
import type { CsvRow } from '../logic/columnMapping';

const CELL_WIDTH = 140;
const VISIBLE_ROWS = 10;

export function CsvPreview({ csv }: { csv: readonly CsvRow[] }): ReactNode {
  const { colors, radius } = useFern();
  const rows = useMemo(() => csv.slice(0, VISIBLE_ROWS), [csv]);
  return (
    <View
      style={{
        borderRadius: radius.l,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        overflow: 'hidden',
      }}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator nestedScrollEnabled>
        <View>
          {rows.map((row, index) => (
            <CsvRowView
              key={index}
              values={row.values}
              header={index === 0}
              striped={index % 2 === 0}
              last={index === rows.length - 1}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/** One row of cells. The card's own border closes the table, so the last row/cell draw no hairline of their own. */
export function CsvRowView({
  values,
  header,
  striped,
  last,
}: {
  values: readonly string[];
  header?: boolean;
  striped?: boolean;
  last?: boolean;
}): ReactNode {
  const { colors, space } = useFern();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: header ? colors.surfaceAlt : striped ? colors.bg : colors.surface,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      {values.map((value, i) => (
        <View
          key={i}
          style={{
            width: CELL_WIDTH,
            paddingHorizontal: space.s,
            paddingVertical: space.s,
            borderRightWidth: i === values.length - 1 ? 0 : 1,
            borderRightColor: colors.border,
          }}
        >
          <FText variant={header ? 'label' : 'caption'} color={header ? 'text' : 'textMuted'} numberOfLines={1}>
            {value === '' ? ' ' : value}
          </FText>
        </View>
      ))}
    </View>
  );
}
