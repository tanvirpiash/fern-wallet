import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { resetAppContext, setTheme, useAppContext } from '@fern/core/appContext';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { t } from '@fern/core/i18n';
import { findAllRates } from '@fern/features/exchange-rates/data/exchangeRates';
import { findFirst, save, Theme, type Settings } from '../data/settings';
import { permissionStub } from '../../../../test/stubs/expo-notifications';

const logoutModule = vi.hoisted(() => ({ logout: vi.fn(async () => undefined) }));
const files = vi.hoisted(() => ({
  createFile: vi.fn(async (name: string, _mime: string): Promise<{ uri: string; name: string } | null> => ({
    uri: 'content://new-file',
    name,
  })),
  shareFile: vi.fn(async () => undefined),
}));

vi.mock('./logout', () => logoutModule);
vi.mock('@fern/core/files', () => files);
const backupModule = vi.hoisted(() => ({ exportBackup: vi.fn(async (_uri: string) => undefined) }));
const csvModule = vi.hoisted(() => ({ exportCsvToFile: vi.fn(async (_uri: string) => true) }));
vi.mock('@fern/features/backup/logic/backup', () => backupModule);
vi.mock('@fern/features/backup/logic/csvExport', () => csvModule);
const appLockModule = vi.hoisted(() => ({
  confirmEnableAppLock: vi.fn(async (): Promise<'confirmed' | 'cancelled' | 'no-device-lock'> => 'confirmed'),
}));
const toastModule = vi.hoisted(() => ({ showToast: vi.fn((_message: string) => undefined) }));
vi.mock('@fern/features/app-lock/appLock', () => appLockModule);
vi.mock('@fern/core/toast', () => toastModule);

const {
  backupData,
  deleteAllUserData,
  exportToCsv,
  nextTheme,
  readToggles,
  setCurrency,
  setLockApp,
  setName,
  setToggle,
  switchTheme,
} = await import('./settingsActions');

const EUR_RATES = JSON.stringify({ date: '2024-09-25', eur: { eur: 1, usd: 1.25, bgn: 2 } });

const row = (overrides: Partial<Settings> = {}): Settings => ({
  theme: Theme.AUTO,
  currency: 'EUR',
  bufferAmount: 100,
  name: 'Me',
  isSynced: true,
  isDeleted: false,
  id: 's1',
  ...overrides,
});

