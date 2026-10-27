/**
 * `@expo/ui/jetpack-compose` for unit tests (aliased in vitest.config.mts): the views the app uses, as host elements
 * (their props stay readable: `root.findByType('DatePickerDialog').props.onDateSelected(date)`).
 */
import { createElement, useImperativeHandle, useState, type ReactNode, type Ref } from 'react';
import { host } from './host';

export const Host = host('Host');
export const DatePickerDialog = host('DatePickerDialog');
export const TimePickerDialog = host('TimePickerDialog');
export const Switch = host('Switch');
export const Spacer = host('Spacer');
export const Box = host('Box');
function TextFieldView({
  ref,
  children,
  ...props
}: { ref?: Ref<unknown>; children?: ReactNode } & Record<string, unknown>): ReactNode {
  useImperativeHandle(ref, () => ({ focus: async () => {}, blur: async () => {} }));
  return createElement('TextField', props, children);
}
export const TextField = Object.assign(TextFieldView, {
  Label: host('TextField.Label'),
  Placeholder: host('TextField.Placeholder'),
  LeadingIcon: host('TextField.LeadingIcon'),
  TrailingIcon: host('TextField.TrailingIcon'),
  SupportingText: host('TextField.SupportingText'),
});
/** Native state: a plain box (writes are applied at once here). */
export function useNativeState<T>(initial: T): { get(): T; set(value: T): void } {
  const [state] = useState(() => {
    let current = initial;
    return {
      get: () => current,
      set: (value: T) => {
        current = value;
      },
    };
  });
  return state;
}
export const Checkbox = host('Checkbox');
export const RadioButton = host('RadioButton');
export const LinearProgressIndicator = host('LinearProgressIndicator');
export const SingleChoiceSegmentedButtonRow = host('SingleChoiceSegmentedButtonRow');
export const SegmentedButton = Object.assign(host('SegmentedButton'), { Label: host('SegmentedButton.Label') });
const chip = (name: string, ...slots: string[]) =>
  Object.assign(host(name), Object.fromEntries(slots.map((slot) => [slot, host(`${name}.${slot}`)])));
export const FilterChip = chip('FilterChip', 'Label', 'LeadingIcon', 'TrailingIcon');
export const AssistChip = chip('AssistChip', 'Label', 'LeadingIcon', 'TrailingIcon');
export const Button = host('Button');
export const FilledTonalButton = host('FilledTonalButton');
export const OutlinedButton = host('OutlinedButton');
export const IconButton = host('IconButton');
export const FilledIconButton = host('FilledIconButton');
export const FilledTonalIconButton = host('FilledTonalIconButton');
export const OutlinedIconButton = host('OutlinedIconButton');
export const FloatingActionButton = Object.assign(host('FloatingActionButton'), {
  Icon: host('FloatingActionButton.Icon'),
});
export const ExtendedFloatingActionButton = Object.assign(host('ExtendedFloatingActionButton'), {
  Icon: host('ExtendedFloatingActionButton.Icon'),
  Text: host('ExtendedFloatingActionButton.Text'),
});
export const RNHostView = host('RNHostView');
export const Text = host('Text.Compose');
export const TextButton = host('TextButton');
export const Card = host('Card');
export const OutlinedCard = host('OutlinedCard');
export const TopAppBar = Object.assign(host('TopAppBar'), {
  Title: host('TopAppBar.Title'),
  NavigationIcon: host('TopAppBar.NavigationIcon'),
  Actions: host('TopAppBar.Actions'),
});
export const NavigationBar = host('NavigationBar');
export const NavigationBarItem = Object.assign(host('NavigationBarItem'), {
  Icon: host('NavigationBarItem.Icon'),
  SelectedIcon: host('NavigationBarItem.SelectedIcon'),
  Label: host('NavigationBarItem.Label'),
});
export const HorizontalDivider = host('HorizontalDivider');
export const ListItem = Object.assign(host('ListItem'), {
  HeadlineContent: host('ListItem.HeadlineContent'),
  SupportingContent: host('ListItem.SupportingContent'),
  LeadingContent: host('ListItem.LeadingContent'),
  TrailingContent: host('ListItem.TrailingContent'),
  OverlineContent: host('ListItem.OverlineContent'),
});
export const Column = host('Column');
export const BasicAlertDialog = host('BasicAlertDialog');
export const AlertDialog = Object.assign(host('AlertDialog'), {
  Title: host('AlertDialog.Title'),
  Text: host('AlertDialog.Text'),
  ConfirmButton: host('AlertDialog.ConfirmButton'),
  DismissButton: host('AlertDialog.DismissButton'),
  Icon: host('AlertDialog.Icon'),
});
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

/**
 * Tests: the bottom sheets' `hide()` calls. A hide stays pending (the sheet animates out) until `finishHides()`.
 */
export const sheetStub = {
  hides: 0,
  pending: [] as (() => void)[],
  finishHides(): void {
    for (const resolve = sheetStub.pending.splice(0); resolve.length > 0;) resolve.shift()!();
  },
};
export function ModalBottomSheet({
  ref,
  children,
  ...props
}: { ref?: Ref<unknown>; children?: ReactNode } & Record<string, unknown>): ReactNode {
  useImperativeHandle(ref, () => ({
    hide: () => {
      sheetStub.hides++;
      return new Promise<void>((resolve) => sheetStub.pending.push(resolve));
    },
    expand: async () => {},
    partialExpand: async () => {},
  }));
  return createElement('ModalBottomSheet', props, children);
}
