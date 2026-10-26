/**
 * "Delete all data" (Kotlin `LogoutLogic.logout()`): every table's rows (one database transaction, Kotlin's order),
 * then the DataStore settings (feature flags, legal acceptance, Drive backup state) and the SharedPreferences
 * (onboarding flag, app settings). Clearing the onboarding flag sends the root layout's guards back to the start.
 * The in-memory session (selected period, start day, backup flag) starts over too. Google Drive is disconnected
 * (departing from Kotlin, which kept the account signed in and the daily auto-backup running, so the next wallet was
 * backed up into the old account): the auto-backup task is unregistered, the account signed out, its access revoked
 * in the background.
 */
import { resetSession } from '@fern/core/appContext';
import { clearTables } from '@fern/core/db/database';
import { prefs } from '@fern/core/storage/prefs';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { ACCOUNTS_TABLE } from '@fern/features/accounts/data/accounts';
import { BUDGETS_TABLE } from '@fern/features/budgets/data/budgets';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { disconnect as disconnectDrive } from '@fern/features/drive-backup/logic/driveBackup';
import { EXCHANGE_RATES_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { LOAN_RECORDS_TABLE } from '@fern/features/loans/data/loanRecords';
import { LOANS_TABLE } from '@fern/features/loans/data/loans';
import { PLANNED_PAYMENT_RULES_TABLE } from '@fern/features/planned/data/plannedPaymentRules';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@fern/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { SETTINGS_TABLE } from '../data/settings';
import { USERS_TABLE } from '../data/users';

/** The tables "delete all data" empties, in Kotlin's order (`TagRepository.deleteAll`: associations, then tags). */
export const USER_DATA_TABLES = [
  ACCOUNTS_TABLE,
  TRANSACTIONS_TABLE,
  CATEGORIES_TABLE,
  TAGS_ASSOCIATION_TABLE,
  TAGS_TABLE,
  SETTINGS_TABLE,
  PLANNED_PAYMENT_RULES_TABLE,
  USERS_TABLE,
  BUDGETS_TABLE,
  LOANS_TABLE,
  LOAN_RECORDS_TABLE,
  EXCHANGE_RATES_TABLE,
] as const;

export async function logout(): Promise<void> {
  await clearTables(USER_DATA_TABLES);
  await disconnectDrive({ waitForRevoke: false });
  appDataStore.replace({});
  prefs.clear();
  resetSession();
}