describe('settings actions', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    await save(row());
    prefs.clear();
    vi.clearAllMocks();
    resetAppContext();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(EUR_RATES, { status: 200 })),
    );
  });

  afterEach(() => {
    closeInMemoryDatabase();
    vi.unstubAllGlobals();
  });

  it('cycles the theme LIGHT → DARK → AMOLED → AUTO → LIGHT', () => {
    expect([Theme.LIGHT, Theme.DARK, Theme.AMOLED_DARK, Theme.AUTO].map(nextTheme)).toEqual([
      Theme.DARK,
      Theme.AMOLED_DARK,
      Theme.AUTO,
      Theme.LIGHT,
    ]);
  });

  it('switchTheme saves the next theme (sync columns reset) and applies it to the running app', async () => {
    setTheme(Theme.DARK);
    expect(await switchTheme()).toBe(Theme.LIGHT);
    expect(await findFirst()).toEqual(row({ theme: Theme.LIGHT, isSynced: false }));
    expect(useAppContext.getState().theme).toBe(Theme.LIGHT);
  });

  it('setCurrency saves the currency as given and syncs the rates for it', async () => {
    await setCurrency('usd');
    expect(await findFirst()).toEqual(row({ currency: 'usd' }));
    const rates = await findAllRates();
    expect(rates.length).toBeGreaterThan(0);
    expect(rates.every((r) => r.baseCurrency === 'USD')).toBe(true);
  });

  it('setCurrency keeps the stored rates when the sync fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await expect(setCurrency('GBP')).resolves.toBeUndefined();
    expect((await findFirst()).currency).toBe('GBP');
  });

  it('setName saves the name as typed', async () => {
    await setName('  Ann ');
    expect(await findFirst()).toEqual(row({ name: '  Ann ' }));
  });

  it('switches: defaults (notifications on) and the Kotlin preference keys', () => {
    expect(readToggles()).toEqual({
      lockApp: false,
      showNotifications: true,
      hideCurrentBalance: false,
      hideIncome: false,
      treatTransfersAsIncomeExpense: false,
    });
    setToggle('lockApp', true);
    setToggle('showNotifications', false);
    setToggle('hideCurrentBalance', true);
    setToggle('hideIncome', true);
    setToggle('treatTransfersAsIncomeExpense', true);
    expect(Object.fromEntries(prefs.entries())).toEqual({
      lock_app: true,
      show_notifications: false,
      hide_current_balance: true,
      hide_income: true,
      transfers_as_inc_exp: true,
    });
    expect(readToggles()).toEqual({
      lockApp: true,
      showNotifications: false,
      hideCurrentBalance: true,
      hideIncome: true,
      treatTransfersAsIncomeExpense: true,
    });
  });

  it('turning notifications on asks for the permission (once); turning them off does not', async () => {
    permissionStub.reset();
    permissionStub.status = 'undetermined';
    setToggle('showNotifications', false);
    expect(permissionStub.requests).toHaveLength(0);
    setToggle('showNotifications', true);
    await vi.waitFor(() => expect(permissionStub.requests).toHaveLength(1));
    setToggle('showNotifications', true);
    await Promise.resolve();
    expect(permissionStub.requests).toHaveLength(1);
  });

  it('lock app: turning it on needs the fingerprint / screen lock; turning it off does not ask', async () => {
    appLockModule.confirmEnableAppLock.mockResolvedValueOnce('cancelled');
    await setLockApp(true);
    expect(readToggles().lockApp).toBe(false);
    expect(toastModule.showToast).not.toHaveBeenCalled();

    appLockModule.confirmEnableAppLock.mockResolvedValueOnce('no-device-lock');
    await setLockApp(true);
    expect(readToggles().lockApp).toBe(false);
    expect(toastModule.showToast).toHaveBeenCalledWith('Set up a fingerprint, PIN or pattern on this device first');

    appLockModule.confirmEnableAppLock.mockResolvedValueOnce('confirmed');
    await setLockApp(true);
    expect(readToggles().lockApp).toBe(true);
    expect(appLockModule.confirmEnableAppLock).toHaveBeenCalledTimes(3);

    await setLockApp(false);
    expect(readToggles().lockApp).toBe(false);
    expect(appLockModule.confirmEnableAppLock).toHaveBeenCalledTimes(3);
  });

  it('backup: creates the zip, exports with progress, marks the backup done, shares it', async () => {
    const progress: boolean[] = [];
    await backupData((p) => progress.push(p));
    expect(files.createFile).toHaveBeenCalledWith(
      expect.stringMatching(/^FernWalletBackup_\d{8}-\d{4}\.zip$/),
      'application/csv',
    );
    expect(backupModule.exportBackup).toHaveBeenCalledWith('content://new-file');
    expect(progress).toEqual([true, false]);
    expect(prefs.getBoolean(PrefKey.dataBackupCompleted, false)).toBe(true);
    expect(useAppContext.getState().dataBackupCompleted).toBe(true);
    expect(files.shareFile).toHaveBeenCalledWith(
      { uri: 'content://new-file', name: expect.stringMatching(/^FernWalletBackup_/) },
      'application/zip',
    );
  });

  it('backup / CSV export do nothing when the user cancels the file dialog', async () => {
    files.createFile.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    const progress: boolean[] = [];
    await backupData((p) => progress.push(p));
    await exportToCsv();
    expect(progress).toEqual([]);
    expect(backupModule.exportBackup).not.toHaveBeenCalled();
    expect(csvModule.exportCsvToFile).not.toHaveBeenCalled();
    expect(files.shareFile).not.toHaveBeenCalled();
    expect(prefs.has(PrefKey.dataBackupCompleted)).toBe(false);
  });

  it('CSV export: creates the file, exports with progress, shares it as text/csv', async () => {
    files.createFile.mockResolvedValueOnce({ uri: 'content://export', name: 'export.file' });
    const progress: boolean[] = [];
    await exportToCsv((p) => progress.push(p));
    expect(progress).toEqual([true, false]);
    expect(files.createFile).toHaveBeenCalledWith(
      expect.stringMatching(/^FernWalletExport_\d{8}-\d{4}\.csv$/),
      'application/csv',
    );
    expect(csvModule.exportCsvToFile).toHaveBeenCalledWith('content://export');
    expect(files.shareFile).toHaveBeenCalledWith({ uri: 'content://export', name: 'export.file' }, 'text/csv');
  });

  it('a failing backup / CSV export says so and shares nothing (no "backup done", no empty file shared)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    files.createFile.mockResolvedValueOnce({ uri: 'content://backup', name: 'backup.file' });
    backupModule.exportBackup.mockRejectedValueOnce(new Error('ENOSPC: no space left on device'));
    const progress: boolean[] = [];
    await backupData((p) => progress.push(p));
    expect(progress).toEqual([true, false]);
    expect(prefs.has(PrefKey.dataBackupCompleted)).toBe(false);
    expect(toastModule.showToast).toHaveBeenLastCalledWith(t('export_failed', 'ENOSPC: no space left on device'));

    files.createFile.mockResolvedValueOnce({ uri: 'content://csv', name: 'csv.file' });
    csvModule.exportCsvToFile.mockResolvedValueOnce(false);
    await exportToCsv();
    expect(files.shareFile).not.toHaveBeenCalled();
    expect(toastModule.showToast).toHaveBeenCalledTimes(2);
  });

  it('delete all data runs logout', async () => {
    await deleteAllUserData();
    expect(logoutModule.logout).toHaveBeenCalledTimes(1);
  });
});
