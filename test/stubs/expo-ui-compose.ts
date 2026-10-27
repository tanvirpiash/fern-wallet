/**
 * `@expo/ui/jetpack-compose` for unit tests (aliased in vitest.config.mts): the views the app uses, as host elements
 * (their props stay readable: `root.findByType('DatePickerDialog').props.onDateSelected(date)`).
 */
import { host } from './host';

export const Host = host('Host');
export const DatePickerDialog = host('DatePickerDialog');
export const TimePickerDialog = host('TimePickerDialog');
export const Switch = host('Switch');
export const LoadingIndicator = host('LoadingIndicator');
