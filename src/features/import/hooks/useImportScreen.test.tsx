import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryAll } from '@fern/core/db/database';
import { OnboardingStep, useOnboardingFlow } from '@fern/features/onboarding/logic/onboardingFlow';
import { freshWallet, readCsvResource } from '../../../../test/csvImportFixture';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { routerStub } from '../../../../test/stubs/expo-router';
import * as importFileModule from '../logic/importFile';
import { ImportType } from '../logic/importType';
import { ImportStep, useImportScreen } from './useImportScreen';

const files = vi.hoisted(() => ({ pickFile: vi.fn(async (): Promise<string | null> => null) }));
vi.mock('@fern/core/files', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fern/core/files')>()),
  ...files,
}));

type Screen = ReturnType<typeof useImportScreen>;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

async function render(launchedFromOnboarding: boolean): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (screen: Screen) => void }): null {
    onRender(useImportScreen(launchedFromOnboarding));
    return null;
  }
  await act(async () => {
    renderer = create(<Probe onRender={(screen) => (latest = screen)} />);
  });
  return { current: () => latest };
}

function csvFile(name: string, content: string): string {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fern-import-')), name);
  fs.writeFileSync(file, content);
  return `file://${file}`;
}

describe('useImportScreen', () => {
  beforeEach(async () => {
    await freshWallet();
    routerStub.reset();
    routerStub.stack.push('/onboarding', '/import');
    files.pickFile.mockReset();
    useOnboardingFlow.setState({ step: OnboardingStep.CHOOSE_PATH });
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    closeInMemoryDatabase();
  });

  it('back: instructions → app list; the app list leaves the screen', async () => {
    const screen = await render(false);
    expect(screen.current().importStep).toBe(ImportStep.IMPORT_FROM);
    await act(async () => screen.current().setImportType(ImportType.SPENDEE));
    expect(screen.current().importStep).toBe(ImportStep.INSTRUCTIONS);
    expect(screen.current().importType).toBe(ImportType.SPENDEE);
    await act(async () => screen.current().back());
    expect(screen.current().importStep).toBe(ImportStep.IMPORT_FROM);
    expect(routerStub.calls).toEqual([]);
    await act(async () => screen.current().back());
    expect(routerStub.calls).toEqual(['back']);
  });

  it('imports the picked CSV with the app mapping and shows the result', async () => {
    files.pickFile.mockResolvedValue(csvFile('spendee.csv', readCsvResource('spendee.csv')));
    const screen = await render(false);
    await act(async () => screen.current().setImportType(ImportType.SPENDEE));
    await act(async () => screen.current().uploadFile());
    await vi.waitFor(() => expect(screen.current().importStep).toBe(ImportStep.RESULT));
    expect(screen.current().importResult).toMatchObject({ rowsFound: 4, transactionsImported: 3 });
    // the last progress before the result: the start of saving (rows are saved in chunks of 200)
    expect(screen.current().importProgressPercent).toBe(50);
    expect(await queryAll('SELECT id FROM transactions')).toHaveLength(3);

    // back from the result: the app list again
    await act(async () => screen.current().back());
    expect(screen.current().importStep).toBe(ImportStep.IMPORT_FROM);
  });

  it('an unexpected import failure ends on an empty result (not a LOADING step back cannot leave)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const failing = vi.spyOn(importFileModule, 'importFile').mockRejectedValueOnce(new Error('boom'));
    files.pickFile.mockResolvedValue(csvFile('broken.csv', 'x'));
    const screen = await render(false);
    await act(async () => screen.current().setImportType(ImportType.SPENDEE));
    await act(async () => screen.current().uploadFile());
    await vi.waitFor(() => expect(screen.current().importStep).toBe(ImportStep.RESULT));
    expect(screen.current().importResult).toMatchObject({ transactionsImported: 0 });
    failing.mockRestore();
  });

  it('a cancelled pick stays on the instructions', async () => {
    const screen = await render(false);
    await act(async () => screen.current().setImportType(ImportType.MONEFY));
    await act(async () => screen.current().uploadFile());
    expect(files.pickFile).toHaveBeenCalledOnce();
    expect(screen.current().importStep).toBe(ImportStep.INSTRUCTIONS);
  });

  it('from onboarding: skip hands back (currency step) and goes back', async () => {
    const screen = await render(true);
    await act(async () => screen.current().skip());
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CURRENCY);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('from onboarding: finish after an import with transactions goes on to the currency step', async () => {
    files.pickFile.mockResolvedValue(csvFile('ktw.csv', readCsvResource('ktw-money-manager.csv')));
    const screen = await render(true);
    await act(async () => screen.current().setImportType(ImportType.KTW_MONEY_MANAGER));
    await act(async () => screen.current().uploadFile());
    await vi.waitFor(() => expect(screen.current().importStep).toBe(ImportStep.RESULT));
    await act(async () => screen.current().finish());
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CURRENCY);
    expect(routerStub.calls).toEqual(['back']);
    expect(screen.current().importStep).toBe(ImportStep.IMPORT_FROM);
  });

  it('from onboarding: finish after an import without transactions stays on "choose path"', async () => {
    files.pickFile.mockResolvedValue(csvFile('empty.csv', ''));
    const screen = await render(true);
    await act(async () => screen.current().setImportType(ImportType.SPENDEE));
    await act(async () => screen.current().uploadFile());
    await vi.waitFor(() => expect(screen.current().importStep).toBe(ImportStep.RESULT));
    await act(async () => screen.current().finish());
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CHOOSE_PATH);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('not from onboarding: finish only goes back', async () => {
    const screen = await render(false);
    await act(async () => screen.current().finish());
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CHOOSE_PATH);
    expect(routerStub.calls).toEqual(['back']);
  });
});
