import { Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, type MutableState, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { FocusRequester, type TextFieldValue } from '@ivy/compose/textinput';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { UUID } from '@ivy/kotlin/UUID';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import { IvyTitleTextField } from '@ivy/wallet/ui/theme/components/IvyTitleTextField';
import { IvyModal } from './IvyModal';
import { ModalAdd } from './IvyModalComponents';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const AddKeywordModal = overlayComposable(function AddKeywordModal({
  id = UUID.randomUUID(),
  keyword,
  visible,
  dismiss,
  onKeywordChanged,
}: {
  id?: UUID;
  keyword: string;
  visible: boolean;
  dismiss: () => void;
  onKeywordChanged: (keyword: string) => void;
}) {
  const modalKeyword = remember(() => mutableStateOf(selectEndTextFieldValue(keyword)));

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalAdd
          onClick={() => {
            onKeywordChanged(modalKeyword.value.text);
            dismiss();
          }}
        />
      )}
    >
      <AddKeywordModalContent modalKeyword={modalKeyword} />
    </IvyModal>
  );
});

/** NOTE(port): the Kotlin content lambda, extracted because it uses `onScreenStart` (rules of hooks). */
const AddKeywordModalContent = composable(function AddKeywordModalContent({
  modalKeyword,
}: {
  modalKeyword: MutableState<TextFieldValue>;
}) {
  // NOTE(port): not remembered, like the Kotlin code (a new FocusRequester on every recomposition).
  const inputFocus = new FocusRequester();

  onScreenStart(() => {
    inputFocus.requestFocus();
  });

  return (
    <>
      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.add_keyword)}
        style={UI.typo.b1.style({
          fontWeight: FontWeight.ExtraBold,
          color: UI.colors.pureInverse,
        })}
      />

      <Spacer modifier={Modifier.height(32)} />

      <IvyTitleTextField
        modifier={Modifier.padding({ horizontal: 32 }).focusRequester(inputFocus)}
        dividerModifier={Modifier.padding({ horizontal: 24 })}
        value={modalKeyword.value}
        hint={stringResource(R.string.keyword)}
        onValueChanged={(it) => {
          modalKeyword.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(48)} />
    </>
  );
});

// @Preview Preview omitted
