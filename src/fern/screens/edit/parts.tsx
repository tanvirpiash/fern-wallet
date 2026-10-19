/**
 * Area-local building blocks for the "edit" Fresh UI screens (Edit transaction, Categories, Budgets).
 *
 * - `EditIcons`: Lucide glyphs the curated `Icons` set doesn't have yet (deep imports, like `@ivy/fern/ui/icons`).
 * - `FieldGroup` + `FieldRow`: a card of tappable "label / value" rows (form fields that open a picker or sheet).
 * - `groupedRowStyle`: card-grouped rows rendered item by item (FlatList friendly).
 * - `modalDataOf`: the legacy `CategoryModalData` value the Categories VM expects (the legacy modal module is UI, so
 *   only its type is imported).
 */
import { Children, Fragment, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import ArrowDownWideNarrowIcon from 'lucide-react-native/icons/arrow-down-wide-narrow';
import ListOrderedIcon from 'lucide-react-native/icons/list-ordered';
import NotebookPenIcon from 'lucide-react-native/icons/notebook-pen';
import type { Category } from '@ivy/data/model/Category';
import { Divider, FText, Icon, Icons, Tappable, useFern, type FernIcon } from '@ivy/fern/ui';
import { UUID } from '@ivy/kotlin/UUID';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';

export const EditIcons = {
  Description: NotebookPenIcon,
  SortBy: ArrowDownWideNarrowIcon,
  Reorder: ListOrderedIcon,
} as const satisfies Record<string, FernIcon>;

/** Kotlin `CategoryModalData(category)` (random id, `autoFocusKeyboard` true by default). */
export function modalDataOf(category: Category | null, autoFocusKeyboard: boolean = true): CategoryModalData {
  return { category, id: UUID.randomUUID(), autoFocusKeyboard };
}

// ---------------------------------------------------------------- FieldGroup / FieldRow

/** A surface card holding `FieldRow`s, separated by inset hairlines. */
export function FieldGroup({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }): ReactNode {
  const { colors, radius } = useFern();
  const rows = Children.toArray(children);
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.l,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      {rows.map((row, i) => (
        <Fragment key={i}>
          {i > 0 && <Divider inset={72} />}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

/** Neutral icon tile, same footprint as `ItemIcon size="m"`. */
export function FieldIcon({ icon, color = 'text' }: { icon: FernIcon; color?: string }): ReactNode {
  const { colors, radius } = useFern();
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon icon={icon} size={20} color={color} />
    </View>
  );
}

export interface FieldRowProps {
  /** small label above the value ("Pay with", "Category"…) */
  label: string;
  /** the value; `placeholder` styles it as a call to action ("Add category") */
  value: string;
  placeholder?: boolean;
  leading: ReactNode;
  /** extra content under the value (tag chips, …) */
  below?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  /** multi-line values (description) */
  valueLines?: number;
}

export function FieldRow({
  label,
  value,
  placeholder,
  leading,
  below,
  trailing,
  onPress,
  disabled,
  valueLines = 1,
}: FieldRowProps): ReactNode {
  const { space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      disabled={disabled || !onPress}
      scale={false}
      accessibilityLabel={`${label}: ${value}`}
      accessibilityRole="button"
      style={{
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
        paddingHorizontal: space.l,
        paddingVertical: space.m,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {leading}
      <View style={{ flex: 1, gap: 2 }}>
        <FText variant="caption" color="textMuted" numberOfLines={1}>
          {label}
        </FText>
        <FText
          variant={placeholder ? 'body' : 'bodyStrong'}
          color={placeholder ? 'primary' : 'text'}
          numberOfLines={valueLines}
        >
          {value}
        </FText>
        {below}
      </View>
      {trailing ?? (onPress && !disabled ? <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" /> : null)}
    </Tappable>
  );
}

// ---------------------------------------------------------------- grouped list rows

/** Card-grouped list rows rendered one FlatList item at a time: radius on the ends, hairline between rows. */
export function groupedRowStyle(
  index: number,
  count: number,
  colors: { surface: string; border: string },
  r: number,
): ViewStyle {
  const first = index === 0;
  const last = index === count - 1;
  return {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: first ? 1 : 0,
    borderBottomWidth: 1,
    borderTopLeftRadius: first ? r : 0,
    borderTopRightRadius: first ? r : 0,
    borderBottomLeftRadius: last ? r : 0,
    borderBottomRightRadius: last ? r : 0,
    overflow: 'hidden',
  };
}
