/**
 * `TagPicker` — tags sheet: search, tap to select/deselect, "New tag", long-press to rename or delete (delete behind a
 * `Dialog`). Props mirror the EditTransaction `TagEvent`s:
 *
 *   <TagPicker visible={open} onDismiss={…}
 *     tags={state.tags} selectedTagIds={state.transactionAssociatedTags}
 *     onSearch={(query) => onEvent(TagEvent.OnTagSearch({ query }))}
 *     onSelect={(selectedTag) => onEvent(TagEvent.OnTagSelect({ selectedTag }))}
 *     onDeselect={(selectedTag) => onEvent(TagEvent.OnTagDeSelect({ selectedTag }))}
 *     onCreate={(name) => onEvent(TagEvent.SaveTag({ name }))}
 *     onEdit={(oldTag, newTag) => onEvent(TagEvent.OnTagEdit({ oldTag, newTag }))}
 *     onDelete={(selectedTag) => onEvent(TagEvent.OnTagDelete({ selectedTag }))} />
 *
 * Reports use it with `selectOnly` (no create/edit/delete). Functional reference: Kotlin `ShowTagModal` +
 * `AddOrEditTagModal`.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { notBlankTrimmed } from '@fern/core/values';
import type { Tag } from '@fern/features/tags/data/tags';
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  FText,
  IconButton,
  Icons,
  SearchField,
  Sheet,
  TextField,
  useFern,
} from '@fern/fern/ui';
import { useOpenSession } from './internal';
import { t } from '@fern/core/i18n';

export interface TagPickerProps {
  visible: boolean;
  onDismiss: () => void;
  /** all tags (already filtered by the VM's search query) */
  tags: readonly Tag[];
  /** selected tag ids (`transactionAssociatedTags`) */
  selectedTagIds: readonly string[];
  /** `TagEvent.OnTagSearch({ query })` */
  onSearch: (query: string) => void;
  onSelect: (tag: Tag) => void;
  onDeselect: (tag: Tag) => void;
  /** `TagEvent.SaveTag({ name })` (hidden in `selectOnly`) */
  onCreate?: (name: string) => void;
  /** `TagEvent.OnTagEdit({ oldTag, newTag })` */
  onEdit?: (oldTag: Tag, newTag: Tag) => void;
  /** `TagEvent.OnTagDelete({ selectedTag })` */
  onDelete?: (tag: Tag) => void;
  /** pick only: no create / edit / delete (Kotlin `selectOnlyMode`, reports filter) */
  selectOnly?: boolean;
}

export function TagPicker({
  visible,
  onDismiss,
  tags,
  selectedTagIds,
  onSearch,
  onSelect,
  onDeselect,
  onCreate,
  onEdit,
  onDelete,
  selectOnly = false,
}: TagPickerProps): ReactNode {
  const { space } = useFern();
  const [query, setQuery] = useState('');
  // editor: null = closed, { tag: null } = new tag, { tag } = edit
  const [editor, setEditor] = useState<{ tag: Tag | null } | null>(null);
  const [toDelete, setToDelete] = useState<Tag | null>(null);
  const isSelected = (tag: Tag): boolean => selectedTagIds.includes(tag.id);

  const close = (): void => {
    if (query !== '') {
      setQuery('');
      onSearch('');
    }
    onDismiss();
  };

  return (
    <>
      <Sheet
        visible={visible}
        onDismiss={close}
        title={t('tags')}
        footer={<Button label={t('done')} onPress={close} fullWidth />}
      >
        <SearchField
          value={query}
          onChangeText={(q) => {
            setQuery(q);
            onSearch(q);
          }}
          placeholder={t('search_tags')}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginTop: space.l }}>
          {!selectOnly && onCreate && (
            <Chip label="New tag" icon={Icons.Add} onPress={() => setEditor({ tag: null })} />
          )}
          {tags.map((tag) => {
            const on = isSelected(tag);
            return (
              <Chip
                key={tag.id}
                label={`#${tag.name}`}
                icon={Icons.Tag}
                selected={on}
                onPress={() => (on ? onDeselect(tag) : onSelect(tag))}
                onLongPress={!selectOnly && (onEdit || onDelete) ? () => setEditor({ tag }) : undefined}
              />
            );
          })}
        </View>
        {tags.length === 0 && <EmptyState icon={Icons.Tags} title="No tags" style={{ paddingVertical: space.xxl }} />}
        {!selectOnly && tags.length > 0 && (onEdit || onDelete) && (
          <FText variant="caption" color="textSubtle" style={{ marginTop: space.l }}>
            Long-press a tag to rename or delete it.
          </FText>
        )}
      </Sheet>

      <TagEditSheet
        visible={editor != null}
        tag={editor?.tag ?? null}
        onDismiss={() => setEditor(null)}
        onCreate={(name) => onCreate?.(name)}
        onEdit={(oldTag, newTag) => onEdit?.(oldTag, newTag)}
        onDelete={onDelete ? (tag) => setToDelete(tag) : undefined}
      />

      <Dialog
        visible={toDelete != null}
        onDismiss={() => setToDelete(null)}
        title={t('confirm_deletion')}
        message={`Are you sure you want to delete the following tag: '${toDelete?.name ?? ''}'?`}
        confirmLabel={t('delete')}
        destructive
        onConfirm={() => {
          if (toDelete != null) onDelete?.(toDelete);
          setToDelete(null);
          setEditor(null);
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------- create / rename

function TagEditSheet(props: {
  visible: boolean;
  tag: Tag | null;
  onDismiss: () => void;
  onCreate: (name: string) => void;
  onEdit: (oldTag: Tag, newTag: Tag) => void;
  onDelete?: (tag: Tag) => void;
}): ReactNode {
  const session = useOpenSession(props.visible);
  return <TagEditSheetBody key={session} {...props} />;
}

function TagEditSheetBody({
  visible,
  tag: tagProp,
  onDismiss,
  onCreate,
  onEdit,
  onDelete,
}: {
  visible: boolean;
  tag: Tag | null;
  onDismiss: () => void;
  onCreate: (name: string) => void;
  onEdit: (oldTag: Tag, newTag: Tag) => void;
  onDelete?: (tag: Tag) => void;
}): ReactNode {
  // keep the tag the sheet opened with while it animates out (the title must not flip to "Tag Name")
  const [openedTag] = useState(tagProp);
  const tag = visible ? tagProp : openedTag;
  const [name, setName] = useState(tag?.name ?? '');
  // Kotlin AddOrEditTagModal: edit keeps the tag and replaces its name; create sends the raw name
  const save = (): void => {
    if (tag != null) {
      const newName = notBlankTrimmed(name);
      if (newName != null) onEdit(tag, { ...tag, name: newName });
    } else {
      onCreate(name);
    }
    onDismiss();
  };
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={tag == null ? 'Tag Name' : 'Edit Tag Name'}
      headerAction={
        tag != null && onDelete ? (
          <IconButton icon={Icons.Delete} label={t('delete')} color="danger" onPress={() => onDelete(tag)} />
        ) : undefined
      }
      footer={<Button label={t('done')} onPress={save} disabled={name.length === 0} fullWidth />}
    >
      <TextField
        value={name}
        onChangeText={setName}
        placeholder="Enter TagName"
        icon={Icons.Tag}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => {
          if (name.length > 0) save();
        }}
      />
    </Sheet>
  );
}
