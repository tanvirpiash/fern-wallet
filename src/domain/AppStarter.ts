import { binding, type Injectable } from '@ivy/di/Hilt';
import type { TransactionType } from '@ivy/base/model/TransactionType';
import { AppBindingsModule } from '@ivy/wallet/di/AppBindingsModule';

/**
 * A component used to start the **RootActivity** without knowing about it.
 */
export interface AppStarter {
  /** NOTE(port): `android.content.Intent` → the deep-link URL that opens the root screen. */
  getRootIntent(): string;
  defaultStart(): void;
  addTransactionStart(type: TransactionType): void;
}

export const AppStarter: Injectable<AppStarter> = binding<AppStarter>(
  'com.ivy.domain.AppStarter',
  () => AppBindingsModule.appStarter,
);
