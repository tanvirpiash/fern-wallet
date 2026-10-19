/**
 * BasicTextField / TextFieldValue / KeyboardOptions / FocusRequester / LocalFocusManager.
 *
 *   BasicTextField(value = tfv, onValueChange = { … }, textStyle = …, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number))
 *   -> <BasicTextField value={tfv} onValueChange={(v) => …} textStyle={…} keyboardOptions={KeyboardOptions({ keyboardType: KeyboardType.Number })} />
 *   val focus = remember { FocusRequester() }; Modifier.focusRequester(focus); focus.requestFocus()
 *   -> const focus = remember(() => new FocusRequester()); Modifier.focusRequester(focus); focus.requestFocus()
 */
import React, { useEffect, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  TextInput,
  type KeyboardTypeOptions,
  type ReturnKeyTypeOptions,
  type TextInputProps,
} from 'react-native';
import { compositionLocalOf } from './runtime';

type TextInputHandle = React.ComponentRef<typeof TextInput>;
import { TextStyle } from './text';
import type { Brush } from './ui/graphics';
import { Modifier, type ModifierImpl } from './ui/Modifier';
import { ModifiedView } from './ui/ModifiedView';

export class TextRange {
  constructor(
    readonly start: number,
    readonly end: number = start,
  ) {}

  static readonly Zero = new TextRange(0, 0);

  get collapsed(): boolean {
    return this.start === this.end;
  }

  get min(): number {
    return Math.min(this.start, this.end);
  }

  get max(): number {
    return Math.max(this.start, this.end);
  }

  equals(o: unknown): boolean {
    return o instanceof TextRange && o.start === this.start && o.end === this.end;
  }
}

/** `TextFieldValue(text = "", selection = TextRange(0))` */
export class TextFieldValue {
  readonly text: string;
  readonly selection: TextRange;

  constructor(text = '', selection: TextRange = new TextRange(text.length)) {
    this.text = text;
    this.selection = selection;
  }

  copy(p: { text?: string; selection?: TextRange }): TextFieldValue {
    return new TextFieldValue(p.text ?? this.text, p.selection ?? this.selection);
  }

  equals(o: unknown): boolean {
    return o instanceof TextFieldValue && o.text === this.text && this.selection.equals(o.selection);
  }
}

export enum KeyboardType {
  Text = 'Text',
  Ascii = 'Ascii',
  Number = 'Number',
  Phone = 'Phone',
  Uri = 'Uri',
  Email = 'Email',
  Password = 'Password',
  NumberPassword = 'NumberPassword',
  Decimal = 'Decimal',
}

/** Compose `KeyboardType` → RN `keyboardType` (secure entry comes from `visualTransformation`, as in Compose). */
const RN_KEYBOARD_TYPE: Record<KeyboardType, KeyboardTypeOptions> = {
  [KeyboardType.Text]: 'default',
  [KeyboardType.Ascii]: 'ascii-capable',
  [KeyboardType.Number]: 'numeric',
  [KeyboardType.Phone]: 'phone-pad',
  [KeyboardType.Uri]: 'url',
  [KeyboardType.Email]: 'email-address',
  [KeyboardType.Password]: 'default',
  [KeyboardType.NumberPassword]: 'number-pad',
  [KeyboardType.Decimal]: 'decimal-pad',
};

export enum ImeAction {
  Default = 'default',
  None = 'none',
  Go = 'go',
  Search = 'search',
  Send = 'send',
  Previous = 'previous',
  Next = 'next',
  Done = 'done',
}

export enum KeyboardCapitalization {
  None = 'none',
  Characters = 'characters',
  Words = 'words',
  Sentences = 'sentences',
}

export interface KeyboardOptions {
  readonly capitalization: KeyboardCapitalization;
  readonly autoCorrect: boolean;
  readonly keyboardType: KeyboardType;
  readonly imeAction: ImeAction;
}

