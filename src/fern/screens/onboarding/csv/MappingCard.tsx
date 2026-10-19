/**
 * Kotlin `mappingRow` + the metadata editors (`AmountMetadata`, `TypeMetadata`, `DateMetadataUI`): one Ivy field,
 * its help text, a chip per CSV column (selected = the mapped column) and the parsed sample values. The status ring
 * follows Kotlin: required & failing → danger, parsing → primary (Kotlin green), otherwise neutral.
 */
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Chip, FText, Icon, Icons, Segmented, TextField, useFern } from '@ivy/fern/ui';
import {
  DateMetadata,
  type ColumnMapping,
  type CSVRow,
  type MappingStatus,
  type TrnTypeMetadata,
} from '@ivy/importdata/csv/CSVState';

export function MappingCard<M>({
  columns,
  mapping,
  status,
  onMapTo,
  children,
}: {
  columns: CSVRow;
  mapping: ColumnMapping<M>;
  status: MappingStatus;
  onMapTo: (index: number, name: string) => void;
  /** metadata editor */
  children?: ReactNode;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const failing = mapping.required && !status.success;
  const ring = failing ? colors.danger : status.success ? colors.primary : colors.border;
  return (
    <View
      style={{
        borderRadius: radius.l,
        borderWidth: failing || status.success ? 1.5 : 1,
        borderColor: ring,
        backgroundColor: colors.surface,
        paddingVertical: space.l,
        gap: space.m,
      }}
    >
      <View style={{ paddingHorizontal: space.l, gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
          <FText variant="h3" style={{ flex: 1 }}>
            {mapping.ivyColumn}
          </FText>
          <StatusPill required={mapping.required} success={status.success} />
        </View>
        <FText variant="caption" color="textMuted">
          {mapping.helpInfo}
        </FText>
      </View>

      <View style={{ gap: space.s }}>
        <FText variant="label" color="textMuted" style={{ paddingHorizontal: space.l }}>
          Choose a matching CSV column:
        </FText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: space.l, gap: space.s }}
        >
          {columns.values.map((column, index) => (
            <Chip
              key={`${index}:${column}`}
              label={column === '' ? `Column ${index + 1}` : column}
              selected={column === mapping.name}
              onPress={() => onMapTo(index, column)}
            />
          ))}
        </ScrollView>
      </View>

      {children != null && <View style={{ paddingHorizontal: space.l, gap: space.s }}>{children}</View>}

      {status.sampleValues.length > 0 && (
        <View style={{ gap: space.s }}>
          <FText variant="overline" color="textMuted" style={{ paddingHorizontal: space.l }}>
            Parsed samples
          </FText>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            contentContainerStyle={{ paddingHorizontal: space.l, gap: space.xs }}
          >
            {status.sampleValues.map((v, i) => (
              <View
                key={i}
                style={{
                  paddingHorizontal: space.s,
                  paddingVertical: space.xs,
                  borderRadius: radius.xs,
                  backgroundColor: status.success ? colors.primarySoft : colors.surfaceAlt,
                  maxWidth: 160,
                }}
              >
                <FText variant="caption" color={status.success ? 'onPrimarySoft' : 'textMuted'} numberOfLines={1}>
                  {v === '' ? '—' : v}
                </FText>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

function StatusPill({ required, success }: { required: boolean; success: boolean }): ReactNode {
  const { colors, radius, space } = useFern();
  const bg = success ? colors.primarySoft : required ? colors.dangerSoft : colors.surfaceAlt;
  const fg = success ? colors.onPrimarySoft : required ? colors.danger : colors.textMuted;
  const label = success ? 'Parsed' : required ? 'Required' : 'Optional';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingHorizontal: space.s,
        height: 24,
        borderRadius: radius.pill,
        backgroundColor: bg,
      }}
    >
      {success && <Icon icon={Icons.Check} size={14} color={fg} strokeWidth={2.6} />}
      <FText variant="caption" color={fg}>
        {label}
      </FText>
    </View>
  );
}

// ---------------------------------------------------------------- metadata editors

/** Kotlin `AmountMetadata`: multiplier stepper (`/10` · value · `*10`), the exact Kotlin arithmetic. */
export function AmountMultiplierEditor({
  multiplier,
  onChange,
}: {
  multiplier: number;
  onChange: (multiplier: number) => void;
}): ReactNode {
  const { space } = useFern();
  // Kotlin `Int / 10` truncates toward zero
  const div10 = (n: number): number => Math.trunc(n / 10);
  const label = multiplier < 0 ? `/${Math.abs(multiplier)}` : multiplier > 1 ? `*${Math.abs(multiplier)}` : 'None';
  return (
    <>
      <FText variant="label" color="textMuted">
        Multiplier
      </FText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Button
          label="/10"
          variant="tonal"
          size="s"
          onPress={() => onChange(multiplier < 0 ? multiplier * 10 : multiplier === 1 ? -10 : div10(multiplier))}
        />
        <FText variant="amountM" color="primary" align="center" style={{ minWidth: 64 }}>
          {label}
        </FText>
        <Button
          label="*10"
          variant="tonal"
          size="s"
          onPress={() =>
            onChange(
              multiplier === -10 ? 1 : multiplier === -1 ? 10 : multiplier > 0 ? multiplier * 10 : div10(multiplier),
            )
          }
        />
      </View>
    </>
  );
}

/** Kotlin `TypeMetadata`: "Income contains …", "Expense contains …", "(optional) Transfer contains …". */
export function TypeMetadataEditor({
  metadata,
  onChange,
}: {
  metadata: TrnTypeMetadata;
  onChange: (meta: TrnTypeMetadata) => void;
}): ReactNode {
  return (
    <>
      <ContainsField
        label="Income contains"
        value={metadata.income}
        onChange={(income) => onChange({ ...metadata, income })}
      />
      <ContainsField
        label="Expense contains"
        value={metadata.expense}
        onChange={(expense) => onChange({ ...metadata, expense })}
      />
      <ContainsField
        label="Transfer contains (optional)"
        value={metadata.transfer ?? ''}
        onChange={(transfer) => onChange({ ...metadata, transfer })}
      />
    </>
  );
}

/** Kotlin `LabelContainsField`: local text state seeded once (events are applied asynchronously by the VM). */
function ContainsField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}): ReactNode {
  const [text, setText] = useState(value);
  return (
    <TextField
      label={label}
      value={text}
      autoCapitalize="none"
      onChangeText={(v) => {
        setText(v);
        onChange(v);
      }}
    />
  );
}

/** Kotlin `DateMetadataUI`: which comes first in the date format. */
export function DateMetadataEditor({
  metadata,
  onChange,
}: {
  metadata: DateMetadata;
  onChange: (meta: DateMetadata) => void;
}): ReactNode {
  return (
    <>
      <FText variant="label" color="textMuted">
        Which is first in the format?
      </FText>
      <Segmented
        options={[
          { value: DateMetadata.DateFirst, label: 'Day (1…31)' },
          { value: DateMetadata.MonthFirst, label: 'Month (1…12 / Jan)' },
        ]}
        value={metadata}
        onChange={onChange}
      />
    </>
  );
}
