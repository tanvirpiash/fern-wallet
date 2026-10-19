import * as EffectContext from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { Context, type StringResId } from '@ivy/android/content/Context';
import { injectable } from '@ivy/di/Hilt';
import type { ResourceProvider } from './ResourceProvider';

// @Suppress("UnnecessaryPassThroughClass")
export class AndroidResourceProvider implements ResourceProvider {
  static readonly Tag = EffectContext.Service<AndroidResourceProvider>('com.ivy.base.resource.AndroidResourceProvider');
  static readonly layer: Layer.Layer<AndroidResourceProvider> = injectable(
    AndroidResourceProvider.Tag,
    () => [Context] as const,
    (context) => new AndroidResourceProvider(context),
  );

  constructor(private readonly context: Context) {}

  getString(resId: StringResId, ...args: unknown[]): string {
    if (args.length === 0) return this.context.getString(resId);
    // NOTE(port): Kotlin calls `context.getString(resId, args)` without the spread operator, so the whole vararg
    // array is passed as a single format argument. Ported as is.
    return this.context.getString(resId, args);
  }
}
