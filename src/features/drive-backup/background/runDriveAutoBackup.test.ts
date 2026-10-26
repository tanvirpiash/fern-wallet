import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { setAutoBackupEnabledPref, setConnected } from '../data/driveBackupPrefs';

const mocks = vi.hoisted(() => ({
  openAppDatabase: vi.fn(async () => undefined),
  backup: vi.fn(),
}));
vi.mock('@fern/core/db/database', () => ({ openAppDatabase: mocks.openAppDatabase }));
vi.mock('../logic/driveBackup', () => ({ backup: mocks.backup }));

const { runDriveAutoBackup } = await import('./runDriveAutoBackup');

describe('runDriveAutoBackup', () => {
  beforeEach(() => {
    appDataStore.replace({});
    vi.clearAllMocks();
  });

  it('does nothing unless connected with auto backup on', async () => {
    setConnected(null);
    expect(await runDriveAutoBackup()).toBe(true);
    expect(mocks.backup).not.toHaveBeenCalled();
  });

  it('backs up; a missing consent is not retried, other failures are', async () => {
    setConnected(null);
    setAutoBackupEnabledPref(true);
    mocks.backup.mockResolvedValueOnce({ ok: true, value: {} });
    expect(await runDriveAutoBackup()).toBe(true);
    mocks.backup.mockResolvedValueOnce({ ok: false, error: { kind: 'consentRequired' } });
    expect(await runDriveAutoBackup()).toBe(true);
    mocks.backup.mockResolvedValueOnce({ ok: false, error: { kind: 'failure', message: 'x' } });
    expect(await runDriveAutoBackup()).toBe(false);
    expect(mocks.openAppDatabase).toHaveBeenCalledTimes(3);
  });
});
