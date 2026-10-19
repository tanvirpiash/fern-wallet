import { Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, remember, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import {
  FocusRequester,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  TextRange,
} from '@ivy/compose/textinput';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { hideKeyboard } from '@ivy/design/utils/Keyboard';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { rootView } from '@ivy/legacy/IvyComposeApp';
import { onScreenStart, rememberInteractionSource, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import { IvyDescriptionTextField } from '@ivy/wallet/ui/theme/components/IvyDescriptionTextField';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalDynamicPrimaryAction } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const DescriptionModal = overlayComposable(function DescriptionModal(props: {
  id?: UUID;
  visible: boolean;
  description: string | null;

  onDescriptionChanged: (description: string | null) => void;
  dismiss: () => void;
}) {
  // NOTE(port): Kotlin evaluates the default `id = UUID.randomUUID()` on every call from the parent (not on
  // this modal's own recompositions). In React the `props` object identity changes exactly on parent calls.
  const defaultId = remember(() => UUID.randomUUID(), [props]);
  const { id = defaultId, visible, description, onDescriptionChanged, dismiss } = props;

  const descTextFieldValue = remember(() => mutableStateOf(selectEndTextFieldValue(description)), [description]);
  const view = rootView();

  // NOTE(port): not remembered in Kotlin either — a new FocusRequester on every recomposition.
  const focus = new FocusRequester();
  const interactionSource = rememberInteractionSource();

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalDynamicPrimaryAction
          initialEmpty={isBlank(description)}
          initialChanged={description !== descTextFieldValue.value.text}
          testTagSave="modal_desc_save"
          testTagDelete="modal_desc_delete"
          onSave={() => {
            onDescriptionChanged(descTextFieldValue.value.text);
            hideKeyboard(view);
          }}
          onDelete={() => {
            onDescriptionChanged(null);
            hideKeyboard(view);
          }}
          dismiss={dismiss}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.description)}
        style={UI.typo.b1.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      {/* NOTE(port): `onScreenStart` inside the modal content runs when the content enters composition. */}
      <OnScreenStart
        start={() => {
          focus.requestFocus();
        }}
      />

      <IvyDescriptionTextField
        modifier={Modifier.padding({ horizontal: 32 }).fillMaxWidth().focusRequester(focus)}
        testTag="modal_desc_input"
        keyboardOptions={KeyboardOptions({
          autoCorrect: true,
          capitalization: KeyboardCapitalization.Sentences,
          keyboardType: KeyboardType.Text,
          imeAction: ImeAction.Default,
        })}
        // NOTE(port): runtime `KeyboardActions` has no `onAny`; with `ImeAction.Default` the runtime routes the
        // IME action to `onDone`. (On a multi-line field the Enter key inserts the newline natively.)
        keyboardActions={KeyboardActions({
          onDone: () => {
            const current = descTextFieldValue.value;
            descTextFieldValue.value = current.copy({
              text: current.text.slice(0, current.selection.end) + '\n' + current.text.slice(current.selection.end),
              selection: new TextRange(current.selection.end + 1),
            });
          },
        })}
        value={descTextFieldValue.value}
        hint={stringResource(R.string.description_text_field_hint)}
        onValueChanged={(it) => {
          descTextFieldValue.value = it;
        }}
      />

      <Spacer
        modifier={Modifier.fillMaxWidth()
          .height(24)
          .clickableNoIndication(interactionSource, () => {
            focus.requestFocus();
          })}
      />
    </IvyModal>
  );
});

/** NOTE(port): hosts `onScreenStart { }` called from a modal content lambda (rules of hooks). */
const OnScreenStart = composable(function OnScreenStart({ start }: { start: () => void }) {
  onScreenStart(start);
  return null;
});

// @Preview PreviewDescriptionModal_emptyText omitted
