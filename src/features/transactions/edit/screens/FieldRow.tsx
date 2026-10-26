/**
 * `FieldRow`: a tappable "label / value" form row of the edit transaction screen (opens a picker or sheet); group them
 * in a `ListGroup inset={72}` with `ItemIcon` (or a `neutral` one) as `leading`.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { FText, Icon, Icons, Tappable, useFern } from '@fern/fern/ui';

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
  const row = (
    <Tappable
      onPress={onPress}
      disabled={disabled || !onPress}
      scale={false}
      accessibilityLabel={`${label}: ${value}`}
      accessibilityRole="button"
      style={{
        flex: 1,
        minHeight: 64,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
        paddingLeft: space.l,
        paddingRight: trailing != null ? 0 : space.l,
        paddingVertical: space.m,
      }}
    >
      {leading}
      <View style={{ flex: 1, gap: space.xxs }}>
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
      {trailing == null && onPress && !disabled ? (
        <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" />
      ) : null}
    </Tappable>
  );
  // a trailing control (e.g. "Reset exchange rate") sits next to the row, not inside it: a screen reader reaches it
  // on its own instead of only the row
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', opacity: disabled ? 0.45 : 1 }}>
      {row}
      {trailing != null && <View style={{ paddingLeft: space.m, paddingRight: space.l }}>{trailing}</View>}
    </View>
  );
}
