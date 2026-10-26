/**
 * Fern text inputs: TextField, SearchField.
 */
import { useState, type ReactNode, type Ref, useId } from 'react';
import {
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputInstance,
  type ReturnKeyTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { FText, Icon, Tappable } from './primitives';
import { useFern } from './theme/FernTheme';
import { fieldHeight } from './theme/tokens';

/** Multiline `TextField` minimum height. */
const MULTILINE_HEIGHT = 96;
/** `TextField` border (transparent until focused or in error). */
const FIELD_BORDER = 1.5;

export interface TextFieldProps {
  value: string;
  onChangeText: (v: string) => void;
  label?: string;
  placeholder?: string;
  hint?: string;
  error?: string | null;
  icon?: FernIcon;
  trailing?: ReactNode;
  multiline?: boolean;
  autoFocus?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  maxLength?: number;
  editable?: boolean;
  inputRef?: Ref<TextInputInstance>;
  style?: StyleProp<ViewStyle>;
}

export function TextField({
  value,
  onChangeText,
  label,
  placeholder,
  hint,
  error,
  icon,
  trailing,
  multiline,
  autoFocus,
  keyboardType,
  autoCapitalize = 'sentences',
  returnKeyType,
  onSubmitEditing,
  maxLength,
  editable = true,
  inputRef,
  style,
}: TextFieldProps): ReactNode {
  const { colors, radius, type, space } = useFern();
  const [focused, setFocused] = useState(false);
  // the label above the field names it for a screen reader (else it read only the text or the placeholder)
  const labelId = useId();
  const borderColor = error ? colors.danger : focused ? colors.primary : 'transparent';
  return (
    <View style={[{ gap: space.s }, style]}>
      {label != null && (
        <FText variant="label" color="textMuted" nativeID={labelId}>
          {label}
        </FText>
      )}
      <View
        style={{
          minHeight: multiline ? MULTILINE_HEIGHT : fieldHeight,
          borderRadius: radius.m,
          backgroundColor: colors.surfaceAlt,
          borderWidth: FIELD_BORDER,
          borderColor,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          paddingHorizontal: space.l - FIELD_BORDER,
          gap: space.s,
          opacity: editable ? 1 : 0.6,
        }}
      >
        {icon && (
          // multiline: centered on the first text line (padding m + (line 22 − icon 20) / 2)
          <View style={{ paddingTop: multiline ? space.m + 1 - FIELD_BORDER : 0 }}>
            <Icon icon={icon} size={20} color={focused ? 'primary' : 'textSubtle'} />
          </View>
        )}
        <TextInput
          ref={inputRef}
          accessibilityLabelledBy={label != null ? labelId : undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSubtle}
          multiline={multiline}
          autoFocus={autoFocus}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          maxLength={maxLength}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={colors.primary}
          cursorColor={colors.primary}
          style={[
            type.body,
            {
              flex: 1,
              color: colors.text,
              paddingVertical: multiline ? space.m - FIELD_BORDER : 0,
              minHeight: multiline ? MULTILINE_HEIGHT - FIELD_BORDER * 2 : undefined,
              textAlignVertical: multiline ? 'top' : 'center',
            },
          ]}
        />
        {trailing}
      </View>
      {(error || hint) && (
        <FText variant="caption" color={error ? 'danger' : 'textSubtle'}>
          {error || hint}
        </FText>
      )}
    </View>
  );
}

export function SearchField({
  value,
  onChangeText,
  placeholder = 'Search',
  autoFocus,
  style,
}: {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}): ReactNode {
  const { colors, radius, type, space } = useFern();
  return (
    <View
      style={[
        {
          height: fieldHeight,
          borderRadius: radius.m,
          backgroundColor: colors.surfaceAlt,
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: space.l,
          paddingRight: space.xs,
          gap: space.s,
        },
        style,
      ]}
    >
      <Icon icon={Icons.Search} size={20} color="textSubtle" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        autoFocus={autoFocus}
        autoCapitalize="none"
        returnKeyType="search"
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        style={[type.body, { flex: 1, color: colors.text, paddingVertical: 0 }]}
      />
      {value.length > 0 && (
        <Tappable
          onPress={() => onChangeText('')}
          borderless
          hitSlop={space.xs}
          accessibilityLabel="Clear search"
          style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon icon={Icons.Close} size={18} color="textMuted" />
        </Tappable>
      )}
    </View>
  );
}
