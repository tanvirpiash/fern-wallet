import { LocalView } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import {
  FocusRequester,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  type TextFieldValue,
} from '@ivy/compose/textinput';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { IvyNameTextField } from '@ivy/wallet/ui/theme/components/IvyNameTextFieldValue';

export const ModalNameInput = composable(function ModalNameInput({
  hint,
  autoFocusKeyboard,
  textFieldValue,
  setTextFieldValue,
  modifier = Modifier,
}: {
  hint: string;
  autoFocusKeyboard: boolean;
  textFieldValue: TextFieldValue;
  setTextFieldValue: (value: TextFieldValue) => void;
  modifier?: ModifierImpl;
}) {
  // NOTE(port): not remembered, like the Kotlin code (a new FocusRequester on every recomposition).
  const nameFocus = new FocusRequester();

  onScreenStart(() => {
    if (autoFocusKeyboard) {
      nameFocus.requestFocus();
    }
  });

  const view = LocalView.current;
  return (
    <IvyNameTextField
      modifier={modifier.padding({ start: 32, end: 36 }).focusRequester(nameFocus)}
      underlineModifier={Modifier.padding({ start: 32, end: 32 })}
      value={textFieldValue}
      hint={hint}
      keyboardOptions={KeyboardOptions({
        capitalization: KeyboardCapitalization.Words,
        imeAction: ImeAction.Done,
        keyboardType: KeyboardType.Text,
        autoCorrect: true,
      })}
      keyboardActions={KeyboardActions({
        onDone: () => {
          hideKeyboard(view);
        },
      })}
      onValueChanged={(newValue) => {
        setTextFieldValue(newValue);
      }}
    />
  );
});
