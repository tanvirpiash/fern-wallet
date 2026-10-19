/** `android.widget.Toast` */
import { ToastAndroid } from 'react-native';
import type { Context } from '@ivy/android/content/Context';

export class Toast {
  static readonly LENGTH_SHORT = ToastAndroid.SHORT;
  static readonly LENGTH_LONG = ToastAndroid.LONG;

  private constructor(
    private readonly text: string,
    private readonly duration: number,
  ) {}

  static makeText(_context: Context | null, text: string, duration: number): Toast {
    return new Toast(text, duration);
  }

  show(): void {
    ToastAndroid.show(this.text, this.duration);
  }
}
