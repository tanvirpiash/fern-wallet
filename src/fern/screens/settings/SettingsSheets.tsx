/**
 * Settings edit sheets: profile name (Kotlin `NameModal`) and start day of the month
 * (Kotlin `ChooseStartDateOfMonthModal`). Both follow the Fern sheet conventions: `visible` + `onDismiss`, the form
 * resets each time the sheet opens.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { useOpenSession } from '@ivy/fern/components';
import { Button, FText, Sheet, Tappable, TextField, useFern } from '@ivy/fern/ui';
import { R } from '@ivy/R';

// ---------------------------------------------------------------- name

export interface NameSheetProps {
  visible: boolean;
  onDismiss: () => void;
  name: string;
  onSave: (newName: string) => void;
}

export function NameSheet(props: NameSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <NameSheetBody key={session} {...props} />;
}

function NameSheetBody({ visible, onDismiss, name, onSave }: NameSheetProps): ReactNode {
  const [value, setValue] = useState(name);
  const save = (): void => {
    // Kotlin passes the text as typed (no trim)
    onSave(value);
    onDismiss();
  };
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={stringResource(R.string.edit_name)}
      footer={<Button label={stringResource(R.string.save)} onPress={save} fullWidth />}
    >
      <TextField
        value={value}
        onChangeText={setValue}
        placeholder={stringResource(R.string.what_is_your_name)}
        autoFocus
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={save}
      />
    </Sheet>
  );
}

// ---------------------------------------------------------------- start day of month

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
const PER_ROW = 7;

export function StartDayOfMonthSheet({
  visible,
  onDismiss,
  selected,
  onSelect,
}: {
  visible: boolean;
  onDismiss: () => void;
  selected: number;
  onSelect: (day: number) => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const rows: number[][] = [];
  for (let i = 0; i < DAYS.length; i += PER_ROW) rows.push(DAYS.slice(i, i + PER_ROW));
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={stringResource(R.string.choose_start_date_of_month)}>
      <View style={{ gap: space.s }}>
        {rows.map((row) => (
          <View key={row[0]} style={{ flexDirection: 'row', gap: space.s }}>
            {row.map((day) => {
              const active = day === selected;
              return (
                <Tappable
                  key={day}
                  onPress={() => {
                    // Kotlin: selecting a day saves and closes
                    onSelect(day);
                    onDismiss();
                  }}
                  // tiles can be ~44dp wide on small phones; the slop fills the gap so the touch target is ≥ 48dp
                  hitSlop={4}
                  accessibilityLabel={`${day}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  style={{
                    flex: 1,
                    aspectRatio: 1,
                    maxHeight: 52,
                    minHeight: 40,
                    borderRadius: radius.m,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? colors.primary : colors.surfaceAlt,
                  }}
                >
                  <FText variant="label" color={active ? 'onPrimary' : 'text'} tabular>
                    {day}
                  </FText>
                </Tappable>
              );
            })}
            {row.length < PER_ROW &&
              Array.from({ length: PER_ROW - row.length }, (_, i) => <View key={`pad${i}`} style={{ flex: 1 }} />)}
          </View>
        ))}
      </View>
    </Sheet>
  );
}
