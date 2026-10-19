import { Box, Spacer } from '@ivy/compose/foundation/layout';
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

/**
 * Kotlin receiver `ColumnScope.IvyTitleTextField` dropped (emits several nodes into the parent Column).
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const IvyTitleTextField = composable(function IvyTitleTextField({
  modifier = Modifier,
  dividerModifier = Modifier,
  value,
  textColor = UI.colors.pureInverse,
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
  dividerModifier?: ModifierImpl;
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
    <>
      <Box modifier={modifier} contentAlignment={Alignment.CenterStart}>
        {isEmpty && isNotNullOrBlank(hint) ? (
          <Text
            modifier={Modifier}
            text={nn(hint)}
            style={UI.typo.h2.style({
              color: UI.colors.gray,
              fontWeight: FontWeight.Black,
              textAlign: TextAlign.Start,
            })}
          />
        ) : null}

        <BasicTextField
          modifier={Modifier.fillMaxWidth().testTag('input_field')}
          value={value}
          onValueChange={onValueChanged}
          textStyle={UI.typo.h2.style({
            color: textColor,
            fontWeight: FontWeight.Black,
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

      <Spacer modifier={Modifier.height(8)} />

      <Spacer
        modifier={dividerModifier.fillMaxWidth().height(2).background(UI.colors.medium, UI.shapes.rFull)}
      />
    </>
  );
});

// @Preview PreviewIvyTitleTextField omitted
