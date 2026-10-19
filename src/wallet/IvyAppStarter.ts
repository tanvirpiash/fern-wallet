import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import * as Linking from 'expo-linking';
import { Context } from '@ivy/android/content/Context';
import { Intent } from '@ivy/android/content/Intent';
import type { TransactionType } from '@ivy/base/model/TransactionType';
import { injectable } from '@ivy/di/Hilt';
import type { AppStarter } from '@ivy/domain/AppStarter';

/**
 * NOTE(port): `Intent(context, RootActivity::class.java)` -> the deep link that opens the root screen
 * (`app.json` `scheme`). `RootActivity` turns it back into an `Intent` (`Intent.fromUrl`), so extras travel as
 * query parameters (`?add_transaction_type_extra=EXPENSE`, read by `RootViewModel.handleSpecialStart`).
 */
const ROOT_SCHEME = 'fernwallet';
const ROOT_PATH = 'root';
const ADD_TRANSACTION_PATH = 'add-transaction';

/** `RootViewModel.EXTRA_ADD_TRANSACTION_TYPE` (duplicated to keep this module free of the RootViewModel import graph) */
const EXTRA_ADD_TRANSACTION_TYPE = 'add_transaction_type_extra';

/** NOTE(port): the root intent as a deep link. Also used by widget `OPEN_URI` click actions (see WidgetBase). */
export function rootIntentUri(): string {
  return `${ROOT_SCHEME}://${ROOT_PATH}`;
}

/** NOTE(port): `getRootIntent().apply { putExtra(EXTRA_ADD_TRANSACTION_TYPE, type) }` as a deep link. */
export function addTransactionIntentUri(type: TransactionType): string {
  return new Intent(Intent.ACTION_VIEW, rootIntentUri())
    .putExtra(EXTRA_ADD_TRANSACTION_TYPE, type)
    .toUri(ROOT_SCHEME, ADD_TRANSACTION_PATH);
}

export class IvyAppStarter implements AppStarter {
  static readonly Tag = EffectContext.Service<IvyAppStarter>('com.ivy.wallet.IvyAppStarter');
  static readonly layer: Layer.Layer<IvyAppStarter> = injectable(
    IvyAppStarter.Tag,
    () => [Context] as const,
    (context) => new IvyAppStarter(context),
  );

  constructor(
    /** @ApplicationContext */
    private readonly context: Context,
  ) {}

  getRootIntent(): string {
    return rootIntentUri();
  }

  /**
   * NOTE(port): `context.startActivity(intent)` -> `Linking.openURL(deepLink)`. `FLAG_ACTIVITY_NEW_TASK |
   * FLAG_ACTIVITY_CLEAR_TASK` (applyWidgetStartFlags) can't be expressed; a running app receives the link as a
   * `Linking` 'url' event, which RootActivity handles like a relaunch.
   */
  defaultStart(): void {
    this.startActivity(this.applyWidgetStartFlags(this.getRootIntent()));
  }

  addTransactionStart(type: TransactionType): void {
    this.startActivity(this.applyWidgetStartFlags(addTransactionIntentUri(type)));
  }

  /** NOTE(port): no-op, see `defaultStart`. */
  private applyWidgetStartFlags(intent: string): string {
    return intent;
  }

  private startActivity(intent: string): void {
    Linking.openURL(intent).catch((e: unknown) => console.error('[IvyAppStarter] startActivity failed', e));
  }
}
