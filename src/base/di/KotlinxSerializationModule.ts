import * as Context from 'effect/Context';
import * as Layer from 'effect/Layer';
import { hiltModule, provides } from '@ivy/di/Hilt';
import type { KSerializer } from '@ivy/kotlinx/serialization';

/**
 * NOTE(port): `kotlinx.serialization.json.Json` — the injectable `Json` instance. Kotlin calls the reified
 * `json.decodeFromString<T>(text)` / `json.encodeToString(value)`; TS has no reified generics, so pass the
 * `@Serializable` class's serializer: `json.decodeFromString(T, text)` / `json.encodeToString(T, value)`.
 * The serializers in `@ivy/kotlinx/serialization` always behave like `ignoreUnknownKeys = true, isLenient = true`.
 */
export class Json {
  static readonly Tag = Context.Service<Json>('kotlinx.serialization.json.Json');
  static readonly layer: Layer.Layer<Json> = Layer.suspend(() => KotlinxSerializationModule.provideJson);

  constructor(
    readonly ignoreUnknownKeys: boolean,
    readonly isLenient: boolean,
  ) {}

  decodeFromString<T>(deserializer: KSerializer<T>, string: string): T {
    return deserializer.decodeFromString(string);
  }

  encodeToString<T>(serializer: KSerializer<T>, value: T): string {
    return serializer.encodeToString(value);
  }
}

/** @Module @InstallIn(SingletonComponent::class) */
export const KotlinxSerializationModule = hiltModule({
  /** @Provides */
  provideJson: () =>
    provides(
      Json,
      () => [] as const,
      () => {
        return new Json(/* ignoreUnknownKeys = */ true, /* isLenient = */ true);
      },
    ),
});
