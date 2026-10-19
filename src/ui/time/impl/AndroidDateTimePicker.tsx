import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { getCalendars } from 'expo-localization';
import type { ReactNode } from 'react';
import { Button, Text, rememberDatePickerState, rememberTimePickerState } from '@ivy/compose/material3';
import { composable, DisposableEffect, mutableStateOf } from '@ivy/compose/runtime';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { injectable } from '@ivy/di/Hilt';
import { Instant, type LocalDate, LocalTime } from '@ivy/java/time';
import type { DateTimePicker } from './DateTimePicker';

/**
 * NOTE(port): Material3's `DatePickerDialog`/`TimePicker` composables are replaced by the native Android
 * dialogs of `@react-native-community/datetimepicker` (`DateTimePickerAndroid.open`), opened when the
 * `DatePicker`/`TimePicker` composable enters the composition. Picking a value runs the Kotlin
 * `ConfirmButton` logic; dismissing runs `onDismissRequest`. State handling is identical to Kotlin.
 */
// @Stable
// @Singleton
export class AndroidDateTimePicker implements DateTimePicker {
  static readonly Tag = EffectContext.Service<AndroidDateTimePicker>('com.ivy.ui.time.impl.AndroidDateTimePicker');
  static readonly layer: Layer.Layer<AndroidDateTimePicker> = injectable(
    AndroidDateTimePicker.Tag,
    () => [TimeProvider, TimeConverter] as const,
    (timeProvider, timeConverter) => new AndroidDateTimePicker(timeProvider, timeConverter),
  );

  private readonly datePickerViewState = mutableStateOf<AndroidDateTimePicker.DatePickerViewState | null>(null);
  private readonly timePickerViewState = mutableStateOf<AndroidDateTimePicker.TimePickerViewState | null>(null);

  constructor(
    private readonly timeProvider: TimeProvider,
    private readonly timeConverter: TimeConverter,
  ) {}

  Content(): ReactNode {
    const datePickerViewState = this.datePickerViewState.value;
    const timePickerViewState = this.timePickerViewState.value;
    return (
      <>
        {datePickerViewState != null ? <this.DatePicker viewState={datePickerViewState} /> : null}
        {timePickerViewState != null ? <this.TimePicker viewState={timePickerViewState} /> : null}
      </>
    );
  }

  // @OptIn(ExperimentalMaterial3Api::class)
  readonly DatePicker = composable(
    ({ viewState }: { viewState: AndroidDateTimePicker.DatePickerViewState; modifier?: ModifierImpl }) => {
      const pickerState = rememberDatePickerState({
        initialSelectedDateMillis: viewState.initialDate?.toEpochMilli() ?? null,
      });
      const onDismissRequest = () => {
        this.datePickerViewState.value = null;
      };
      // ConfirmButton(onClick = { … })
      const onConfirm = () => {
        this.datePickerViewState.value = null;
        const millis = pickerState.selectedDateMillis;
        if (millis != null) {
          const instant = Instant.ofEpochMilli(millis);
          viewState.onDatePicked(this.timeConverter.toLocalDate(instant));
        }
      };
      DisposableEffect([viewState], () => {
        DateTimePickerAndroid.open({
          mode: 'date',
          // Material3's DatePicker works with UTC-midnight millis
          timeZoneName: 'UTC',
          value: new Date(pickerState.selectedDateMillis ?? Date.now()),
          onValueChange: (_event, date) => {
            pickerState.selectedDateMillis = date.getTime();
            onConfirm();
          },
          onDismiss: onDismissRequest,
        });
        return () => {};
      });
      return null;
    },
  );

  // @OptIn(ExperimentalMaterial3Api::class)
  readonly TimePicker = composable(
    ({ viewState }: { viewState: AndroidDateTimePicker.TimePickerViewState; modifier?: ModifierImpl }) => {
      const time = viewState.initialTime ?? this.timeProvider.localNow().toLocalTime();
      const pickerState = rememberTimePickerState({
        initialHour: time.hour(),
        initialMinute: time.minute(),
        // NOTE(port): Compose's default `is24Hour = is24HourFormat()` (system setting)
        is24Hour: getCalendars()[0]?.uses24hourClock ?? false,
      });
      const onDismissRequest = () => {
        this.timePickerViewState.value = null;
      };
      // ConfirmButton(onClick = { … })
      const onConfirm = () => {
        this.timePickerViewState.value = null;
        viewState.onTimePicked(LocalTime.of(pickerState.hour, pickerState.minute));
      };
      DisposableEffect([viewState], () => {
        const value = new Date();
        value.setHours(pickerState.hour, pickerState.minute, 0, 0);
        DateTimePickerAndroid.open({
          mode: 'time',
          value,
          is24Hour: pickerState.is24hour,
          onValueChange: (_event, date) => {
            pickerState.hour = date.getHours();
            pickerState.minute = date.getMinutes();
            onConfirm();
          },
          onDismiss: onDismissRequest,
        });
        return () => {};
      });
      return null;
    },
  );

  /** NOTE(port): unused — the native dialogs render their own confirm button. Kept for 1:1 structure. */
  readonly ConfirmButton = composable(
    ({ modifier = Modifier, onClick }: { modifier?: ModifierImpl; onClick: () => void }) => {
      return (
        <Button modifier={modifier} onClick={onClick}>
          <Text text="Select" />
        </Button>
      );
    },
  );

  pickDate(initialDate: Instant | null, onDatePick: (date: LocalDate) => void): void {
    this.datePickerViewState.value = AndroidDateTimePicker.DatePickerViewState({
      initialDate: initialDate,
      onDatePicked: onDatePick,
    });
  }

  pickTime(initialTime: LocalTime | null, onTimePick: (time: LocalTime) => void): void {
    this.timePickerViewState.value = AndroidDateTimePicker.TimePickerViewState({
      initialTime: initialTime,
      onTimePicked: onTimePick,
    });
  }
}

export namespace AndroidDateTimePicker {
  // @Immutable
  export interface DatePickerViewState {
    readonly initialDate: Instant | null;
    readonly onDatePicked: (date: LocalDate) => void;
  }

  export function DatePickerViewState(p: DatePickerViewState): DatePickerViewState {
    return p;
  }

  // @Immutable
  export interface TimePickerViewState {
    readonly initialTime: LocalTime | null;
    readonly onTimePicked: (time: LocalTime) => void;
  }

  export function TimePickerViewState(p: TimePickerViewState): TimePickerViewState {
    return p;
  }
}
