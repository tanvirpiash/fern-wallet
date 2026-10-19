/**
 * NOTE(port): Kotlin wraps an Android `EditText` in `AndroidView`. Here the field is a `BasicTextField`
 * driven by an `EditText` stand-in (`EditText` below): the Kotlin `EditText.*` extension functions configure
 * that object exactly like they configure the Android view (input type -> keyboard options, IME action,
 * cursor color, selection). Like the Android view, the field is uncontrolled: `initialText` is only read once.
 * `highlightColor` (text selection highlight) has no per-field equivalent and is ignored.
 */
import { useRef } from 'react';
import { composable, mutableIntStateOf, mutableStateOf, remember, SideEffect } from '@ivy/compose/runtime';
import { TextAlign, type TextStyle } from '@ivy/compose/text';
import {
  BasicTextField,
  FocusRequester,
  ImeAction,
  KeyboardOptions,
  KeyboardType,
  TextFieldValue,
  TextRange,
  VisualTransformation,
  PasswordVisualTransformation,
} from '@ivy/compose/textinput';
import { Color, type ComposeColor, SolidColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { Log } from '@ivy/android/util/Log';
import { rootView } from '@ivy/compose/platform';
import { Purple1Dark, Purple1Light } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { postDelayed } from '@ivy/design/utils/Android';
import { hideKeyboard, showKeyboard } from '@ivy/design/utils/Keyboard';

/**
 * NOTE(port): stand-in for `android.widget.EditText` — the mutable view configuration the Kotlin extension
 * functions write to, rendered by `InputField` with a `BasicTextField`.
 */
export class EditText {
  private readonly _value: { value: TextFieldValue };
  inputType: KeyboardOptions = KeyboardOptions();
  visualTransformation: VisualTransformation = VisualTransformation.None;
  isSingleLine = true;
  imeOptions: ImeAction = ImeAction.Default;
  onEditorActionListener: (() => boolean) | null = null;
  cursorColor: ComposeColor | null = null;
  textStyle: TextStyle | null = null;
  hintColor: ComposeColor | null = null;
  hint = '';
  readonly focusRequester = new FocusRequester();

  constructor() {
    this._value = mutableStateOf(new TextFieldValue(''));
  }

  get value(): TextFieldValue {
    return this._value.value;
  }

  set value(v: TextFieldValue) {
    this._value.value = v;
  }

  get text(): string {
    return this.value.text;
  }

  setText(text: string): void {
    this.value = new TextFieldValue(text, new TextRange(text.length));
  }

  get selectionEnd(): number {
    return this.value.selection.end;
  }

  setSelection(index: number): void {
    this.value = this.value.copy({ selection: new TextRange(index) });
  }

  requestFocus(): boolean {
    this.focusRequester.requestFocus();
    return true;
  }

  hideKeyboard(): void {
    hideKeyboard(rootView);
  }

  showKeyboard(): void {
    showKeyboard(rootView);
  }
}

/**
 * Limitations:
 * - font cannot be set
 * - handles color must be set Theme XML `accentColor`
 *
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
// @Suppress("ParameterNaming")
export const InputField = composable(function InputField({
  modifier = Modifier,
  initialText = '',
  hint = '',
  textStyle,
  hintStyle,
  inputType = IvyInputType.SHORT_TEXT,
  imeAction = IvyImeAction.DONE,
  onImeActionListener = null,
  cursorColor,
  highlightColor,
  focus = null,
  onTextChanged,
}: {
  modifier?: ModifierImpl;
  initialText?: string;
  hint?: string;
  textStyle?: TextStyle;
  hintStyle?: TextStyle;
  inputType?: IvyInputType;
  imeAction?: IvyImeAction;
  onImeActionListener?: ((editText: EditText) => void) | null;
  cursorColor?: ComposeColor;
  highlightColor?: ComposeColor;
  focus?: InputFieldFocus | null;
  onTextChanged: (text: string) => void;
}) {
  const textStyle_ =
    textStyle ??
    UI.typo.b1.style({
      color: UI.colors.pureInverse,
      textAlign: TextAlign.Start,
    });
  const hintStyle_ =
    hintStyle ??
    UI.typo.b1.style({
      color: Color.Gray,
      textAlign: TextAlign.Start,
    });
  const cursorColor_ = cursorColor ?? UI.colors.pureInverse;
  const highlightColor_ = highlightColor ?? (UI.colors.isLight ? Purple1Light : Purple1Dark);

  // factory = { EditText(it).apply { … } }
  const it = remember(() => {
    const editText = new EditText();
    editText.setText(initialText);
    // backgroundTintList = ColorStateList.valueOf(Transparent.toArgb()); setPadding(0, 0, 0, 0)
    editText.hint = hint;

    setupInputType(editText, inputType, imeAction, onImeActionListener);

    dynamicStyle(editText, highlightColor_, cursorColor_, textStyle_, hintStyle_);

    selectTextEnd(editText);
    return editText;
  });

  // update = { … } (runs on every recomposition)
  dynamicStyle(it, highlightColor_, cursorColor_, textStyle_, hintStyle_);

  switch (inputType) {
    case IvyInputType.PASSWORD:
    case IvyInputType.PASSWORD_NUMBER:
    case IvyInputType.PASSWORD_VISIBLE:
    case IvyInputType.PASSWORD_NUMBER_VISIBLE:
      setupInputType(it, inputType, imeAction, onImeActionListener);
      break;
    default:
      // do nothing, no need to set input type
      break;
  }

  // Log focus.triggerRecomposition so recomposition can be triggered
  const triggerRecomposition = focus?.triggerRecomposition;
  const focusRef = useRef(focus);
  focusRef.current = focus;
  SideEffect(() => {
    Log.d('ivyInputField', `Triggering recomposition: ${triggerRecomposition}`);
    if (focusRef.current?.consumeFocus() === true) {
      it.requestFocus();
      selectTextEnd(it);
      postDelayed(100, () => {
        // ensure that the EditText is initialized
        it.showKeyboard();
      });
    }
  });

  return (
    <BasicTextField
      modifier={modifier.focusRequester(it.focusRequester)}
      value={it.value}
      onValueChange={(v: TextFieldValue) => {
        const changed = v.text !== it.value.text;
        it.value = v;
        // addTextChangedListener { editable -> onTextChanged(editable.toString()) }
        if (changed) onTextChanged(v.text);
      }}
      textStyle={it.textStyle ?? textStyle_}
      keyboardOptions={it.inputType}
      keyboardActions={{
        onDone: () => {
          it.onEditorActionListener?.();
        },
        onNext: () => {
          it.onEditorActionListener?.();
        },
      }}
      singleLine={it.isSingleLine}
      visualTransformation={it.visualTransformation}
      cursorBrush={it.cursorColor != null ? new SolidColor(it.cursorColor) : undefined}
      placeholder={it.hint}
      placeholderColor={it.hintColor?.toRN()}
    />
  );
});

function dynamicStyle(
  self: EditText,
  _highlightColor: ComposeColor,
  cursorColor: ComposeColor,

  textStyle: TextStyle,
  hintStyle: TextStyle,
): void {
  // NOTE(port): `this.highlightColor = …` has no equivalent (see file header).
  setCursorColor(self, cursorColor);

  // setTextSize / setTextColor / textAlignment
  self.textStyle = textStyle.copy({
    textAlign: (() => {
      switch (textStyle.textAlign) {
        case TextAlign.Start:
          return TextAlign.Start;
        case TextAlign.Center:
          return TextAlign.Center;
        case TextAlign.End:
          return TextAlign.End;
        default:
          return TextAlign.Start;
      }
    })(),
  });

  // hint text size cannot be set to EditText
  self.hintColor = hintStyle.color ?? null;
  // hint text alignment cannot be set to EditText
}

/** NOTE(port): Android `InputType` flags -> `KeyboardOptions` / `VisualTransformation`. */
export function setupInputType(
  self: EditText,
  inputType: IvyInputType,
  imeAction: IvyImeAction,
  onImeActionListener: ((editText: EditText) => void) | null,
): void {
  switch (inputType) {
    case IvyInputType.SHORT_TEXT:
      // InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_AUTO_COMPLETE
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Text });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.LONG_TEXT:
      // TYPE_CLASS_TEXT or TYPE_TEXT_FLAG_MULTI_LINE or TYPE_TEXT_FLAG_AUTO_COMPLETE
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Text });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.NAMES:
      // TYPE_TEXT_VARIATION_PERSON_NAME or TYPE_TEXT_FLAG_AUTO_COMPLETE
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Text });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.EMAIL:
      // TYPE_TEXT_VARIATION_EMAIL_ADDRESS or TYPE_TEXT_FLAG_AUTO_COMPLETE
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Email });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.PHONE:
      // TYPE_CLASS_PHONE or TYPE_TEXT_FLAG_AUTO_COMPLETE
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Phone });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.NUMBER:
      // TYPE_CLASS_NUMBER
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Number });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.PASSWORD:
      // TYPE_TEXT_VARIATION_PASSWORD
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Password, autoCorrect: false });
      self.visualTransformation = PasswordVisualTransformation();
      break;
    case IvyInputType.PASSWORD_NUMBER:
      // TYPE_NUMBER_VARIATION_PASSWORD
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.NumberPassword, autoCorrect: false });
      self.visualTransformation = PasswordVisualTransformation();
      break;
    case IvyInputType.PASSWORD_VISIBLE:
      // TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Password, autoCorrect: false });
      self.visualTransformation = VisualTransformation.None;
      break;
    case IvyInputType.PASSWORD_NUMBER_VISIBLE:
      // TYPE_CLASS_NUMBER
      self.inputType = KeyboardOptions({ keyboardType: KeyboardType.Number });
      self.visualTransformation = VisualTransformation.None;
      break;
  }

  if (inputType !== IvyInputType.LONG_TEXT) {
    // Make sure we don't break the default new line action
    switch (imeAction) {
      case IvyImeAction.DONE:
        self.imeOptions = ImeAction.Done;
        break;
      case IvyImeAction.NEXT:
        self.imeOptions = ImeAction.Next;
        break;
    }
    self.inputType = KeyboardOptions({ ...self.inputType, imeAction: self.imeOptions });

    self.onEditorActionListener = () => {
      if (onImeActionListener != null) {
        onImeActionListener(self);
      } else {
        self.hideKeyboard();
      }
      return true;
    };
  }
  switch (inputType) {
    case IvyInputType.LONG_TEXT:
      self.isSingleLine = false;
      // EditorInfo.IME_FLAG_NO_ENTER_ACTION
      self.imeOptions = ImeAction.Default;
      self.inputType = KeyboardOptions({ ...self.inputType, imeAction: self.imeOptions });
      break;
    default:
      // do nothing
      break;
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function selectTextEnd(self: EditText): void {
  self.setSelection(self.text.length);
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export enum IvyInputType {
  SHORT_TEXT = 'SHORT_TEXT',
  LONG_TEXT = 'LONG_TEXT',
  NAMES = 'NAMES',
  EMAIL = 'EMAIL',
  PHONE = 'PHONE',
  NUMBER = 'NUMBER',
  PASSWORD = 'PASSWORD',
  PASSWORD_NUMBER = 'PASSWORD_NUMBER',
  PASSWORD_VISIBLE = 'PASSWORD_VISIBLE',
  PASSWORD_NUMBER_VISIBLE = 'PASSWORD_NUMBER_VISIBLE',
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export enum IvyImeAction {
  DONE = 'DONE',
  NEXT = 'NEXT',
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export class InputFieldFocus {
  private readonly _requestFocus = mutableStateOf(false);
  private readonly _triggerRecomposition = mutableIntStateOf(0);

  get requestFocusFlag(): boolean {
    return this._requestFocus.value;
  }

  get triggerRecomposition(): number {
    return this._triggerRecomposition.value;
  }

  consumeFocus(): boolean {
    const shouldFocus = this._requestFocus.value;
    this._requestFocus.value = false;
    return shouldFocus;
  }

  /**
   * NOTE(port): Kotlin also has a `requestFocus: Boolean` property with the same name as this method; the
   * property is exposed as `requestFocusFlag`.
   */
  requestFocus(): void {
    this._requestFocus.value = true;
    this._triggerRecomposition.value++;
  }
}

/** NOTE(port): `textCursorDrawable = cursorDrawable(…)` -> the field's cursor color. */
export function setCursorColor(self: EditText, color: ComposeColor): void {
  self.cursorColor = color;
  // TODO: Fix bug where cursor color isn't updated after theme switch
}

// private fun cursorDrawable(context, widthDp, color): GradientDrawable — NOTE(port): not needed, the cursor
// color is applied directly by `setCursorColor`.

// @Preview Preview omitted
