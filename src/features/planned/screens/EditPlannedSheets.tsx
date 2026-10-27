// UI: Fresh UI (Fern). The Edit Planned sheets: payment type (Kotlin `ChangeTransactionTypeModal`, no transfer),
// recurring rule (Kotlin `RecurringRuleModal` + `IntervalPickerRow`) and description (Kotlin `DescriptionModal`).
// Same inputs/outputs as the Kotlin modals; new layout.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import { FormLabel, useOpenSession } from '@fern/fern/components';
import {
  Button,
  FText,
  IconButton,
  Icons,
  IconTile,
  ListRow,
  Segmented,
  Sheet,
  Tappable,
  TextField,
  useFern,
} from '@fern/fern/ui';
import { intervalForDisplay } from '@fern/core/time/period';
import { closeDay, formatDateWeekDayLong, formatDateNicely } from '@fern/core/time/format';
import { capitalizeLocal, isNotNullOrBlank } from '@fern/core/text';
import type { LocalDateTime } from '@js-joda/core';
import { pickDate as pickDay } from '@fern/core/time/pickers';
import type { RecurringRuleDraft } from '../hooks/useEditPlannedScreen';
import { typeLabel } from './labels';
import { t } from '@fern/core/i18n';
import { nowLocal } from '@fern/core/time/clock';

// ---------------------------------------------------------------- payment type

const TYPES: readonly TransactionType[] = [TransactionType.INCOME, TransactionType.EXPENSE];

