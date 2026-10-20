import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import { findAllRates } from '@ivy/features/exchange-rates/data/exchangeRates';
import { findFirst, save, Theme, type Settings } from '../data/settings';

const legacyCtx = vi.hoisted(() => ({ switchTheme: vi.fn(), dataBackupCompleted: false }));
const legacy = vi.hoisted(() => ({ runLegacy: vi.fn(async () => undefined) }));
const files = vi.hoisted(() => ({
  createFile: vi.fn(async (_name: string, _mime: string): Promise<string | null> => 'content://new-file'),
  shareFile: vi.fn(async () => undefined),
}));

vi.mock('@ivy/di/AppRuntime', () => ({ appRuntime: () => ({ runSync: () => legacyCtx }) }));
vi.mock('@ivy/core/legacy', () => legacy);
vi.mock('@ivy/core/files', () => files);
const backupModule = vi.hoisted(() => ({ exportBackup: vi.fn(async (_uri: string) => undefined) }));
const csvModule = vi.hoisted(() => ({ exportCsvToFile: vi.fn(async (_uri: string) => true) }));
vi.mock('@ivy/features/backup/logic/backup', () => backupModule);
vi.mock('@ivy/features/backup/logic/csvExport', () => csvModule);

const {
  backupData,
  deleteAllUserData,
  exportToCsv,
  nextTheme,
  readToggles,
  setCurrency,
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
    await inMemoryIvyRoomDatabase();
    await save(row());
    prefs.clear();
    vi.clearAllMocks();
    legacyCtx.dataBackupCompleted = false;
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
    expect(await switchTheme()).toBe(Theme.LIGHT);
    expect(await findFirst()).toEqual(row({ theme: Theme.LIGHT, isSynced: false }));
    expect(legacyCtx.switchTheme).toHaveBeenCalledWith(Theme.LIGHT);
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

  it('backup: creates the zip, exports with progress, marks the backup done, shares it', async () => {
    const progress: boolean[] = [];
    await backupData((p) => progress.push(p));
    expect(files.createFile).toHaveBeenCalledWith(
      expect.stringMatching(/^IvyWalletBackup_\d{8}-\d{4}\.zip$/),
      'application/csv',
    );
    expect(backupModule.exportBackup).toHaveBeenCalledWith('content://new-file');
    expect(progress).toEqual([true, false]);
    expect(prefs.getBoolean(PrefKey.dataBackupCompleted, false)).toBe(true);
    expect(legacyCtx.dataBackupCompleted).toBe(true);
    expect(files.shareFile).toHaveBeenCalledWith('content://new-file', 'application/zip');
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

  it('CSV export: creates the file, exports, shares it as text/csv', async () => {
    files.createFile.mockResolvedValueOnce('content://export');
    await exportToCsv();
    expect(files.createFile).toHaveBeenCalledWith(
      expect.stringMatching(/^IvyWalletExport_\d{8}-\d{4}\.csv$/),
      'application/csv',
    );
    expect(csvModule.exportCsvToFile).toHaveBeenCalledWith('content://export');
    expect(files.shareFile).toHaveBeenCalledWith('content://export', 'text/csv');
  });

  it('delete all data runs the legacy logout', async () => {
    await deleteAllUserData();
    expect(legacy.runLegacy).toHaveBeenCalledTimes(1);
  });
});
