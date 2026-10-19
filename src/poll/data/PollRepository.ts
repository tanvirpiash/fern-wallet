import type * as Effect from 'effect/Effect';
import type * as Result from 'effect/Result';
import { binding, type Injectable } from '@ivy/di/Hilt';
import type { DeviceId } from '@ivy/domain/usecase/android/DeviceIdUseCase';
import { PollModule } from '@ivy/poll/impl/di/PollModule';
import type { PollId, PollOptionId } from './model/PollModel';

export interface PollRepository {
  hasVoted(poll: PollId): Effect.Effect<boolean>;
  setVoted(poll: PollId, voted: boolean): Effect.Effect<void>;
  vote(deviceId: DeviceId, poll: PollId, option: PollOptionId): Effect.Effect<Result.Result<void, string>>;
}

/** NOTE(port): injectable key; bound by `PollModule.bindPollRepository` (`@Binds`). */
export const PollRepository: Injectable<PollRepository> = binding<PollRepository>(
  'com.ivy.poll.data.PollRepository',
  () => PollModule.bindPollRepository,
);
