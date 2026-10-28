/**
 * Shows the date / time dialog `pickDate` / `pickTime` asked for (`@fern/core/time/pickers`): Expo UI's Material 3
 * Compose `DatePickerDialog` / `TimePickerDialog`, tinted with the app theme (it may differ from the system's). Mount
 * it once, inside the theme and the app lock gate (the root layout). Each dialog is its own window, above sheets and
 * dialogs — and above the lock screen: like them it is hidden while an `OverlayGate` hides overlays (the app is
 * locked), and the open dialog comes back after unlocking.
 */
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import {
  decodeDay,
  decodeTime,
  encodeDay,
  encodeTime,
  useDateTimeRequest,
  type DateTimeRequest,
} from '@fern/core/time/pickers';
import { composeViews } from './compose';
import { MaterialHost } from './materialHost';
import { useOverlaysHidden } from './overlays';
import { useFern } from './theme/FernTheme';

/** A new dialog per request (the Compose dialogs take their initial value once). */
const requestKeys = new WeakMap<DateTimeRequest, number>();
let nextKey = 0;
function keyOf(request: DateTimeRequest): number {
  let key = requestKeys.get(request);
  if (key == null) {
    key = nextKey++;
    requestKeys.set(request, key);
  }
  return key;
}

export function DateTimeDialogs(): ReactNode {
  const request = useDateTimeRequest((s) => s.request);
  const { colors } = useFern();
  const hidden = useOverlaysHidden();
  if (request == null || hidden) return null;
  const { DatePickerDialog, TimePickerDialog } = composeViews();
  const cancel = (): void => request.answer(null);
  return (
    <MaterialHost key={keyOf(request)} style={styles.host}>
      {request.kind === 'date' ? (
        <DatePickerDialog
          initialDate={encodeDay(request.initial).toISOString()}
          onDateSelected={(date) => request.answer(decodeDay(date))}
          onDismissRequest={cancel}
          color={colors.primary}
          elementColors={{
            containerColor: colors.surfaceRaised,
            titleContentColor: colors.textMuted,
            headlineContentColor: colors.text,
            weekdayContentColor: colors.textMuted,
            subheadContentColor: colors.textMuted,
            navigationContentColor: colors.text,
            yearContentColor: colors.text,
            currentYearContentColor: colors.primary,
            selectedYearContentColor: colors.onPrimary,
            selectedYearContainerColor: colors.primary,
            dayContentColor: colors.text,
            disabledDayContentColor: colors.textSubtle,
            selectedDayContentColor: colors.onPrimary,
            selectedDayContainerColor: colors.primary,
            todayContentColor: colors.primary,
            todayDateBorderColor: colors.primary,
            dividerColor: colors.border,
          }}
        />
      ) : (
        <TimePickerDialog
          initialDate={encodeTime(request.initial).toISOString()}
          is24Hour={request.is24Hour}
          onDateSelected={(date) => request.answer(decodeTime(date))}
          onDismissRequest={cancel}
          color={colors.primary}
          elementColors={{
            containerColor: colors.surfaceRaised,
            clockDialColor: colors.surfaceAlt,
            clockDialContentColor: colors.text,
            clockDialSelectedContentColor: colors.onPrimary,
            selectorColor: colors.primary,
            periodSelectorBorderColor: colors.border,
            periodSelectorContainerColor: colors.surfaceRaised,
            periodSelectorContentColor: colors.textMuted,
            periodSelectorSelectedContainerColor: colors.primarySoft,
            periodSelectorSelectedContentColor: colors.onPrimarySoft,
            timeSelectorContainerColor: colors.surfaceAlt,
            timeSelectorContentColor: colors.text,
            timeSelectorSelectedContainerColor: colors.primarySoft,
            timeSelectorSelectedContentColor: colors.onPrimarySoft,
          }}
        />
      )}
    </MaterialHost>
  );
}

const styles = StyleSheet.create({
  // the dialogs are windows of their own; the host only attaches them
  host: { position: 'absolute', width: 0, height: 0 },
});
