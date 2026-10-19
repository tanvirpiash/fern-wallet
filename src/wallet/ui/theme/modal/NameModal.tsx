import { Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { UUID } from '@ivy/kotlin/UUID';
import { selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import { IvyTitleTextField } from '@ivy/wallet/ui/theme/components/IvyTitleTextField';
import { IvyModal } from './IvyModal';
import { ModalSave } from './IvyModalComponents';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const NameModal = overlayComposable(function NameModal({
  visible,
  name,
  dismiss,
  id = UUID.randomUUID(),
  onNameChanged,
}: {
  visible: boolean;
  name: string;
  dismiss: () => void;
  id?: UUID;
  onNameChanged: (name: string) => void;
}) {
  const modalName = remember(() => mutableStateOf(selectEndTextFieldValue(name)), [id]);

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalSave
          onClick={() => {
            onNameChanged(modalName.value.text);
            dismiss();
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.edit_name)}
        style={UI.typo.b1.style({
          fontWeight: FontWeight.ExtraBold,
          color: UI.colors.pureInverse,
        })}
      />

      <Spacer modifier={Modifier.height(32)} />

      <IvyTitleTextField
        modifier={Modifier.padding({ horizontal: 32 })}
        dividerModifier={Modifier.padding({ horizontal: 24 })}
        value={modalName.value}
        hint={stringResource(R.string.what_is_your_name)}
        onValueChanged={(it) => {
          modalName.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(48)} />
    </IvyModal>
  );
});

// @Preview Preview omitted
