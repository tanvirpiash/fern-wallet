/**
 * `android.content.Intent` subset. In this app the launch intent arrives as a deep link
 * (`fernwallet://add-transaction?add_transaction_type_extra=EXPENSE`) from launcher shortcuts, widgets and
 * notifications; its query parameters are exposed as string extras so code like
 * `intent.getStringExtra(EXTRA_ADD_TRANSACTION_TYPE)` ports unchanged.
 */
import * as Linking from 'expo-linking';

export class Intent {
  static readonly ACTION_VIEW = 'android.intent.action.VIEW';
  static readonly ACTION_MAIN = 'android.intent.action.MAIN';

  private readonly extras = new Map<string, string>();

  constructor(
    readonly action: string = Intent.ACTION_MAIN,
    readonly data: string | null = null,
  ) {
    if (data) {
      const parsed = Linking.parse(data);
      for (const [k, v] of Object.entries(parsed.queryParams ?? {})) {
        if (typeof v === 'string') this.extras.set(k, v);
        else if (Array.isArray(v) && typeof v[0] === 'string') this.extras.set(k, v[0]);
      }
    }
  }

  /** Builds the intent the app was launched/resumed with. */
  static fromUrl(url: string | null): Intent {
    return url ? new Intent(Intent.ACTION_VIEW, url) : new Intent();
  }

  getStringExtra(name: string): string | null {
    return this.extras.get(name) ?? null;
  }

  /** Kotlin `getSerializableExtra(name) as? T` — extras are strings here. */
  getSerializableExtra(name: string): string | null {
    return this.getStringExtra(name);
  }

  hasExtra(name: string): boolean {
    return this.extras.has(name);
  }

  putExtra(name: string, value: string | number | boolean): Intent {
    this.extras.set(name, String(value));
    return this;
  }

  getBooleanExtra(name: string, defaultValue: boolean): boolean {
    const v = this.extras.get(name);
    return v == null ? defaultValue : v === 'true';
  }

  /** Deep link for this intent (used to launch the app from widgets/notifications). */
  toUri(scheme = 'fernwallet', path = ''): string {
    const q = Array.from(this.extras, ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    return `${scheme}://${path}${q ? `?${q}` : ''}`;
  }
}
