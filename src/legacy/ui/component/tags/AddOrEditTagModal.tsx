import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import {
  FocusRequester,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  TextFieldValue,
  TextRange,
} from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { R } from '@ivy/R';
import { DeleteButton } from '@ivy/wallet/ui/theme/components/DeleteButton';
import { IvyTitleTextField } from '@ivy/wallet/ui/theme/components/IvyTitleTextField';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalPositiveButton, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';

// NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
export const AddOrEditTagModal = overlayComposable(function AddOrEditTagModal({
  id,
  modifier = Modifier,
  visible = false,
  initialTag = null,
  onTagAdd = () => {},
  onTagEdit = () => {},
  onTagDelete = () => {},
  onDismiss,
}: {
  id: TagId;
  /** UNUSED_PARAMETER */
  modifier?: ModifierImpl;
  visible?: boolean;
  initialTag?: Tag | null;
  onTagAdd?: (name: string) => void;
  onTagEdit?: (oldTag: Tag, newTag: Tag) => void;
  onTagDelete?: (tag: Tag) => void;
  onDismiss: () => void;
}) {
  // NOTE(port): not remembered, like the Kotlin code (a new FocusRequester on every recomposition).
  const titleFocus = new FocusRequester();

  const titleTextFieldValue = remember(
    () =>
      mutableStateOf(
        new TextFieldValue(initialTag?.name?.value ?? '', new TextRange(initialTag?.name?.value?.length ?? 0)),
      ),
    [id],
  );

  const filename = remember(() => mutableStateOf(initialTag?.name?.value ?? ''), [id]);

  return (
    <IvyModal
      id={id.value}
      visible={visible}
      dismiss={onDismiss}
      PrimaryAction={() => (
        <ModalPositiveButton
          onClick={() => {
            if (initialTag != null) {
              const updatedTag = Result.getOrNull(
                Result.gen(function* () {
                  return {
                    ...initialTag,
                    name: yield* NotBlankTrimmedString.from(filename.value),
                  } satisfies Tag;
                }),
              );

              if (updatedTag != null) {
                onTagEdit(initialTag, updatedTag);
              }
            } else {
              onTagAdd(filename.value);
            }
            onDismiss();
          }}
          text={stringResource(R.string.done)}
          iconStart={R.drawable.ic_custom_document_s}
          enabled={filename.value.length > 0}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <Row modifier={Modifier.padding({ start: 0, end: 32 })} verticalAlignment={Alignment.CenterVertically}>
        <ModalTitle text={initialTag == null ? 'Tag Name' : 'Edit Tag Name'} />

        <Spacer modifier={Modifier.weight(1)} />

        {initialTag != null ? (
          <DeleteButton
            hasShadow={false}
            onClick={() => {
              onTagDelete(initialTag);
            }}
          />
        ) : null}
      </Row>

      <Spacer modifier={Modifier.height(24)} />

      <IvyTitleTextField
        modifier={Modifier.padding({ horizontal: 32 }).focusRequester(titleFocus)}
        dividerModifier={Modifier.padding({ horizontal: 24 })}
        value={titleTextFieldValue.value}
        hint="Enter TagName"
        keyboardOptions={KeyboardOptions({
          autoCorrect: true,
          keyboardType: KeyboardType.Text,
          imeAction: ImeAction.Next,
          capitalization: KeyboardCapitalization.Sentences,
        })}
        keyboardActions={KeyboardActions({
          onNext: () => {},
        })}
        onValueChanged={(it) => {
          titleTextFieldValue.value = it;
          filename.value = it.text;
        }}
      />

      <TitleFocusEffect titleFocus={titleFocus} />
    </IvyModal>
  );
});

// NOTE(port): `LaunchedEffect(titleFocus) { titleFocus.requestFocus() }` lived inside the modal's content
// lambda (composed only while the modal is shown); extracted into a component to keep that behavior.
const TitleFocusEffect = composable(function TitleFocusEffect({ titleFocus }: { titleFocus: FocusRequester }) {
  LaunchedEffect([titleFocus], () =>
    Effect.sync(() => {
      titleFocus.requestFocus();
    }),
  );
  return null;
});
