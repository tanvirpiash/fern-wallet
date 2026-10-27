/**
 * Settings edit sheets: profile name (Kotlin `NameModal`), start day of the month
 * (Kotlin `ChooseStartDateOfMonthModal`) and the time zone (Fern only). They follow the Fern sheet conventions:
 * `visible` + `onDismiss`, the form resets each time the sheet opens.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';
import { useOpenSession } from '@fern/fern/components';
import {
  Button,
  EmptyState,
  FText,
  GroupedRow,
  groupPosition,
  Icons,
  ListGroup,
  ListRow,
  SearchField,
  SectionHeader,
  Sheet,
  Tappable,
  TextField,
  useFern,
} from '@fern/fern/ui';
import { t } from '@fern/core/i18n';
import { isBlank } from '@fern/core/text';
import { nowInstant } from '@fern/core/time/clock';
import { searchTimeZones, timeZoneOptions, type TimeZoneChoice } from '../logic/timeZones';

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
      title={t('edit_name')}
      footer={<Button label={t('save')} onPress={save} fullWidth />}
    >
      <TextField
        value={value}
        onChangeText={setValue}
        placeholder={t('what_is_your_name')}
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
    <Sheet visible={visible} onDismiss={onDismiss} title={t('choose_start_date_of_month')}>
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

// ---------------------------------------------------------------- time zone

export interface TimeZoneSheetProps {
  visible: boolean;
  onDismiss: () => void;
  choice: TimeZoneChoice;
  /** an IANA id, or null = follow the device; the sheet closes itself */
  onSelect: (id: string | null) => void;
}

/** "Use device time zone" + every IANA zone (sorted by GMT offset), searchable by city, region or offset. */
export function TimeZoneSheet(props: TimeZoneSheetProps): ReactNode {
  const session = useOpenSession(props.visible);
  return <TimeZoneSheetBody key={session} {...props} />;
}

function TimeZoneSheetBody({ visible, onDismiss, choice, onSelect }: TimeZoneSheetProps): ReactNode {
  const { space } = useFern();
  const { height } = useWindowDimensions();
  const [query, setQuery] = useState('');
  // offsets as of opening the sheet
  const options = useMemo(() => (visible ? timeZoneOptions(nowInstant()) : []), [visible]);
  const items = useMemo(() => searchTimeZones(options, query), [options, query]);
  const pick = (id: string | null): void => {
    onSelect(id);
    onDismiss();
  };
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('time_zone')}
      subtitle={t('time_zone_description')}
      scroll={false}
    >
      {/* a fixed body height: the sheet doesn't jump while filtering; it shrinks with the sheet above the keyboard */}
      <View style={{ height: Math.round(height * 0.62), flexShrink: 1, gap: space.s }}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('time_zone_search')} />
        <FlatList
          strictMode
          data={items}
          keyExtractor={(it) => it.id}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={20}
          ListHeaderComponent={
            isBlank(query) ? (
              <View>
                <ListGroup>
                  <ListRow
                    icon={Icons.Device}
                    title={t('time_zone_use_device')}
                    subtitle={choice.deviceLabel}
                    selected={choice.pinnedId == null}
                    onPress={() => pick(null)}
                  />
                </ListGroup>
                <SectionHeader title={t('time_zone_all')} />
              </View>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <GroupedRow position={groupPosition(index, items.length)} dividerInset={space.l}>
              <ListRow
                title={item.city}
                subtitle={item.region !== '' ? item.region : null}
                value={item.offsetLabel}
                selected={item.id === choice.pinnedId}
                onPress={() => pick(item.id)}
              />
            </GroupedRow>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={Icons.Search}
              title={t('time_zone_no_results', query.trim())}
              style={{ paddingVertical: space.xxl }}
            />
          }
        />
      </View>
    </Sheet>
  );
}
