import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '@fern/core/i18n';
import { actionFailed, runAction } from './failures';

const toastModule = vi.hoisted(() => ({ showToast: vi.fn((_message: string) => undefined) }));
vi.mock('@fern/core/toast', () => toastModule);

describe('failed user actions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    toastModule.showToast.mockClear();
  });

  it('are logged and shown to the user', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    runAction('delete budget', Promise.reject(new Error('SQLITE_FULL')));
    await vi.waitFor(() => expect(toastModule.showToast).toHaveBeenCalledWith(t('action_failed')));
    expect(log).toHaveBeenCalledWith('[delete budget] failed', expect.any(Error));

    actionFailed('save')(new Error('x'));
    expect(toastModule.showToast).toHaveBeenCalledTimes(2);
  });

  it('a successful action shows nothing', async () => {
    runAction('save', Promise.resolve());
    await Promise.resolve();
    expect(toastModule.showToast).not.toHaveBeenCalled();
  });
});
