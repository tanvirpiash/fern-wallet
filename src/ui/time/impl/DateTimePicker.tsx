import type { ReactNode } from 'react';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { Instant, LocalDate, LocalTime } from '@ivy/java/time';
import { IvyUiBindings } from '@ivy/ui/di/IvyUiBindings';

// @Stable
export interface DateTimePicker {
  /**
   * NOTE(port): `@Composable fun Content()` -> a render method returning UI; call it during render as
   * `{dateTimePicker.Content()}` (it has no hooks of its own, so it's safe to call from any composable).
   */
  Content(): ReactNode;

  pickDate(initialDate: Instant | null, onDatePick: (date: LocalDate) => void): void;

  pickTime(initialTime: LocalTime | null, onTimePick: (time: LocalTime) => void): void;
}

export const DateTimePicker: Injectable<DateTimePicker> = binding<DateTimePicker>(
  'com.ivy.ui.time.impl.DateTimePicker',
  () => IvyUiBindings.dateTimePicker,
);
