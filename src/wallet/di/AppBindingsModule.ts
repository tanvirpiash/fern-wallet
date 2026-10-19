import { binds, hiltModule } from '@ivy/di/Hilt';
import { AppStarter } from '@ivy/domain/AppStarter';
import { IvyAppStarter } from '@ivy/wallet/IvyAppStarter';

/** @Module @InstallIn(SingletonComponent::class) */
export const AppBindingsModule = hiltModule({
  /** @Binds */
  appStarter: () => binds(AppStarter, IvyAppStarter),
});
