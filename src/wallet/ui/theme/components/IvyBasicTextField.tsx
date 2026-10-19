import { Box } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { LocalView } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, TextAlign } from '@ivy/compose/text';
import {
  BasicTextField,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  VisualTransformation,
  type TextFieldValue,
} from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { SolidColor, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { isBlank, nn } from '@ivy/kotlin/Kotlin';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyBasicTextField = composable(function IvyBasicTextField({
  modifier = Modifier,
  value,
  // NOTE(port): unused in Kotlin too (the text style always uses `UI.colors.pureInverse`).
  textColor: _textColor = UI.colors.pureInverse,
  hint,
  visualTransformation = VisualTransformation.None,
  keyboardOptions = KeyboardOptions({
    autoCorrect: true,
    keyboardType: KeyboardType.Text,
    imeAction: ImeAction.Done,
    capitalization: KeyboardCapitalization.Sentences,
  }),
  keyboardActions = null,
  onValueChanged,
}: {
  modifier?: ModifierImpl;
  value: TextFieldValue;
  textColor?: ComposeColor;
  hint: string | null;
  visualTransformation?: VisualTransformation;
  keyboardOptions?: KeyboardOptions;
  keyboardActions?: KeyboardActions | null;
  onValueChanged: (value: TextFieldValue) => void;
}) {
  const isEmpty = isBlank(value.text);

  const view = LocalView.current;
  return (
    <Box modifier={modifier} contentAlignment={Alignment.CenterStart}>
      {isEmpty && isNotNullOrBlank(hint) ? (
        <Text
          modifier={Modifier}
          text={nn(hint)}
          style={UI.typo.b2.style({
            color: UI.colors.gray,
            fontWeight: FontWeight.SemiBold,
            textAlign: TextAlign.Start,
          })}
        />
      ) : null}

      <BasicTextField
        modifier={Modifier.testTag('base_input')}
        value={value}
        onValueChange={onValueChanged}
        textStyle={UI.typo.b2.style({
          fontWeight: FontWeight.SemiBold,
          color: UI.colors.pureInverse,
          textAlign: TextAlign.Start,
        })}
        singleLine={false}
        cursorBrush={new SolidColor(UI.colors.pureInverse)}
        visualTransformation={visualTransformation}
        keyboardOptions={keyboardOptions}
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

// @Preview Preview_Hint omitted
// @Preview Preview_Filled omitted
