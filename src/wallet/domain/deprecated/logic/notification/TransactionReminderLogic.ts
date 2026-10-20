import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { scheduleTransactionReminders } from '@ivy/features/reminder/transactionReminder';

/**
 * Transitional adapter (iteration 9): the injected reminder logic the not-yet-migrated code calls, over the
 * Expo-native scheduled notifications (`src/features/reminder/transactionReminder.ts`).
 */
export class TransactionReminderLogic {
  static readonly Tag = Context.Service<TransactionReminderLogic>(
    'com.ivy.wallet.domain.deprecated.logic.notification.TransactionReminderLogic',
  );
  static readonly layer: Layer.Layer<TransactionReminderLogic> = injectable(
    TransactionReminderLogic.Tag,
    () => [] as const,
    () => new TransactionReminderLogic(),
  );

  scheduleReminder(): void {
    scheduleTransactionReminders().catch((e: unknown) => console.warn('[reminder] scheduling failed', e));
  }
}
