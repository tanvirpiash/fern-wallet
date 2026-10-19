import { Box } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, TextAlign } from '@ivy/compose/text';
import {
  BasicTextField,
  FocusRequester,
  KeyboardActions,
  KeyboardOptions,
  VisualTransformation,
  type TextFieldValue,
} from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { SolidColor, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { isBlank, nn } from '@ivy/kotlin/Kotlin';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyOutlinedTextField = composable(function IvyOutlinedTextField({
  modifier = Modifier,
  value,
  hint,
  hintColor = UI.colors.gray,
  backgroundColor = UI.colors.primary,
  emptyBorderColor = UI.colors.gray,
  textColor = UI.colors.pureInverse,
  cursorColor = UI.colors.pureInverse,
  visualTransformation = VisualTransformation.None,
  keyboardOptions = KeyboardOptions.Default,
  keyboardActions = KeyboardActions.Default,
  validateInput = (it) => isNotNullOrBlank(it.text),
  onValueChanged,
}: {
  modifier?: ModifierImpl;
  value: TextFieldValue;
  hint: string | null;
  hintColor?: ComposeColor;
  backgroundColor?: ComposeColor;
  emptyBorderColor?: ComposeColor;
  textColor?: ComposeColor;
  cursorColor?: ComposeColor;
  visualTransformation?: VisualTransformation;
  keyboardOptions?: KeyboardOptions;
  keyboardActions?: KeyboardActions;
  validateInput?: (value: TextFieldValue) => boolean;
  onValueChanged: (value: TextFieldValue) => void;
}) {
  const isEmpty = isBlank(value.text);
  const rFull = UI.shapes.rFull;

  const inputFieldFocus = new FocusRequester();

  return (
    <Box
      modifier={modifier
        .clip(UI.shapes.rFull)
        .border(2, isEmpty ? emptyBorderColor : backgroundColor, UI.shapes.rFull)
        .thenIf(validateInput(value), (m) => m.background(backgroundColor.copy({ alpha: 0.1 }), rFull))}
      contentAlignment={Alignment.Center}
    >
      {isEmpty && isNotNullOrBlank(hint) ? (
        <Text
          modifier={Modifier.clickable(() => {
            inputFieldFocus.requestFocus();
          })
            .fillMaxWidth()
            .padding({ vertical: 16 })}
          text={nn(hint)}
          textAlign={TextAlign.Center}
          style={UI.typo.b2.style({
            color: hintColor,
            fontWeight: FontWeight.SemiBold,
          })}
        />
      ) : null}

      <BasicTextField
        modifier={Modifier.focusRequester(inputFieldFocus)
          .clickable(() => {
            inputFieldFocus.requestFocus();
          })
          .fillMaxWidth()
          .padding({ vertical: 16, horizontal: 24 })}
        value={value}
        onValueChange={onValueChanged}
        textStyle={UI.typo.b2.style({
          color: textColor,
          fontWeight: FontWeight.Bold,
          textAlign: TextAlign.Center,
        })}
        singleLine={true}
        cursorBrush={new SolidColor(cursorColor)}
        visualTransformation={visualTransformation}
        keyboardActions={keyboardActions}
        keyboardOptions={keyboardOptions}
      />
    </Box>
  );
});

// @Preview PreviewOutlineTextField omitted
