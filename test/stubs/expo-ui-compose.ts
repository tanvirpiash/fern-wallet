/**
 * `@expo/ui/jetpack-compose` for unit tests (aliased in vitest.config.mts): the views the app uses, as host elements
 * (their props stay readable: `root.findByType('DatePickerDialog').props.onDateSelected(date)`).
 */
import { createElement, useImperativeHandle, type ReactNode, type Ref } from 'react';
import { host } from './host';

export const Host = host('Host');
export const DatePickerDialog = host('DatePickerDialog');
export const TimePickerDialog = host('TimePickerDialog');
export const Switch = host('Switch');
export const LoadingIndicator = host('LoadingIndicator');
export const Snackbar = host('Snackbar');

/** Tests: the messages the snackbar host was asked to show. */
export const snackbarStub = { shown: [] as string[] };
export function SnackbarHost({
  ref,
  children,
  ...props
}: { ref?: Ref<unknown>; children?: ReactNode } & Record<string, unknown>): ReactNode {
  useImperativeHandle(ref, () => ({
    showSnackbar: async (options: { message: string }) => {
      snackbarStub.shown.push(options.message);
      return 'dismissed' as const;
    },
  }));
  return createElement('SnackbarHost', props, children);
}
