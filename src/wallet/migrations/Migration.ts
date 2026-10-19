import type * as Effect from 'effect/Effect';

export interface Migration {
  readonly key: string;

  /** `suspend fun migrate()` */
  migrate(): Effect.Effect<void>;
}
