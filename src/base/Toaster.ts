import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { Context, type StringResId } from '@ivy/android/content/Context';
import { Toast } from '@ivy/android/widget/Toast';
import { injectable } from '@ivy/di/Hilt';
import { R } from '@ivy/R';
import { ResourceProvider } from './resource/ResourceProvider';
import { DispatchersProvider } from './threading/DispatchersProvider';

export class Toaster {
  static readonly Tag = EffectContext.Service<Toaster>('com.ivy.base.Toaster');
  static readonly layer: Layer.Layer<Toaster> = injectable(
    Toaster.Tag,
    () => [Context, ResourceProvider, DispatchersProvider] as const,
    (context, resourceProvider, dispatchers) => new Toaster(context, resourceProvider, dispatchers),
  );

  constructor(
    private readonly context: Context,
    private readonly resourceProvider: ResourceProvider,
    private readonly dispatchers: DispatchersProvider,
  ) {}

  /**
   * `suspend fun show(@StringRes messageId: Int, duration: Int = Toast.LENGTH_LONG)` and
   * `suspend fun show(message: String, duration: Int = Toast.LENGTH_LONG)`.
   *
   * NOTE(port): string resource ids are strings too, so the overload is chosen by checking whether the argument
   * is a key of `R.string`.
   */
  show(messageIdOrMessage: StringResId | string, duration: number = Toast.LENGTH_LONG): Effect.Effect<void> {
    if (Object.prototype.hasOwnProperty.call(R.string, messageIdOrMessage)) {
      const messageId: StringResId = messageIdOrMessage;
      return Effect.suspend(() => this.showMessage(this.resourceProvider.getString(messageId), duration));
    }
    return this.showMessage(messageIdOrMessage, duration);
  }

  /** NOTE(port): the `show(message: String, duration)` overload */
  private showMessage(message: string, duration: number): Effect.Effect<void> {
    return Effect.sync(() => {
      // withContext(dispatchers.main)
      void this.dispatchers;
      Toast.makeText(this.context, message, duration).show();
    });
  }
}
