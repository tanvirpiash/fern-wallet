import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { booleanPreferencesKey, type PreferencesKey } from '@ivy/androidx/datastore/preferences';
import { IvyDataStore } from '@ivy/data/datastore/Datastore';
import { injectable } from '@ivy/di/Hilt';
import type { DeviceId } from '@ivy/domain/usecase/android/DeviceIdUseCase';
import type { PollRepository } from '@ivy/poll/data/PollRepository';
import type { PollId, PollOptionId } from '@ivy/poll/data/model/PollModel';

export class PollRepositoryImpl implements PollRepository {
  static readonly Tag = Context.Service<PollRepositoryImpl>('com.ivy.poll.impl.data.PollRepositoryImpl');
  static readonly layer: Layer.Layer<PollRepositoryImpl> = injectable(
    PollRepositoryImpl.Tag,
    () => [IvyDataStore] as const,
    (dataStore) => new PollRepositoryImpl(dataStore),
  );

  constructor(private readonly dataStore: IvyDataStore) {}

  hasVoted(poll: PollId): Effect.Effect<boolean> {
    return Effect.gen({ self: this }, function* () {
      // dataStore.data.map { it[votedKey(poll)] ?: false }.first()
      return (yield* this.dataStore.first()).get(this.votedKey(poll)) ?? false;
    });
  }

  setVoted(poll: PollId, voted: boolean): Effect.Effect<void> {
    return Effect.asVoid(
      this.dataStore.edit((it) => {
        it.set(this.votedKey(poll), voted);
      }),
    );
  }

  vote(deviceId: DeviceId, poll: PollId, option: PollOptionId): Effect.Effect<Result.Result<void, string>> {
    return Effect.sync(() => {
      // Define a reference to the document using the deviceId as its ID
      // Firebase.firestore.collection("polls").document(poll.id).collection("votes").document(deviceId.value)
      // Prepare the data for the vote: mapOf("option" to option.value, "timestamp" to FieldValue.serverTimestamp())
      // Use .set() to create or overwrite the document with the specific ID
      // NOTE(port): there's no Firebase/Firestore in the Expo app (and the Kotlin `google-services.json` belongs to
      // the upstream Ivy Firebase project, not this fork), so the vote can't be written. It resolves like the
      // `addOnFailureListener` branch: Either.Left("FireStore - $message").
      void deviceId;
      void poll;
      void option;
      const message = 'Firestore is not available in this build';
      return Result.fail(`FireStore - ${message}`);
    });
  }

  private votedKey(poll: PollId): PreferencesKey<boolean> {
    return booleanPreferencesKey(`poll.${poll.id}_voted`);
  }
}
