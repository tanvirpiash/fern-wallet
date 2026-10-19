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
import * as Result from 'effect/Result';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  FText,
  Icon,
  IconButton,
  Icons,
  SearchField,
  Sheet,
  Tappable,
  TextField,
  useFern,
} from '@ivy/fern/ui';
import { R } from '@ivy/R';
import { useOpenSession } from './internal';

export interface TagPickerProps {
  visible: boolean;
  onDismiss: () => void;
  /** all tags (already filtered by the VM's search query) */
  tags: readonly Tag[];
  /** selected tag ids (`transactionAssociatedTags`) */
  selectedTagIds: readonly TagId[];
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
  const isSelected = (tag: Tag): boolean => selectedTagIds.some((id) => id.value === tag.id.value);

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
        title={stringResource(R.string.tags)}
        footer={<Button label={stringResource(R.string.done)} onPress={close} fullWidth />}
      >
        <SearchField
          value={query}
          onChangeText={(q) => {
            setQuery(q);
            onSearch(q);
          }}
          placeholder={stringResource(R.string.search_tags)}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginTop: space.l }}>
          {!selectOnly && onCreate && (
            <Chip label="New tag" icon={Icons.Add} onPress={() => setEditor({ tag: null })} />
          )}
          {tags.map((tag) => {
            const on = isSelected(tag);
            return (
              <TagChip
                key={tag.id.value}
                tag={tag}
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
        title={stringResource(R.string.confirm_deletion)}
        message={`Are you sure you want to delete the following tag: '${toDelete?.name.value ?? ''}'?`}
        confirmLabel={stringResource(R.string.delete)}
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

/** A `Chip` look-alike that also takes a long-press (`Chip` has no `onLongPress`). */
function TagChip({
  tag,
  selected,
  onPress,
  onLongPress,
}: {
  tag: Tag;
  selected: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}): ReactNode {
  const { colors, radius } = useFern();
  const label = `#${tag.name.value}`;
  const fg = selected ? colors.onPrimarySoft : colors.text;
  return (
    <Tappable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={{
        height: 36,
        paddingLeft: 10,
        paddingRight: 14,
        borderRadius: radius.pill,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? colors.primarySoft : colors.surface,
        borderWidth: 1,
        borderColor: selected ? colors.primarySoft : colors.border,
      }}
    >
      <Icon icon={selected ? Icons.Check : Icons.Tag} size={16} color={fg} />
      <FText variant="label" color={fg} numberOfLines={1}>
        {label}
      </FText>
    </Tappable>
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
  tag,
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
  const [name, setName] = useState(tag?.name.value ?? '');
  // Kotlin AddOrEditTagModal: edit keeps the tag and replaces its name; create sends the raw name
  const save = (): void => {
    if (tag != null) {
      const newName = Result.getOrNull(NotBlankTrimmedString.from(name));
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
          <IconButton
            icon={Icons.Delete}
            label={stringResource(R.string.delete)}
            color="danger"
            onPress={() => onDelete(tag)}
          />
        ) : undefined
      }
      footer={<Button label={stringResource(R.string.done)} onPress={save} disabled={name.length === 0} fullWidth />}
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
