import { Spacer, useBoxWithConstraintsScope } from '@ivy/compose/foundation/layout';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import {
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  TextFieldValue,
} from '@ivy/compose/textinput';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { UUID } from '@ivy/kotlin/UUID';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import type { DrawableRes } from '@ivy/R/drawable';
import { Red } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyNameTextField } from '@ivy/wallet/ui/theme/components/IvyNameTextFieldValue';
import { IvyModal } from './IvyModal';
import { ModalNegativeButton } from './IvyModalComponents';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const DeleteModal = overlayComposable(function DeleteModal({
  title,
  description,
  visible,
  dismiss,
  id = UUID.randomUUID(),
  buttonText = stringResource(R.string.delete),
  iconStart = R.drawable.ic_delete,
  onDelete,
}: {
  title: string;
  description: string;
  visible: boolean;
  dismiss: () => void;
  id?: UUID;
  buttonText?: string;
  iconStart?: DrawableRes;
  onDelete: () => void;
}) {
  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalNegativeButton
          text={buttonText}
          iconStart={iconStart}
          onClick={() => {
            onDelete();
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={title}
        style={UI.typo.b1.style({
          color: Red,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={description}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.Medium,
        })}
      />

      <Spacer modifier={Modifier.height(48)} />
    </IvyModal>
  );
});

/** NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped. */
export const DeleteConfirmationModal = overlayComposable(function DeleteConfirmationModal({
  title,
  description,
  visible,
  enableDeletionButton,
  onAccountNameChange,
  dismiss,
  id = UUID.randomUUID(),
  hint = stringResource(R.string.account_name),
  buttonText = stringResource(R.string.delete),
  iconStart = R.drawable.ic_delete,
  onDelete,
}: {
  title: string;
  description: string;
  visible: boolean;
  enableDeletionButton: boolean;
  onAccountNameChange: (name: string) => void;
  dismiss: () => void;
  id?: UUID;
  hint?: string;
  buttonText?: string;
  iconStart?: DrawableRes;
  onDelete: () => void;
}) {
  // NOTE(port): `remember(this)` keys on the `BoxWithConstraintsScope` (equal while the constraints are equal).
  const scope = useBoxWithConstraintsScope();
  const deletionTextFieldValue = remember(
    () => mutableStateOf(new TextFieldValue('')),
    [scope.minWidth, scope.maxWidth, scope.minHeight, scope.maxHeight],
  );
  const view = LocalView.current;

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalNegativeButton
          text={buttonText}
          iconStart={iconStart}
          enabled={enableDeletionButton}
          onClick={() => {
            onDelete();
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={title}
        style={UI.typo.b1.style({
          color: Red,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      <Text
        modifier={Modifier.padding({ horizontal: 32 })}
        text={description}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.Medium,
        })}
      />

      <Spacer modifier={Modifier.height(12)} />

      <IvyNameTextField
        modifier={Modifier.padding({ start: 28, end: 36 })}
        underlineModifier={Modifier.padding({ start: 24, end: 32 })}
        value={deletionTextFieldValue.value}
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
          deletionTextFieldValue.value = newValue;
          onAccountNameChange(newValue.text);
        }}
      />

      <Spacer modifier={Modifier.height(48)} />
    </IvyModal>
  );
});
