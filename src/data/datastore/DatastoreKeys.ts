import {
  booleanPreferencesKey,
  longPreferencesKey,
  stringPreferencesKey,
  type PreferencesKey,
} from '@ivy/androidx/datastore/preferences';

export const DatastoreKeys = {
  /** @deprecated will be removed */
  GITHUB_OWNER: stringPreferencesKey('github_backup_owner'),

  /** @deprecated will be removed */
  GITHUB_REPO: stringPreferencesKey('github_backup_repo'),

  /** @deprecated will be removed */
  GITHUB_PAT: stringPreferencesKey('github_backup_pat'),

  /** @deprecated will be removed */
  GITHUB_LAST_BACKUP_EPOCH_SEC: longPreferencesKey('github_backup_last_backup_time_epoch_sec'),

  ivyFeature(key: string): PreferencesKey<boolean> {
    return booleanPreferencesKey(`feature_${key}`);
  },
};
