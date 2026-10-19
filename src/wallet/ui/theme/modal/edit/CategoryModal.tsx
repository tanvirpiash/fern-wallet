import * as Result from 'effect/Result';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, remember, overlayComposable } from '@ivy/compose/runtime';
import {
  FocusRequester,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  type TextFieldValue,
} from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, Color, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import type { Category } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { IvyColorPicker } from '@ivy/domain/legacy/ui/IvyColorPicker';
import { UUID } from '@ivy/kotlin/UUID';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import type { DrawableRes } from '@ivy/R/drawable';
import { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { Ivy, dynamicContrast } from '@ivy/wallet/ui/theme/IvyColors';
import { ItemIconMDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyNameTextField } from '@ivy/wallet/ui/theme/components/IvyNameTextFieldValue';
import { ChooseIconModal } from '@ivy/wallet/ui/theme/modal/ChooseIconModal';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalAddSave, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface CategoryModalData {
  readonly category: Category | null;
  readonly id: UUID;
  readonly autoFocusKeyboard: boolean;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function CategoryModalData(
  p: Omit<CategoryModalData, 'id' | 'autoFocusKeyboard'> & { id?: UUID; autoFocusKeyboard?: boolean },
): CategoryModalData {
  return { id: UUID.randomUUID(), autoFocusKeyboard: true, ...p };
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CategoryModal = overlayComposable(function CategoryModal({
  modal,
  onCreateCategory,
  onEditCategory,
  dismiss,
}: {
  modal: CategoryModalData | null;
  onCreateCategory: (data: CreateCategoryData) => void;
  onEditCategory: (category: Category) => void;
  dismiss: () => void;
}) {
  const initialCategory = modal?.category ?? null;
  const nameTextFieldValue = remember(
    () => mutableStateOf(selectEndTextFieldValue(initialCategory?.name?.value ?? null)),
    [modal],
  );
  const color = remember(
    () => mutableStateOf<ComposeColor>(initialCategory?.color != null ? Color(initialCategory.color.value) : Ivy),
    [modal],
  );
  const icon = remember(() => mutableStateOf<IconAsset | null>(initialCategory?.icon ?? null), [modal]);

  const chooseIconModalVisible = remember(() => mutableStateOf(false), [modal]);

  return (
    <>
      <IvyModal
        id={modal?.id ?? null}
        visible={modal != null}
        dismiss={dismiss}
        PrimaryAction={() => (
          <ModalAddSave
            item={modal?.category ?? null}
            enabled={isNotNullOrBlank(nameTextFieldValue.value.text)}
            onClick={() => {
              if (initialCategory != null) {
                const updatedCategory = Result.getOrNull(
                  Result.gen(function* () {
                    return {
                      ...initialCategory,
                      name: yield* NotBlankTrimmedString.from(nameTextFieldValue.value.text.trim()),
                      color: ColorInt(color.value.toArgb()),
                      icon: icon.value,
                    } satisfies Category;
                  }),
                );

                if (updatedCategory != null) {
                  onEditCategory(updatedCategory);
                }
              } else {
                onCreateCategory(
                  CreateCategoryData({
                    name: nameTextFieldValue.value.text.trim(),
                    color: color.value,
                    icon: icon.value?.id ?? null,
                  }),
                );
              }

              dismiss();
            }}
          />
        )}
      >
        <Spacer modifier={Modifier.height(32)} />

        <ModalTitle
          text={
            modal?.category != null ? stringResource(R.string.edit_category) : stringResource(R.string.create_category)
          }
        />

        <Spacer modifier={Modifier.height(24)} />

        <IconNameRow
          hint={stringResource(R.string.category_name)}
          defaultIcon={R.drawable.ic_custom_category_m}
          color={color.value}
          icon={icon.value?.id ?? null}
          autoFocusKeyboard={modal?.autoFocusKeyboard ?? true}
          nameTextFieldValue={nameTextFieldValue.value}
          setNameTextFieldValue={(it) => {
            nameTextFieldValue.value = it;
          }}
          showChooseIconModal={() => {
            chooseIconModalVisible.value = true;
          }}
        />

        <Spacer modifier={Modifier.height(40)} />

        <IvyColorPicker
          selectedColor={color.value}
          onColorSelected={(it) => {
            color.value = it;
          }}
        />

        <Spacer modifier={Modifier.height(48)} />
      </IvyModal>

      <ChooseIconModal
        visible={chooseIconModalVisible.value}
        initialIcon={icon.value?.id ?? 'category'}
        color={color.value}
        dismiss={() => {
          chooseIconModalVisible.value = false;
        }}
        onIconChosen={(it) => {
          icon.value = it != null ? IconAsset.unsafe(it) : null;
        }}
      />
    </>
  );
});

export const IconNameRow = composable(function IconNameRow({
  hint,
  defaultIcon,
  color,
  icon,

  autoFocusKeyboard,

  nameTextFieldValue,
  setNameTextFieldValue,

  showChooseIconModal,
}: {
  hint: string;
  defaultIcon: DrawableRes;
  color: ComposeColor;
  icon: string | null;

  autoFocusKeyboard: boolean;

  nameTextFieldValue: TextFieldValue;
  setNameTextFieldValue: (value: TextFieldValue) => void;

  showChooseIconModal: () => void;
}) {
  // NOTE(port): not remembered in Kotlin either — a new FocusRequester on every recomposition.
  const nameFocus = new FocusRequester();

  onScreenStart(() => {
    if (autoFocusKeyboard) {
      nameFocus.requestFocus();
    }
  });

  const view = LocalView.current;

  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      <ItemIconMDefaultIcon
        modifier={Modifier.clip(CircleShape)
          .background(color, CircleShape)
          .clickable(() => {
            showChooseIconModal();
          })
          .testTag('modal_item_icon')}
        iconName={icon}
        tint={dynamicContrast(color)}
        defaultIcon={defaultIcon}
      />

      <IvyNameTextField
        modifier={Modifier.padding({ start: 28, end: 36 }).focusRequester(nameFocus)}
        underlineModifier={Modifier.padding({ start: 24, end: 32 })}
        value={nameTextFieldValue}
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
          setNameTextFieldValue(newValue);
        }}
      />
    </Row>
  );
});

// @Preview PreviewCategoryModal omitted
