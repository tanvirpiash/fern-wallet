import { Box, Column, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { LocalView } from '@ivy/compose/platform';
import { composable, remember } from '@ivy/compose/runtime';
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
import { SolidColor, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { isBlank, nn } from '@ivy/kotlin/Kotlin';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { IvyDividerLineRounded } from './IvyDivider';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyNameTextField = composable(function IvyNameTextField(props: {
  modifier?: ModifierImpl;
  underlineModifier?: ModifierImpl;
  value: TextFieldValue;
  textColor?: ComposeColor;
  hint: string | null;
  visualTransformation?: VisualTransformation;
  keyboardOptions?: KeyboardOptions;
  focusRequester?: FocusRequester;
  keyboardActions?: KeyboardActions | null;
  onValueChanged: (value: TextFieldValue) => void;
}) {
  // default `focusRequester = remember { FocusRequester() }` (hoisted: hook in a default value)
  const defaultFocusRequester = remember(() => new FocusRequester());
  const {
    modifier = Modifier,
    underlineModifier = Modifier,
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
    focusRequester = defaultFocusRequester,
    keyboardActions = null,
    onValueChanged,
  } = props;

  const isEmpty = isBlank(value.text);

  const view = LocalView.current;
  return (
    <Column>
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
          modifier={Modifier.testTag('base_input').focusRequester(focusRequester)}
          value={value}
          onValueChange={onValueChanged}
          textStyle={UI.typo.b1.style({
            color: textColor,
            fontWeight: FontWeight.ExtraBold,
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

      <IvyDividerLineRounded modifier={underlineModifier} />
    </Column>
  );
});

// @Preview PreviewIvyNameTextField omitted
