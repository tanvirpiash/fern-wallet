import { afterEach, describe, expect, it, vi } from 'vitest';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { t } from '@fern/core/i18n';
import { shareFile } from './files';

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
