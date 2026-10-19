import { Box } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { LocalView } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, TextAlign } from '@ivy/compose/text';
import {
  BasicTextField,
  FocusRequester,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  VisualTransformation,
  type TextFieldValue,
} from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { SolidColor, type ComposeColor, type Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { isBlank, nn } from '@ivy/kotlin/Kotlin';
import { rememberInteractionSource } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyChecklistTextField = composable(function IvyChecklistTextField({
  modifier = Modifier,
  textModifier = Modifier,
  value,
  hint,
  readOnly = false,
  fontWeight = FontWeight.Medium,
  hintFontWeight = FontWeight.Medium,
  textColor = UI.colors.pureInverse,
  hintColor = UI.colors.mediumInverse,
  textAlign = TextAlign.Start,
  visualTransformation = VisualTransformation.None,
  keyboardOptions = KeyboardOptions.Default,
  keyboardActions = KeyboardActions.Default,
  paddingVertical = 16,
  onValueChanged,
}: {
  modifier?: ModifierImpl;
  textModifier?: ModifierImpl;
  value: TextFieldValue;
  hint: string | null;
  readOnly?: boolean;
  fontWeight?: FontWeight;
  hintFontWeight?: FontWeight;
  textColor?: ComposeColor;
  hintColor?: ComposeColor;
  textAlign?: TextAlign;
  visualTransformation?: VisualTransformation;
  keyboardOptions?: KeyboardOptions | null;
  keyboardActions?: KeyboardActions | null;
  paddingVertical?: Dp;
  onValueChanged: (value: TextFieldValue) => void;
}) {
  const isEmpty = isBlank(value.text);

  // NOTE(port): `rememberInteractionSource()` hoisted out of the conditional hint branch (rules of hooks).
  const hintInteractionSource = rememberInteractionSource();
  const inputInteractionSource = rememberInteractionSource();

  // NOTE(port): TextAlign.Left/Start and Right/End share the same enum value in the runtime.
  const contentAlignment = (() => {
    switch (textAlign) {
      case TextAlign.Left:
        return Alignment.CenterStart;
      case TextAlign.Right:
        return Alignment.CenterEnd;
      case TextAlign.Center:
        return Alignment.Center;
      case TextAlign.Justify:
        return Alignment.CenterEnd;
      default:
        return Alignment.CenterEnd;
    }
  })();

  const inputFieldFocus = new FocusRequester();

  const view = LocalView.current;
  return (
    <Box modifier={modifier} contentAlignment={contentAlignment}>
      {isEmpty && isNotNullOrBlank(hint) ? (
        <Text
          modifier={textModifier
            .clickableNoIndication(hintInteractionSource, () => {
              inputFieldFocus.requestFocus();
            })
            .padding({ vertical: paddingVertical })}
          text={nn(hint)}
          textAlign={textAlign}
          style={UI.typo.b2.style({
            color: hintColor,
            fontWeight: hintFontWeight,
            textAlign: textAlign,
          })}
        />
      ) : null}

      <BasicTextField
        modifier={textModifier
          .focusRequester(inputFieldFocus)
          .clickableNoIndication(inputInteractionSource, () => {
            inputFieldFocus.requestFocus();
          })
          .padding({ vertical: paddingVertical })}
        value={value}
        onValueChange={onValueChanged}
        readOnly={readOnly}
        textStyle={UI.typo.b2.style({
          color: textColor,
          fontWeight: fontWeight,
          textAlign: textAlign,
        })}
        singleLine={false}
        cursorBrush={new SolidColor(UI.colors.pureInverse)}
        visualTransformation={visualTransformation}
        keyboardOptions={
          keyboardOptions ??
          KeyboardOptions({
            capitalization: KeyboardCapitalization.Sentences,
            autoCorrect: true,
            keyboardType: KeyboardType.Text,
            imeAction: ImeAction.Done,
          })
        }
        keyboardActions={
          keyboardActions ??
          KeyboardActions({
            onDone: () => {
              hideKeyboard(view);
            },
          })
        }
      />
    </Box>
  );
});

// @Preview PreviewIvyTextField omitted
// @Preview PreviewIvyTextField_longText omitted
