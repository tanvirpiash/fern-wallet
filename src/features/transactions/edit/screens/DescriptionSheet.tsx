import { useState, type ReactNode } from 'react';
import { t } from '@fern/core/i18n';
import { useOpenSession } from '@fern/fern/components';
import { Button, IconButton, Icons, Sheet, TextField, useFern } from '@fern/fern/ui';

/** Kotlin `DescriptionModal`: edit the description; delete clears it (null). */
export function DescriptionSheet({
  visible,
  onDismiss,
  description,
  onChange,
}: {
  visible: boolean;
  onDismiss: () => void;
  description: string | null;
  onChange: (description: string | null) => void;
}): ReactNode {
  const session = useOpenSession(visible);
  return (
    <DescriptionSheetBody
      key={session}
      visible={visible}
      onDismiss={onDismiss}
      description={description}
      onChange={onChange}
    />
  );
}

function DescriptionSheetBody({
  visible,
  onDismiss,
  description,
  onChange,
}: {
  visible: boolean;
  onDismiss: () => void;
  description: string | null;
  onChange: (description: string | null) => void;
}): ReactNode {
  const { colors } = useFern();
  const [text, setText] = useState(description ?? '');
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('description')}
      headerAction={
        description != null ? (
          <IconButton
            icon={Icons.Delete}
            label={t('delete')}
            color={colors.danger}
            onPress={() => {
              onChange(null);
              onDismiss();
            }}
          />
        ) : undefined
      }
      footer={
        <Button
          label={t('save')}
          onPress={() => {
            onChange(text);
            onDismiss();
          }}
          fullWidth
        />
      }
    >
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t('description_text_field_hint')}
        multiline
        autoFocus
      />
    </Sheet>
  );
}
