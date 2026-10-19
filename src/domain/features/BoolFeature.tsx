import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as Stream from 'effect/Stream';
import type { Context } from '@ivy/android/content/Context';
import type { PreferencesKey } from '@ivy/androidx/datastore/preferences';
import { collectAsState, remember } from '@ivy/compose/runtime';
import { LocalContext } from '@ivy/compose/platform';
import { DatastoreKeys } from '@ivy/data/datastore/DatastoreKeys';
import { dataStore } from '@ivy/data/datastore/Datastore';
import type { FeatureGroup } from './FeatureGroup';

/**
 * @Immutable
 *
 * NOTE(port): regular class with named constructor params, called as `new BoolFeature({ key, …, defaultValue })`.
 */
export class BoolFeature {
  readonly key: string;
  readonly group: FeatureGroup | null;
  readonly name: string | null;
  readonly description: string | null;
  private readonly defaultValue: boolean;

  constructor(p: {
    key: string;
    group?: FeatureGroup | null;
    name?: string | null;
    description?: string | null;
    defaultValue: boolean;
  }) {
    this.key = p.key;
    this.group = p.group ?? null;
    this.name = p.name ?? null;
    this.description = p.description ?? null;
    this.defaultValue = p.defaultValue;
  }

  /** @Composable — a hook: call it during render. */
  asEnabledState(): boolean {
    const context = LocalContext.current;
    const featureFlag = collectAsState<boolean | null>(
      remember(() => this.enabledFlow(context)),
      this.defaultValue,
    );
    return featureFlag ?? this.defaultValue;
  }

  isEnabled(appContext: Context): Effect.Effect<boolean> {
    return Effect.gen({ self: this }, function* () {
      return Option.getOrThrow(yield* Stream.runHead(this.enabledFlow(appContext))) ?? this.defaultValue;
    });
  }

  enabledFlow(appContext: Context): Stream.Stream<boolean | null> {
    return dataStore(appContext).data.pipe(Stream.map((it) => it.get(this.featureKey) ?? this.defaultValue));
  }

  set(appContext: Context, enabled: boolean): Effect.Effect<void> {
    return Effect.asVoid(
      dataStore(appContext).edit((it) => {
        it.set(this.featureKey, enabled);
      }),
    );
  }

  private get featureKey(): PreferencesKey<boolean> {
    return DatastoreKeys.ivyFeature(this.key);
  }
}
