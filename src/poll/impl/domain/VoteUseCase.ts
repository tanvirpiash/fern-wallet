import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { injectable } from '@ivy/di/Hilt';
import { DeviceIdUseCase } from '@ivy/domain/usecase/android/DeviceIdUseCase';
import { PollRepository } from '@ivy/poll/data/PollRepository';
import type { PollId, PollOptionId } from '@ivy/poll/data/model/PollModel';

export class VoteUseCase {
  static readonly Tag = Context.Service<VoteUseCase>('com.ivy.poll.impl.domain.VoteUseCase');
  static readonly layer: Layer.Layer<VoteUseCase> = injectable(
    VoteUseCase.Tag,
    () => [PollRepository, DeviceIdUseCase] as const,
    (pollRepository, deviceIdUseCase) => new VoteUseCase(pollRepository, deviceIdUseCase),
  );

  constructor(
    private readonly pollRepository: PollRepository,
    private readonly deviceIdUseCase: DeviceIdUseCase,
  ) {}

  vote(poll: PollId, option: PollOptionId): Effect.Effect<Result.Result<void, string>> {
    return Effect.gen({ self: this }, function* () {
      const result = yield* this.pollRepository.vote(yield* this.deviceIdUseCase.getDeviceId(), poll, option);
      // .onRight { pollRepository.setVoted(poll, voted = true) }
      if (Result.isSuccess(result)) {
        yield* this.pollRepository.setVoted(poll, true);
      }
      return result;
    });
  }
}