/** `KeyboardOptions(…)` */
export function KeyboardOptions(p: Partial<KeyboardOptions> = {}): KeyboardOptions {
  return {
    capitalization: p.capitalization ?? KeyboardCapitalization.None,
    autoCorrect: p.autoCorrect ?? true,
    keyboardType: p.keyboardType ?? KeyboardType.Text,
    imeAction: p.imeAction ?? ImeAction.Default,
  };
}
KeyboardOptions.Default = KeyboardOptions();

export interface KeyboardActionScope {
  defaultKeyboardAction(imeAction: ImeAction): void;
}

export interface KeyboardActions {
  readonly onDone?: (scope: KeyboardActionScope) => void;
  readonly onGo?: (scope: KeyboardActionScope) => void;
  readonly onNext?: (scope: KeyboardActionScope) => void;
  readonly onPrevious?: (scope: KeyboardActionScope) => void;
  readonly onSearch?: (scope: KeyboardActionScope) => void;
  readonly onSend?: (scope: KeyboardActionScope) => void;
  /** `KeyboardActions(onAny = { })` — used for every IME action */
  readonly onAny?: (scope: KeyboardActionScope) => void;
}

/** `KeyboardActions(onDone = { … })` */
export function KeyboardActions(p: KeyboardActions = {}): KeyboardActions {
  return p;
}
KeyboardActions.Default = KeyboardActions();

export interface VisualTransformation {
  readonly secure: boolean;
}

export const VisualTransformation = {
  None: { secure: false } as VisualTransformation,
};

export function PasswordVisualTransformation(): VisualTransformation {
  return { secure: true };
}

// ---------------------------------------------------------------- focus

export class FocusRequester {
  /** @internal */
  input: TextInputHandle | null = null;
  private pending = false;

  requestFocus(): void {
    if (this.input) this.input.focus();
    else this.pending = true;
  }

  freeFocus(): boolean {
    this.input?.blur();
    return true;
  }

  captureFocus(): boolean {
    return true;
  }

  /** @internal */
  attach(input: TextInputHandle | null): void {
    this.input = input;
    if (input && this.pending) {
      this.pending = false;
      setTimeout(() => input.focus(), 50);
    }
  }

  static readonly Default = new FocusRequester();
}

export interface FocusManager {
  clearFocus(force?: boolean): void;
  moveFocus(direction: unknown): boolean;
}

export const LocalFocusManager = compositionLocalOf<FocusManager>(() => ({
  clearFocus: () => Keyboard.dismiss(),
  moveFocus: () => false,
}));

export interface SoftwareKeyboardController {
  show(): void;
  hide(): void;
}

export const LocalSoftwareKeyboardController = compositionLocalOf<SoftwareKeyboardController | null>(() => ({
  show: () => undefined,
  hide: () => Keyboard.dismiss(),
}));

export const FocusDirection = { Next: 'next', Previous: 'previous', Down: 'down', Up: 'up' } as const;

// ---------------------------------------------------------------- BasicTextField

export interface BasicTextFieldProps {
  value: TextFieldValue | string;
  onValueChange: ((v: TextFieldValue) => void) | ((v: string) => void);
  modifier?: ModifierImpl;
  enabled?: boolean;
  readOnly?: boolean;
  textStyle?: TextStyle;
  keyboardOptions?: KeyboardOptions;
  keyboardActions?: KeyboardActions;
  singleLine?: boolean;
  maxLines?: number;
  minLines?: number;
  visualTransformation?: VisualTransformation;
  cursorBrush?: Brush;
  placeholder?: string;
  placeholderColor?: string;
  decorationBox?: (innerTextField: () => ReactNode) => ReactNode;
}

