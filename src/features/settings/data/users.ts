/**
 * The legacy `users` table (Kotlin `UserDao`): nothing reads or writes it any more except "delete all data", which
 * still clears it.
 */
import { execute } from '@fern/core/db/database';

export const USERS_TABLE = 'users';

export async function deleteAllUsers(): Promise<void> {
  await execute('DELETE FROM users');
}
