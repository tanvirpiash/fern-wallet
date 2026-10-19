import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text, TextOverflow } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import { TagMapper } from '@ivy/data/repository/mapper/TagMapper';
import { Blue2Dark } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import type { ImmutableList } from '@ivy/kotlin/collections';
import { nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { SearchInput } from '@ivy/legacy/ui/SearchInput';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { IvyBorderButton } from '@ivy/wallet/ui/theme/components/IvyBorderButton';
import { IvyCircleButton } from '@ivy/wallet/ui/theme/components/IvyCircleButton';
import { WrapContentRow } from '@ivy/wallet/ui/theme/components/WrapContentRow';
import { findContrastTextColor, Gradient } from '@ivy/wallet/ui/theme/IvyColors';
import { DeleteModal } from '@ivy/wallet/ui/theme/modal/DeleteModal';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalPositiveButton, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';
import { AddOrEditTagModal } from './AddOrEditTagModal';

// NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped. Emits several modals into the parent Box;
// each modal positions itself.
export const ShowTagModal = overlayComposable(function ShowTagModal({
  onDismiss,
  allTagList,
  selectedTagList,
  onTagAdd,
  onTagEdit,
  onTagDelete,
  onTagSelected,
  onTagDeSelected,
  modifier = Modifier,
  id = UUID.randomUUID(),
  visible = false,
  selectOnlyMode = false,
  onTagSearch,
}: {
  onDismiss: () => void;
  allTagList: ImmutableList<Tag>;
  selectedTagList: ImmutableList<TagId>;
  onTagAdd: (name: string) => void;
  onTagEdit: (oldTag: Tag, newTag: Tag) => void;
  onTagDelete: (tag: Tag) => void;
  onTagSelected: (tag: Tag) => void;
  onTagDeSelected: (tag: Tag) => void;
  /** UNUSED_PARAMETER */
  modifier?: ModifierImpl;
  id?: UUID;
  visible?: boolean;
  selectOnlyMode?: boolean;
  onTagSearch: (query: string) => void;
}) {
  const showTagAddModal = remember(() => mutableStateOf(false));

  const deleteTagModalVisible = remember(() => mutableStateOf(false));

  const selectedTag = remember(() => mutableStateOf<Tag | null>(null));

  const selectedTagId = remember(
    () => mutableStateOf<TagId>(selectedTag.value?.id ?? TagMapper.createNewTagId()),
    [selectedTag.value],
  );

  const searchQueryTextFieldValue = remember(() => mutableStateOf(selectEndTextFieldValue('')), [visible]);

  const view = LocalView.current;

  return (
    <>
      <IvyModal
        id={id}
        visible={visible}
        dismiss={onDismiss}
        PrimaryAction={() => (
          <ModalPositiveButton
            onClick={onDismiss}
            text={stringResource(R.string.done)}
            iconStart={R.drawable.ic_custom_document_s}
          />
        )}
        scrollState={null}
      >
        <HideKeyboard />

        <Spacer modifier={Modifier.height(32)} />

        <ModalTitle text={stringResource(R.string.tags)} />

        <Spacer modifier={Modifier.height(24)} />

        <SearchInput
          searchQueryTextFieldValue={searchQueryTextFieldValue.value}
          hint={stringResource(R.string.search_tags)}
          onSetSearchQueryTextField={(it) => {
            searchQueryTextFieldValue.value = it;
            onTagSearch(it.text);
          }}
        />

        <Spacer modifier={Modifier.height(24)} />

        <TagList
          transactionTags={allTagList}
          selectedTagList={selectedTagList}
          selectOnlyMode={selectOnlyMode}
          onAddNewTag={() => {
            showTagAddModal.value = true;
          }}
          onTagSelected={(it) => {
            onTagSelected(it);
          }}
          onTagDeSelected={(it) => {
            onTagDeSelected(it);
          }}
          onTagLongClick={(it) => {
            if (!selectOnlyMode) {
              selectedTag.value = it;
              showTagAddModal.value = true;
            }
          }}
        />
      </IvyModal>

      <AddOrEditTagModal
        id={selectedTagId.value}
        initialTag={selectedTag.value}
        visible={showTagAddModal.value}
        onDismiss={() => {
          showTagAddModal.value = false;
          selectedTag.value = null;
        }}
        onTagAdd={(it) => {
          onTagAdd(it);
          selectedTag.value = null;
          selectedTagId.value = TagMapper.createNewTagId();
        }}
        onTagDelete={() => {
          deleteTagModalVisible.value = true;
          hideKeyboard(view);
        }}
        onTagEdit={(oldTag, newTag) => {
          onTagEdit(oldTag, newTag);
        }}
      />

      <DeleteModal
        visible={deleteTagModalVisible.value}
        title={stringResource(R.string.confirm_deletion)}
        description={`Are you sure you want to delete the following tag:\t'${selectedTag.value?.name?.value ?? null}' ?`}
        dismiss={() => {
          deleteTagModalVisible.value = false;
        }}
        onDelete={() => {
          if (selectedTag.value != null) {
            deleteTagModalVisible.value = false;
            onTagDelete(nn(selectedTag.value));
            showTagAddModal.value = false;
            selectedTag.value = null;
          }
        }}
      />
    </>
  );
});

// NOTE(port): Kotlin `List<Any>` of `Tag` and `AddNewTag`; `is Tag` -> `!(it instanceof AddNewTag)`.
type TagListItem = Tag | AddNewTag;

// NOTE(port): Kotlin receiver `ColumnScope` dropped.
const TagList = composable(function TagList({
  transactionTags,
  onAddNewTag,
  selectedTagList,
  selectOnlyMode,
  onTagSelected = () => {},
  onTagDeSelected = () => {},
  onTagLongClick = () => {},
}: {
  transactionTags: ImmutableList<Tag>;
  onAddNewTag: () => void;
  selectedTagList: ImmutableList<TagId>;
  selectOnlyMode: boolean;
  onTagSelected?: (tag: Tag) => void;
  onTagDeSelected?: (tag: Tag) => void;
  onTagLongClick?: (tag: Tag) => void;
}) {
  const tagListWithAddNewTag = remember(() => {
    if (selectOnlyMode) {
      return mutableStateOf<readonly TagListItem[]>(transactionTags);
    } else {
      return mutableStateOf<readonly TagListItem[]>([new AddNewTag(), ...transactionTags]);
    }
  }, [transactionTags]);

  return (
    <WrapContentRow
      modifier={Modifier.padding({ horizontal: 16 })}
      horizontalMarginBetweenItems={12}
      verticalMarginBetweenRows={12}
      items={tagListWithAddNewTag.value}
      ItemContent={(item: unknown) => {
        const it = item as TagListItem;
        if (!(it instanceof AddNewTag)) {
          return (
            <ExistingTag
              tag={it}
              selected={selectedTagList.includes(it.id)}
              onClick={() => onTagSelected(it)}
              onLongClick={() => onTagLongClick(it)}
              onDeselect={() => {
                onTagDeSelected(it);
              }}
            />
          );
        } else {
          return <AddNewTagButton onClick={onAddNewTag} />;
        }
      }}
    />
  );
});

const ExistingTag = composable(function ExistingTag({
  tag,
  selected,
  onClick,
  onLongClick,
  onDeselect,
}: {
  tag: Tag;
  selected: boolean;
  onClick: () => void;
  onLongClick: () => void;
  onDeselect: () => void;
}) {
  const tagColor = Blue2Dark;
  const rFull = UI.shapes.rFull;

  const deselectBtnBackground = findContrastTextColor(tagColor);
  return (
    <Row
      modifier={Modifier.thenIf(selected, (m) => m.drawColoredShadow(tagColor))
        .clip(UI.shapes.rFull)
        .combinedClickable({
          onClick: onClick,
          onLongClick: onLongClick,
        })
        .border(2, selected ? UI.colors.pureInverse : UI.colors.medium, UI.shapes.rFull)
        .thenIf(selected, (m) => m.background(tagColor, rFull))
        .testTag('choose_category_button')}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(selected ? 12 : 8)} />

      {/*
        ItemIconSDefaultIcon(
            modifier = Modifier
                .background(tagColor, CircleShape),
            iconName = category.icon,
            defaultIcon = R.drawable.ic_custom_category_s,
            tint = findContrastTextColor(tagColor)
        )
      */}

      <Text
        modifier={Modifier.padding({ vertical: 12 })
          .padding({
            start: selected ? 12 : 12,
            end: selected ? 20 : 24,
          })
          .weight(1, false)}
        text={`#${tag.name.value}`}
        style={UI.typo.b2.style({
          color: selected ? findContrastTextColor(tagColor) : UI.colors.pureInverse,
          fontWeight: FontWeight.SemiBold,
        })}
        maxLines={1}
        overflow={TextOverflow.Ellipsis}
      />

      {selected ? (
        <>
          <IvyCircleButton
            modifier={Modifier.size(32)}
            icon={R.drawable.ic_remove}
            backgroundGradient={Gradient.solid(deselectBtnBackground)}
            tint={findContrastTextColor(deselectBtnBackground)}
            onClick={() => {
              onDeselect();
            }}
          />

          <Spacer modifier={Modifier.width(8)} />
        </>
      ) : null}
    </Row>
  );
});

const HideKeyboard = composable(function HideKeyboard() {
  const view = LocalView.current;
  onScreenStart(() => hideKeyboard(view));
  return null;
});

const AddNewTagButton = composable(function AddNewTagButton({
  modifier = Modifier,
  onClick,
}: {
  modifier?: ModifierImpl;
  onClick: () => void;
}) {
  return (
    <IvyBorderButton
      modifier={modifier}
      text={stringResource(R.string.add_new)}
      backgroundGradient={Gradient.solid(UI.colors.mediumInverse)}
      iconStart={R.drawable.ic_plus}
      textStyle={UI.typo.b2.style({
        color: UI.colors.pureInverse,
        fontWeight: FontWeight.Bold,
      })}
      iconTint={UI.colors.pureInverse}
      padding={10}
      onClick={onClick}
    />
  );
});

class AddNewTag {}
