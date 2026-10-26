import { afterEach, describe, expect, it, vi } from 'vitest';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { t } from '@fern/core/i18n';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { createFile, shareFile } from './files';

const toastModule = vi.hoisted(() => ({ showToast: vi.fn((_message: string) => undefined) }));
vi.mock('@fern/core/toast', () => toastModule);

/** A document in a folder the user picked (the stub keeps `content://` documents in the sandbox). */
function pickedFolderDocument(uri: string, text: string): string {
  const file = new File(uri);
  file.create({ intermediates: true, overwrite: true });
  file.write(text);
  return uri;
}

describe('shareFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    toastModule.showToast.mockClear();
  });

  it('shares a file:// URI as it is', async () => {
    const share = vi.spyOn(Sharing, 'shareAsync').mockResolvedValue(undefined);
    await shareFile({ uri: 'file:///data/cache/a.csv', name: 'a.csv' }, 'text/csv');
    expect(share).toHaveBeenCalledWith('file:///data/cache/a.csv', { mimeType: 'text/csv' });
  });

  it('shares a picked-folder document through a cache copy with its own name (expo-sharing needs file://)', async () => {
    const uri = pickedFolderDocument('content://downloads/document/42', 'a,b\n1,2\n');
    const share = vi.spyOn(Sharing, 'shareAsync').mockResolvedValue(undefined);
    await shareFile({ uri, name: 'FernWalletExport_20261026-1200.csv' }, 'text/csv');

    const copy = new File(Paths.cache, 'share', 'FernWalletExport_20261026-1200.csv');
    expect(share).toHaveBeenCalledWith(copy.uri, { mimeType: 'text/csv' });
    expect(copy.textSync()).toBe('a,b\n1,2\n');

    // the next share replaces the previous copy
    await shareFile({ uri, name: 'second.csv' }, 'text/csv');
    expect(new Directory(Paths.cache, 'share').list().map((f) => f.name)).toEqual(['second.csv']);
  });

  it('tells the user when the share sheet fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Sharing, 'shareAsync').mockRejectedValue(new Error('no activity'));
    await shareFile({ uri: 'file:///data/cache/a.csv', name: 'a.csv' }, 'text/csv');
    expect(toastModule.showToast).toHaveBeenCalledWith(t('share_failed'));
  });
});

describe('createFile', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    prefs.remove(PrefKey.lastExportFolder);
  });

  /** The user picks [folderUri] in Android's folder picker. */
  function pickFolder(folderUri: string) {
    const folder = {
      uri: folderUri,
      createFile: vi.fn((name: string, _mimeType: string) => ({ uri: `${folderUri}/document/${name}` })),
    };
    return vi.spyOn(Directory, 'pickDirectoryAsync').mockResolvedValue(folder as unknown as Directory);
  }

  it('opens the folder picker where the user saved last time (one lasting folder grant instead of one per folder)', async () => {
    const downloads = 'content://com.android.externalstorage.documents/tree/primary%3ADownload';
    const pick = pickFolder(downloads);

    expect(await createFile('FernWalletBackup_1.zip', 'application/zip')).toEqual({
      uri: `${downloads}/document/FernWalletBackup_1.zip`,
      name: 'FernWalletBackup_1.zip',
    });
    expect(pick).toHaveBeenLastCalledWith(undefined);

    await createFile('FernWalletBackup_2.zip', 'application/zip');
    expect(pick).toHaveBeenLastCalledWith(downloads);
  });

  it('resolves null and keeps the last folder when the user cancels', async () => {
    prefs.setString(PrefKey.lastExportFolder, 'content://tree/backups');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Directory, 'pickDirectoryAsync').mockRejectedValue(new Error('cancelled'));

    expect(await createFile('a.csv', 'text/csv')).toBeNull();
    expect(prefs.getString(PrefKey.lastExportFolder, null)).toBe('content://tree/backups');
  });
});
