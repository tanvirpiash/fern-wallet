/**
 * Fern charts: Donut (tappable segments, center content) and Legend.
 */
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { stringResource } from '@ivy/compose/resources';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { R as Res } from '@ivy/R';
import { ColorDot, FText, Tappable } from './primitives';
import { useFern } from './theme/FernTheme';

export interface DonutSegment {
  readonly key: string;
  readonly value: number;
  /** `#RRGGBB` (user color via `argbToHex`, or `colors.chart[i]`) */
  readonly color: string;
  readonly label?: string;
}

const GAP_RAD = 0.035;

/**
 * Share of `amount` in `total` as `R.string.percent` with 2 decimals (`12.34%`), `0%` when the total is 0 (Kotlin
 * `PercentText`: `(amount / totalAmount * 100).format(2)`). Used by `Legend`, the `Donut` summary and the reports.
 */
export function percentOf(amount: number, total: number): string {
  return stringResource(Res.string.percent, total !== 0 ? format((amount / total) * 100, 2) : '0');
}

function point(cx: number, cy: number, r: number, a: number): string {
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
}

function sectorPath(cx: number, cy: number, R: number, r: number, a0: number, a1: number): string {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${point(cx, cy, R, a0)}`,
    `A ${R} ${R} 0 ${large} 1 ${point(cx, cy, R, a1)}`,
    `L ${point(cx, cy, r, a1)}`,
    `A ${r} ${r} 0 ${large} 0 ${point(cx, cy, r, a0)}`,
    'Z',
  ].join(' ');
}

/**
 * `selectedKey` enlarges that segment and fades the others; `onSelect(key | null)` toggles, `onLongPress(key)` gets a
 * long press on a segment. `children` render in the hole (total, selected amount…). Screen readers get the chart as
 * one image ("Food 40.12%, Rent 35.00%…", or `accessibilityLabel`) with one "select" action per segment.
 */
export function Donut({
  segments,
  size = 240,
  thickness = 28,
  selectedKey = null,
  onSelect,
  onLongPress,
  accessibilityLabel,
  children,
  style,
}: {
  segments: readonly DonutSegment[];
  size?: number;
  thickness?: number;
  selectedKey?: string | null;
  onSelect?: (key: string | null) => void;
  onLongPress?: (key: string) => void;
  /** overrides the generated "label share%" summary */
  accessibilityLabel?: string;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors } = useFern();
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  const cx = size / 2;
  const cy = size / 2;
  const R = size / 2 - 6;
  const r = R - thickness;
  const visible = segments.filter((s) => s.value > 0);
  const gap = visible.length > 1 ? GAP_RAD : 0;

  const sweeps = visible.map((s) => (s.value / total) * Math.PI * 2);
  const summary =
    accessibilityLabel ??
    (total > 0 ? visible.map((s) => `${s.label ?? s.key} ${percentOf(s.value, total)}`).join(', ') : 'Empty chart');
  const a11yActions = onSelect
    ? visible.map((s) => ({ name: `select:${s.key}`, label: `Select ${s.label ?? s.key}` }))
    : undefined;

  const arcs = visible.map((s, i) => {
    const start = -Math.PI / 2 + sweeps.slice(0, i).reduce((a, b) => a + b, 0);
    return { s, a0: start + gap / 2, a1: start + sweeps[i] - gap / 2, sweep: sweeps[i] };
  });

  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        accessibilityActions={a11yActions}
        onAccessibilityAction={(e) => {
          const name = e.nativeEvent.actionName;
          if (onSelect && name.startsWith('select:')) {
            const key = name.slice('select:'.length);
            onSelect(selectedKey === key ? null : key);
          }
        }}
        style={{ position: 'absolute', width: size, height: size }}
      >
        <Svg width={size} height={size}>
          {total <= 0 ? (
            <Path d={sectorPath(cx, cy, R, r, -Math.PI / 2, Math.PI * 1.5 - 0.0001)} fill={colors.surfaceAlt} />
          ) : (
            <G>
              {arcs.map(({ s, a0, a1, sweep }) => {
                const selected = selectedKey === s.key;
                const dim = selectedKey != null && !selected;
                const grow = selected ? 6 : 0;
                const d =
                  sweep >= Math.PI * 2 - 0.001
                    ? `${sectorPath(cx, cy, R + grow, r, -Math.PI / 2, Math.PI / 2)} ${sectorPath(cx, cy, R + grow, r, Math.PI / 2, Math.PI * 1.5)}`
                    : sectorPath(cx, cy, R + grow, r - grow / 2, a0, Math.max(a0 + 0.001, a1));
                return (
                  <Path
                    key={s.key}
                    d={d}
                    fill={s.color}
                    opacity={dim ? 0.32 : 1}
                    onPress={onSelect ? () => onSelect(selected ? null : s.key) : undefined}
                    onLongPress={onLongPress ? () => onLongPress(s.key) : undefined}
                  />
                );
              })}
            </G>
          )}
        </Svg>
      </View>
      <View style={{ width: r * 2 - 16, alignItems: 'center' }} pointerEvents="box-none">
        {children}
      </View>
    </View>
  );
}

/**
 * Legend rows for donut segments: dot, label, share (`percentOf`, 2 decimals like Kotlin) and value text. `total`
 * defaults to the sum of the positive segment values.
 */
export function Legend({
  segments,
  formatValue,
  total: totalProp,
  selectedKey = null,
  onSelect,
}: {
  segments: readonly DonutSegment[];
  formatValue: (value: number) => string;
  /** the 100% base (e.g. the report's `totalAmount`) */
  total?: number;
  selectedKey?: string | null;
  onSelect?: (key: string | null) => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const total = totalProp ?? segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  return (
    <View style={{ gap: space.xs }}>
      {segments.map((s) => {
        const selected = selectedKey === s.key;
        const pct = percentOf(s.value, total);
        return (
          <Tappable
            key={s.key}
            onPress={onSelect ? () => onSelect(selected ? null : s.key) : undefined}
            disabled={!onSelect}
            scale={false}
            accessibilityLabel={`${s.label ?? s.key} ${formatValue(s.value)} ${pct}`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.m,
              paddingHorizontal: space.m,
              paddingVertical: space.s + 2,
              borderRadius: radius.m,
              backgroundColor: selected ? colors.surfaceAlt : 'transparent',
            }}
          >
            <ColorDot color={s.color} size={12} />
            <FText variant="body" numberOfLines={1} style={{ flex: 1 }}>
              {s.label ?? s.key}
            </FText>
            <FText variant="amountS" color="textMuted">
              {pct}
            </FText>
            <FText variant="amountM" style={{ minWidth: 72, textAlign: 'right' }}>
              {formatValue(s.value)}
            </FText>
          </Tappable>
        );
      })}
    </View>
  );
}
