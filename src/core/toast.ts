/**
 * Short messages. The app shows them as Material 3 snackbars (`Snackbars` in the root layout registers itself with
 * `setToastHandler`); until it is mounted (a failed start, tests) they are Android toasts.
 */
import { ToastAndroid } from 'react-native';

let handler: ((message: string) => void) | null = null;

export function showToast(message: string): void {
  if (handler != null) handler(message);
  else ToastAndroid.show(message, ToastAndroid.LONG);
}

/** Where messages go (null: back to Android toasts). */
export function setToastHandler(show: ((message: string) => void) | null): void {
  handler = show;
}
