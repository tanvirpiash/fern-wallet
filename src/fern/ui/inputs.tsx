/**
 * Fern text inputs: TextField, SearchField — Material 3's filled text field (Expo UI, Compose) in Manrope: the label
 * floats inside the field, the hint / error sits under it. Controlled like a React Native `TextInput` (`value` +
 * `onChangeText`): the field keeps its text natively and takes `value` again only when it changes from outside (a
 * reset, "clear search").
 */
import type { TextFieldKeyboardActions, TextFieldKeyboardOptions, TextFieldRef } from '@expo/ui/jetpack-compose';
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  View,
  type KeyboardTypeOptions,
  type ReturnKeyTypeOptions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { composeModifiers, composeTextStyle, composeViews, useComposeState } from './compose';
import { GlyphView } from './glyphView';
import type { FernIcon } from './icons';
import { Icons } from './icons';
import { MaterialHost } from './materialHost';
import { useOutsideTappable } from './primitives';
import { useFern } from './theme/FernTheme';

/** What a screen can do with a field (`inputRef`): focus it (e.g. the title after the amount). */
export type TextFieldHandle = TextFieldRef;

export interface TextFieldProps {
  value: string;
  onChangeText: (v: string) => void;
  label?: string;
  placeholder?: string;
  hint?: string;
  error?: string | null;
  icon?: FernIcon;
  multiline?: boolean;
  autoFocus?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  returnKeyType?: ReturnKeyTypeOptions;
  onSubmitEditing?: () => void;
  maxLength?: number;
  editable?: boolean;
  inputRef?: Ref<TextFieldHandle>;
  style?: StyleProp<ViewStyle>;
}

function keyboardTypeOf(type: KeyboardTypeOptions | undefined): TextFieldKeyboardOptions['keyboardType'] {
  switch (type) {
    case 'numeric':
    case 'number-pad':
      return 'number';
    case 'decimal-pad':
      return 'decimal';
    case 'email-address':
      return 'email';
    case 'phone-pad':
      return 'phone';
    case 'url':
      return 'uri';
    default:
      return 'text';
  }
}

type ImeAction = NonNullable<TextFieldKeyboardOptions['imeAction']>;

function imeActionOf(returnKey: ReturnKeyTypeOptions | undefined): ImeAction {
  switch (returnKey) {
    case 'done':
    case 'go':
    case 'next':
    case 'search':
    case 'send':
    case 'previous':
    case 'none':
      return returnKey;
    default:
      return 'default';
  }
}

/** The keyboard action that submits (`onSubmitEditing`) for an IME action. */
function submitAction(action: ImeAction, submit: (() => void) | undefined): TextFieldKeyboardActions | undefined {
  if (submit == null) return undefined;
  switch (action) {
    case 'go':
      return { onGo: submit };
    case 'next':
      return { onNext: submit };
    case 'search':
      return { onSearch: submit };
    case 'send':
      return { onSend: submit };
    case 'previous':
      return { onPrevious: submit };
    default:
      return { onDone: submit };
  }
}

/**
 * The text a Compose field shows for a controlled `value`: native state seeded with it, written again whenever
 * `value` differs from what the field last reported — an outside change (a reset), or an edit the screen didn't take
 * (a digits-only field ignoring "."). The field shows each keystroke natively before it's reported, so every report
 * is checked after the screen's update, also when `value` stayed the same.
 */
function useFieldText(value: string, onChangeText: (v: string) => void) {
  const text = useComposeState(value);
  const reported = useRef(value);
  // a report renders the field again (also when `value` stays the same), so the check below runs after each one
  const [, setReports] = useState(0);
  useEffect(() => {
    if (value === reported.current) return;
    reported.current = value;
    text.set(value);
  });
  const onValueChange = (v: string): void => {
    reported.current = v;
    setReports((n) => n + 1);
    onChangeText(v);
  };
  /** empties the field itself too (a button outside the text) */
  const clear = (): void => {
    reported.current = '';
    text.set('');
    onChangeText('');
  };
  return { text, onValueChange, clear };
}

export function TextField({
  value,
  onChangeText,
  label,
  placeholder,
  hint,
  error,
  icon,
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
  useOutsideTappable('TextField');
  const { colors, type } = useFern();
  const views = composeViews();
  const field = useFieldText(value, onChangeText);
  const ime = imeActionOf(returnKeyType);
  const support = error || hint;
  return (
    <View style={style}>
      <MaterialHost matchContents={{ vertical: true }}>
        <views.TextField
          ref={inputRef}
          value={field.text}
          onValueChange={field.onValueChange}
          autoFocus={autoFocus}
          enabled={editable}
          singleLine={!multiline}
          minLines={multiline ? 3 : 1}
          maxLength={maxLength}
          isError={error != null && error !== ''}
          textStyle={composeTextStyle(type.body)}
          keyboardOptions={{
            keyboardType: keyboardTypeOf(keyboardType),
            capitalization: autoCapitalize,
            imeAction: ime,
          }}
          keyboardActions={submitAction(ime, onSubmitEditing)}
          modifiers={[composeModifiers().fillMaxWidth()]}
        >
          {label != null && (
            <views.TextField.Label>
              <views.Text style={composeTextStyle(type.label)}>{label}</views.Text>
            </views.TextField.Label>
          )}
          {placeholder != null && (
            <views.TextField.Placeholder>
              <views.Text style={composeTextStyle(type.body)}>{placeholder}</views.Text>
            </views.TextField.Placeholder>
          )}
          {icon && (
            <views.TextField.LeadingIcon>
              <GlyphView icon={icon} size={20} color={colors.textMuted} />
            </views.TextField.LeadingIcon>
          )}
          {support && (
            <views.TextField.SupportingText>
              <views.Text style={composeTextStyle(type.caption)}>{support}</views.Text>
            </views.TextField.SupportingText>
          )}
        </views.TextField>
      </MaterialHost>
    </View>
  );
}

/** A search field: Material 3's filled text field with a search glyph and a clear button while it has text. */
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
  useOutsideTappable('SearchField');
  const { colors, type } = useFern();
  const views = composeViews();
  const field = useFieldText(value, onChangeText);
  return (
    <View style={style}>
      <MaterialHost matchContents={{ vertical: true }}>
        <views.TextField
          value={field.text}
          onValueChange={field.onValueChange}
          autoFocus={autoFocus}
          singleLine
          textStyle={composeTextStyle(type.body)}
          keyboardOptions={{ capitalization: 'none', imeAction: 'search' }}
          modifiers={[composeModifiers().fillMaxWidth()]}
        >
          <views.TextField.Placeholder>
            <views.Text style={composeTextStyle(type.body)}>{placeholder}</views.Text>
          </views.TextField.Placeholder>
          <views.TextField.LeadingIcon>
            <GlyphView icon={Icons.Search} size={20} color={colors.textSubtle} />
          </views.TextField.LeadingIcon>
          {value.length > 0 && (
            <views.TextField.TrailingIcon>
              <views.IconButton
                onClick={field.clear}
                modifiers={[composeModifiers().semantics({ contentDescription: 'Clear search' })]}
              >
                <GlyphView icon={Icons.Close} size={18} color={colors.textMuted} />
              </views.IconButton>
            </views.TextField.TrailingIcon>
          )}
        </views.TextField>
      </MaterialHost>
    </View>
  );
}
