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
        opacity: disabled ? 0.45 : 1,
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
      {trailing ?? (onPress && !disabled ? <Icon icon={Icons.ChevronRight} size={18} color="textSubtle" /> : null)}
    </Tappable>
  );
}
