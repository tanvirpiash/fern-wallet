import { binds, hiltModule } from '@ivy/di/Hilt';
import { PollRepository } from '@ivy/poll/data/PollRepository';
import { PollRepositoryImpl } from '../data/PollRepositoryImpl';

/** @Module @InstallIn(SingletonComponent::class) abstract class PollModule */
export const PollModule = hiltModule({
  /** @Binds */
  bindPollRepository: () => binds(PollRepository, PollRepositoryImpl),
});