export function PaymentTypeSheet({
  visible,
  onDismiss,
  selected,
  onSelect,
}: {
  visible: boolean;
  onDismiss: () => void;
  selected: TransactionType;
  onSelect: (type: TransactionType) => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={t('set_payment_type')}>
      <View style={{ gap: space.xxs }}>
        {TYPES.map((type) => {
          const income = type === TransactionType.INCOME;
          return (
            <ListRow
              key={type}
              title={typeLabel(type)}
              leading={<IconTile icon={income ? Icons.Income : Icons.Expense} tone={income ? 'income' : 'expense'} />}
              selected={type === selected}
              onPress={() => onSelect(type)}
              accessibilityRole="radio"
            />
          );
        })}
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------- recurring rule

export interface RecurringRuleSheetProps {
  /** the rule it opens with (null = closed) */
  modal: RecurringRuleDraft | null;
  onDismiss: () => void;
  /** Kotlin `onRuleChanged(startDate, oneTime, intervalN, intervalType)` (the sheet has already been dismissed) */
  onRuleChanged: (startDate: LocalDateTime, oneTime: boolean, intervalN: number, intervalType: IntervalType) => void;
}

export function RecurringRuleSheet(props: RecurringRuleSheetProps): ReactNode {
  const session = useOpenSession(props.modal != null);
  return <RecurringRuleSheetBody key={session} {...props} />;
}

const INTERVALS: readonly IntervalType[] = [IntervalType.DAY, IntervalType.WEEK, IntervalType.MONTH, IntervalType.YEAR];
/** Kotlin `RepeatIntervalCharLimit` */
const INTERVAL_CHAR_LIMIT = 5;

function RecurringRuleSheetBody({ modal, onDismiss, onRuleChanged }: RecurringRuleSheetProps): ReactNode {
  const { space } = useFern();
  // Kotlin `remember(modal) { … }` defaults: now, multiple times, every 1 month.
  const [startDate, setStartDate] = useState<LocalDateTime>(() => modal?.initialStartDate ?? nowLocal());
  const [oneTime, setOneTime] = useState(modal?.initialOneTime ?? false);
  const [intervalN, setIntervalN] = useState(modal?.initialIntervalN ?? 1);
  const [intervalText, setIntervalText] = useState(String(modal?.initialIntervalN ?? 1));
  const [intervalType, setIntervalType] = useState<IntervalType>(modal?.initialIntervalType ?? IntervalType.MONTH);

  // Kotlin `validate(oneTime, intervalN, intervalType)`
  const valid = oneTime || intervalN > 0;

  // a picked day starts at noon; cancelling changes nothing (NOTE: Kotlin moved the time to noon on cancel too)
  const pickDate = async (): Promise<void> => {
    const date = await pickDay({ initial: startDate.toLocalDate() });
    if (date != null) setStartDate(date.atTime(12, 0));
  };

  return (
    <Sheet
      visible={modal != null}
      onDismiss={onDismiss}
      title={t('plan_for')}
      footer={
        <Button
          label={t('set')}
          disabled={!valid}
          fullWidth
          size="l"
          onPress={() => {
            onDismiss();
            onRuleChanged(startDate, oneTime, intervalN, intervalType);
          }}
        />
      }
    >
      <View>
        <Segmented
          options={[
            { value: 'one', label: t('one_time') },
            { value: 'many', label: t('multiple_times') },
          ]}
          value={oneTime ? 'one' : 'many'}
          onChange={(v) => setOneTime(v === 'one')}
        />

        <FormLabel>{t(oneTime ? 'planned_for' : 'starts_on')}</FormLabel>
        <DateRow date={startDate} onPick={() => void pickDate()} />

        {!oneTime && (
          <>
            <FormLabel>{t('repeats_every_text')}</FormLabel>
            <View style={{ gap: space.s }}>
              <TextField
                value={intervalText}
                onChangeText={(text) => {
                  const digits = text.replace(/[^0-9]/g, '').slice(0, INTERVAL_CHAR_LIMIT);
                  setIntervalText(digits);
                  setIntervalN(digits === '' ? 0 : parseInt(digits, 10));
                }}
                keyboardType="number-pad"
                placeholder="0"
                maxLength={INTERVAL_CHAR_LIMIT}
                error={intervalN > 0 ? null : 'Enter a number above 0'}
              />
              <Segmented
                options={INTERVALS.map((t) => ({ value: t, label: capitalizeLocal(intervalForDisplay(t, intervalN)) }))}
                value={intervalType}
                onChange={setIntervalType}
              />
            </View>
          </>
        )}
      </View>
    </Sheet>
  );
}

/** Kotlin `DateRow`: "Today" + weekday line, or "Monday, 12 Oct"; tapping opens the native date picker. */
function DateRow({ date, onPick }: { date: LocalDateTime; onPick: () => void }): ReactNode {
  const { colors, radius, space } = useFern();
  const day = date.toLocalDate();
  const close = closeDay(day);
  return (
    <Tappable
      onPress={onPick}
      scale={false}
      accessibilityLabel={close ?? formatDateNicely(day, 'EEEE, dd MMM')}
      style={{
        minHeight: 64,
        paddingLeft: space.l,
        paddingRight: space.s,
        borderRadius: radius.m,
        backgroundColor: colors.surfaceAlt,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
      }}
    >
      <View style={{ flex: 1, gap: space.xxs }}>
        <FText variant="h3">{close ?? formatDateNicely(day, 'EEEE, dd MMM')}</FText>
        {close != null && (
          <FText variant="caption" color="textMuted">
            {formatDateWeekDayLong(day)}
          </FText>
        )}
      </View>
      {/* the row is the button: a tile, not a button inside it (a Compose button inside a Tappable never gets its tap) */}
      <IconTile icon={Icons.Calendar} tone="primary" round />
    </Tappable>
  );
}

// ---------------------------------------------------------------- description

export function DescriptionSheet(props: {
  visible: boolean;
  onDismiss: () => void;
  description: string | null;
  onDescriptionChanged: (description: string | null) => void;
}): ReactNode {
  const session = useOpenSession(props.visible);
  return <DescriptionSheetBody key={session} {...props} />;
}

function DescriptionSheetBody({
  visible,
  onDismiss,
  description,
  onDescriptionChanged,
}: {
  visible: boolean;
  onDismiss: () => void;
  description: string | null;
  onDescriptionChanged: (description: string | null) => void;
}): ReactNode {
  const { colors } = useFern();
  const [text, setText] = useState(description ?? '');
  const hadDescription = isNotNullOrBlank(description);
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={t('description')}
      headerAction={
        hadDescription ? (
          <IconButton
            icon={Icons.Delete}
            label={t('delete')}
            color={colors.danger}
            onPress={() => {
              onDescriptionChanged(null);
              onDismiss();
            }}
          />
        ) : undefined
      }
      footer={
        <Button
          label={t('save')}
          fullWidth
          onPress={() => {
            onDescriptionChanged(text);
            onDismiss();
          }}
        />
      }
    >
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t('description_text_field_hint')}
        multiline
        autoFocus
        autoCapitalize="sentences"
      />
    </Sheet>
  );
}
