// UI: Fresh UI (Fern). The Edit Planned sheets: payment type (Kotlin `ChangeTransactionTypeModal`, no transfer),
// recurring rule (Kotlin `RecurringRuleModal` + `IntervalPickerRow`) and description (Kotlin `DescriptionModal`).
// Same inputs/outputs as the Kotlin modals; new layout.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { stringResource } from '@ivy/compose/resources';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { timeServices, useOpenSession } from '@ivy/fern/components';
import {
  Button,
  Divider,
  FText,
  Icon,
  IconButton,
  Icons,
  Segmented,
  Sheet,
  Tappable,
  TextField,
  useFern,
} from '@ivy/fern/ui';
import type { LocalDateTime } from '@ivy/java/time';
import { forDisplay } from '@ivy/legacy/IntervalTypeExt';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { closeDay, formatDateWeekDayLong, formatNicely } from '@ivy/legacy/utils/DateExt';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import type { RecurringRuleModalData } from '@ivy/wallet/ui/theme/modal/RecurringRuleModal';
import { typeLabel } from './shared';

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
  const { colors, radius, space } = useFern();
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={stringResource(R.string.set_payment_type)}>
      <View style={{ gap: space.s }}>
        {TYPES.map((type) => {
          const income = type === TransactionType.INCOME;
          const active = type === selected;
          return (
            <Tappable
              key={type}
              onPress={() => onSelect(type)}
              accessibilityRole="radio"
              accessibilityLabel={typeLabel(type)}
              accessibilityState={{ selected: active }}
              style={{
                minHeight: 64,
                paddingHorizontal: space.l,
                borderRadius: radius.l,
                borderWidth: active ? 2 : 1,
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: colors.surface,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.m,
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radius.s,
                  backgroundColor: income ? colors.incomeSoft : colors.expenseSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon icon={income ? Icons.Income : Icons.Expense} size={20} color={income ? 'income' : 'expense'} />
              </View>
              <FText variant="bodyStrong" style={{ flex: 1 }}>
                {typeLabel(type)}
              </FText>
              {active && <Icon icon={Icons.Check} size={20} color="primary" />}
            </Tappable>
          );
        })}
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------- recurring rule

export interface RecurringRuleSheetProps {
  /** VM `recurringRuleModalData` (null = closed) */
  modal: RecurringRuleModalData | null;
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
  const ivyContext = ivyWalletCtx();
  // Kotlin `remember(modal) { … }` defaults: now, multiple times, every 1 month.
  const [startDate, setStartDate] = useState<LocalDateTime>(
    () => modal?.initialStartDate ?? timeServices().provider.localNow(),
  );
  const [oneTime, setOneTime] = useState(modal?.initialOneTime ?? false);
  const [intervalN, setIntervalN] = useState(modal?.initialIntervalN ?? 1);
  const [intervalText, setIntervalText] = useState(String(modal?.initialIntervalN ?? 1));
  const [intervalType, setIntervalType] = useState<IntervalType>(modal?.initialIntervalType ?? IntervalType.MONTH);

  // Kotlin `validate(oneTime, intervalN, intervalType)`
  const valid = oneTime || intervalN > 0;

  const pickDate = (): void => {
    ivyContext.datePicker(null, null, startDate.toLocalDate(), (date) => setStartDate(date.atTime(12, 0)));
  };

  return (
    <Sheet
      visible={modal != null}
      onDismiss={onDismiss}
      title={stringResource(R.string.plan_for)}
      footer={
        <Button
          label={stringResource(R.string.set)}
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
      <View style={{ gap: space.l }}>
        <Segmented
          options={[
            { value: 'one', label: stringResource(R.string.one_time) },
            { value: 'many', label: stringResource(R.string.multiple_times) },
          ]}
          value={oneTime ? 'one' : 'many'}
          onChange={(v) => setOneTime(v === 'one')}
        />

        <View style={{ gap: space.s }}>
          <FText variant="overline" color="textMuted">
            {stringResource(oneTime ? R.string.planned_for : R.string.starts_on)}
          </FText>
          <DateRow date={startDate} onPick={pickDate} />
        </View>

        {!oneTime && (
          <>
            <Divider />
            <View style={{ gap: space.s }}>
              <FText variant="overline" color="textMuted">
                {stringResource(R.string.repeats_every_text)}
              </FText>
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
                options={INTERVALS.map((t) => ({ value: t, label: capitalizeLocal(forDisplay(t, intervalN)) }))}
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
      accessibilityLabel={close ?? formatNicely(day, 'EEEE, dd MMM')}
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
      <View style={{ flex: 1, gap: 2 }}>
        <FText variant="h3">{close ?? formatNicely(day, 'EEEE, dd MMM')}</FText>
        {close != null && (
          <FText variant="caption" color="textMuted">
            {formatDateWeekDayLong(day)}
          </FText>
        )}
      </View>
      <IconButton icon={Icons.Calendar} label="Pick date" variant="tonal" onPress={onPick} />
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
  const { space } = useFern();
  const [text, setText] = useState(description ?? '');
  const hadDescription = isNotNullOrBlank(description);
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={stringResource(R.string.description)}
      footer={
        <View style={{ flexDirection: 'row', gap: space.s }}>
          {hadDescription && (
            <Button
              label={stringResource(R.string.delete)}
              variant="ghost"
              icon={Icons.Delete}
              onPress={() => {
                onDescriptionChanged(null);
                onDismiss();
              }}
            />
          )}
          <Button
            label={stringResource(R.string.save)}
            fullWidth
            style={{ flex: 1 }}
            onPress={() => {
              onDescriptionChanged(text);
              onDismiss();
            }}
          />
        </View>
      }
    >
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={stringResource(R.string.description_text_field_hint)}
        multiline
        autoFocus
        autoCapitalize="sentences"
      />
    </Sheet>
  );
}