export function BasicTextField(props: BasicTextFieldProps): ReactNode {
  const {
    value,
    onValueChange,
    modifier = Modifier,
    enabled = true,
    readOnly = false,
    textStyle = TextStyle.Default,
    keyboardOptions = KeyboardOptions.Default,
    keyboardActions = KeyboardActions.Default,
    singleLine = false,
    maxLines,
    visualTransformation = VisualTransformation.None,
    cursorBrush,
    placeholder,
    placeholderColor,
    decorationBox,
  } = props;
  const isTfv = value instanceof TextFieldValue;
  const text = isTfv ? value.text : value;
  const inputRef = useRef<TextInputHandle | null>(null);
  const focusRequester = modifier.find('focusRequester')?.requester as FocusRequester | undefined;
  const onFocusChanged = modifier.find('onFocusChanged')?.cb;

  useEffect(() => {
    focusRequester?.attach(inputRef.current);
    return () => focusRequester?.attach(null);
  }, [focusRequester]);

  const rnStyle = textStyle.toRN();
  const ime = keyboardOptions.imeAction;
  const scope: KeyboardActionScope = { defaultKeyboardAction: () => Keyboard.dismiss() };

  const onSubmit = () => {
    if (keyboardActions.onAny) {
      keyboardActions.onAny(scope);
      return;
    }
    switch (ime) {
      case ImeAction.Done:
        (keyboardActions.onDone ?? (() => Keyboard.dismiss()))(scope);
        break;
      case ImeAction.Go:
        keyboardActions.onGo?.(scope);
        break;
      case ImeAction.Next:
        keyboardActions.onNext?.(scope);
        break;
      case ImeAction.Previous:
        keyboardActions.onPrevious?.(scope);
        break;
      case ImeAction.Search:
        keyboardActions.onSearch?.(scope);
        break;
      case ImeAction.Send:
        keyboardActions.onSend?.(scope);
        break;
      default:
        keyboardActions.onDone?.(scope);
    }
  };

  const selection = isTfv ? { start: value.selection.min, end: value.selection.max } : undefined;

  const inputProps: TextInputProps = {
    value: text,
    editable: enabled && !readOnly,
    multiline: !singleLine && (maxLines == null || maxLines > 1),
    numberOfLines: maxLines,
    secureTextEntry: visualTransformation.secure,
    keyboardType: RN_KEYBOARD_TYPE[keyboardOptions.keyboardType],
    autoCapitalize: keyboardOptions.capitalization,
    autoCorrect: keyboardOptions.autoCorrect,
    returnKeyType: (ime === ImeAction.Default || ime === ImeAction.None ? undefined : ime) as
      | ReturnKeyTypeOptions
      | undefined,
    submitBehavior: singleLine || ime !== ImeAction.Default ? 'blurAndSubmit' : 'newline',
    onSubmitEditing: onSubmit,
    cursorColor: cursorBrush?.fallbackColor.toRN(),
    selectionColor: cursorBrush ? cursorBrush.fallbackColor.copy({ alpha: 0.3 }).toRN() : undefined,
    placeholder,
    placeholderTextColor: placeholderColor,
    selection,
    onFocus: () => onFocusChanged?.({ isFocused: true, hasFocus: true }),
    onBlur: () => onFocusChanged?.({ isFocused: false, hasFocus: false }),
    onChangeText: (t: string) => {
      if (isTfv) (onValueChange as (v: TextFieldValue) => void)(new TextFieldValue(t, new TextRange(t.length)));
      else (onValueChange as (v: string) => void)(t);
    },
    onSelectionChange: isTfv
      ? (e) => {
          const s = e.nativeEvent.selection;
          const current = value as TextFieldValue;
          if (s.start !== current.selection.start || s.end !== current.selection.end) {
            (onValueChange as (v: TextFieldValue) => void)(current.copy({ selection: new TextRange(s.start, s.end) }));
          }
        }
      : undefined,
    style: [{ padding: 0, margin: 0, textAlignVertical: 'center', minWidth: 1 }, rnStyle],
    underlineColorAndroid: 'transparent',
  };

  const input = () => <TextInput ref={inputRef} {...inputProps} />;

  return <ModifiedView modifier={modifier} leaf={() => (decorationBox ? decorationBox(input) : input())} />;
}
