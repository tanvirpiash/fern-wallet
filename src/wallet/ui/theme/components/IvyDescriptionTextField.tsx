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
export const IvyDescriptionTextField = composable(function IvyDescriptionTextField({
  modifier = Modifier,
  textModifier = Modifier,
  testTag = 'desc_input',
  value,
  hint,
  fontWeight = FontWeight.Medium,
  textColor = UI.colors.pureInverse,
  hintColor = UI.colors.mediumInverse,
  visualTransformation = VisualTransformation.None,
  keyboardOptions = KeyboardOptions.Default,
  keyboardActions = KeyboardActions.Default,
  onValueChanged,
}: {
  modifier?: ModifierImpl;
  textModifier?: ModifierImpl;
  testTag?: string;
  value: TextFieldValue;
  hint: string | null;
  fontWeight?: FontWeight;
  textColor?: ComposeColor;
  hintColor?: ComposeColor;
  visualTransformation?: VisualTransformation;
  keyboardOptions?: KeyboardOptions | null;
  keyboardActions?: KeyboardActions | null;
  onValueChanged: (value: TextFieldValue) => void;
}) {
  const isEmpty = isBlank(value.text);

  const view = LocalView.current;
  return (
    <Box modifier={modifier} contentAlignment={Alignment.TopStart}>
      {isEmpty && isNotNullOrBlank(hint) ? (
        <Text
          modifier={textModifier}
          text={nn(hint)}
          textAlign={TextAlign.Start}
          style={UI.typo.b2.style({
            color: hintColor,
            fontWeight: fontWeight,
            textAlign: TextAlign.Start,
          })}
        />
      ) : null}

      <BasicTextField
        modifier={textModifier.testTag(testTag)}
        value={value}
        onValueChange={onValueChanged}
        textStyle={UI.typo.nB2.style({
          color: textColor,
          fontWeight: fontWeight,
          textAlign: TextAlign.Start,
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
