/**
 * One-time move of the database file from the name the app used up to v1.4.1 (`OLD_DB_NAME`) to `DB_NAME`.
 *
 * expo-file-system can't rename inside `databases/` (outside `files/` / `cache/` it only writes to files that already
 * exist), so SQLite copies it: `VACUUM INTO` the new name (a consistent snapshot, WAL contents included), flushed to
 * disk and checked, and only then is the old file deleted. Until that delete the old file is the data: a start that
 * still finds it (an earlier move was interrupted) throws away whatever copy exists and moves again. A move that fails
 * (e.g. the disk is full) changes nothing; the app opens the old file this time and tries again on the next start.
 */
import { File } from 'expo-file-system';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';

export const OLD_DB_NAME = 'ivywallet.db';

const exists = (directory: string, name: string): boolean => new File(`file://${directory}`, name).exists;

const sqlString = (value: string): string => `'${value.replaceAll("'", "''")}'`;

/** Moves `OLD_DB_NAME` to `name` when it is still there. Returns the name to open: `name`, or the old one on failure. */
export async function moveOldDatabaseFile(directory: string, name: string): Promise<string> {
  if (!exists(directory, OLD_DB_NAME)) return name;
  try {
    if (exists(directory, name)) await deleteDatabaseAsync(name, directory);
    const old = await openDatabaseAsync(OLD_DB_NAME, { useNewConnection: true }, directory);
    let version: number;
    try {
      version = (await old.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
      await old.execAsync(`VACUUM INTO ${sqlString(`${directory}/${name}`)}`);
    } finally {
      await old.closeAsync();
    }
    const copy = await openDatabaseAsync(name, { useNewConnection: true }, directory);
    try {
      // VACUUM INTO doesn't fsync its output. A commit with synchronous = FULL fsyncs the file (rollback journal), or
      // the WAL, which the checkpoint then writes back and fsyncs: the copy is on disk before the original goes.
      await copy.execAsync(
        `PRAGMA synchronous = FULL; PRAGMA user_version = ${version}; PRAGMA wal_checkpoint(TRUNCATE);`,
      );
      const check = await copy.getFirstAsync<{ quick_check: string }>('PRAGMA quick_check');
      const copied = await copy.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
      if (check?.quick_check !== 'ok' || copied?.user_version !== version) {
        throw new Error(`the copy is damaged (${check?.quick_check}, version ${copied?.user_version})`);
      }
    } finally {
      await copy.closeAsync();
    }
    await deleteDatabaseAsync(OLD_DB_NAME, directory);
    return name;
  } catch (e) {
    console.warn(`Couldn't move ${OLD_DB_NAME} to ${name}; using ${OLD_DB_NAME} for now:`, e);
    return exists(directory, OLD_DB_NAME) ? OLD_DB_NAME : name;
  }
}
