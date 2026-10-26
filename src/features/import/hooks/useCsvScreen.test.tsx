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
import { DateMetadata, INITIAL_MAPPINGS } from '../logic/columnMapping';
import { useCsvImport } from '../logic/csvImportStore';
import { useCsvScreen } from './useCsvScreen';

const files = vi.hoisted(() => ({ pickFile: vi.fn(async (): Promise<string | null> => null) }));
vi.mock('@fern/core/files', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fern/core/files')>()),
  ...files,
}));

type Screen = ReturnType<typeof useCsvScreen>;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

async function render(launchedFromOnboarding: boolean): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (screen: Screen) => void }): null {
    onRender(useCsvScreen(launchedFromOnboarding));
    return null;
  }
  await act(async () => {
    renderer = create(<Probe onRender={(screen) => (latest = screen)} />);
  });
  return { current: () => latest };
}

function csvFile(content: string): string {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fern-csv-')), 'file.csv');
  fs.writeFileSync(file, content);
  return `file://${file}`;
}

async function pick(screen: { current: () => Screen }, content: string): Promise<void> {
  files.pickFile.mockResolvedValue(csvFile(content));
  await act(async () => screen.current().pickFile());
  await vi.waitFor(() => expect(screen.current().csv).not.toBeNull());
}

describe('useCsvScreen', () => {
  beforeEach(async () => {
    await freshWallet();
    routerStub.reset();
    routerStub.stack.push('/onboarding', '/import', '/csv');
    files.pickFile.mockReset();
    useCsvImport.setState({ status: { _tag: 'Idle' }, csv: null, columns: null, mappings: INITIAL_MAPPINGS });
    useOnboardingFlow.setState({ step: OnboardingStep.CHOOSE_PATH });
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    closeInMemoryDatabase();
  });

  it('nothing to map before a file is picked', async () => {
    const screen = await render(false);
    expect(screen.current().csv).toBeNull();
    expect(screen.current().statuses).toBeNull();
    expect(screen.current().continueEnabled).toBe(false);
  });

  it('reads the picked file (values trimmed), header = columns', async () => {
    const screen = await render(false);
    await pick(screen, readCsvResource('manual.csv'));
    expect(screen.current().columns?.values[0]).toBe('When');
    expect(screen.current().csv).toHaveLength(9);
    expect(screen.current().csv?.[1]?.values[10]).toBe('morning');
  });

  it('a file with fewer than 3 columns is read again as ";"-separated', async () => {
    const screen = await render(false);
    await pick(screen, 'date;amount;account\n15/01/2023;1,5;Cash\n');
    expect(screen.current().columns?.values).toEqual(['date', 'amount', 'account']);
    expect(screen.current().csv?.[1]?.values).toEqual(['15/01/2023', '1 5', 'Cash']);
  });

  it('a tab-separated file is read with tabs (commas in values kept)', async () => {
    const screen = await render(false);
    await pick(screen, 'date\tamount\taccount\tnote\n15/01/2023\t1,5\tCash\tmilk, eggs\n');
    expect(screen.current().columns?.values).toEqual(['date', 'amount', 'account', 'note']);
    expect(screen.current().csv?.[1]?.values).toEqual(['15/01/2023', '1,5', 'Cash', 'milk, eggs']);
  });

  it('mapping columns updates their status; continue needs account, amount, type and date', async () => {
    const screen = await render(false);
    await pick(screen, readCsvResource('manual.csv'));
    expect(screen.current().statuses?.amount).toEqual({ sampleValues: [], success: false });

    await act(async () => screen.current().mapColumn('amount', 4, 'Value'));
    expect(screen.current().mappings.amount).toMatchObject({ index: 4, name: 'Value' });
    expect(screen.current().statuses?.amount.success).toBe(true);
    expect(screen.current().statuses?.amount.sampleValues.slice(0, 2)).toEqual(['3.5', '1234.56']);
    await act(async () => screen.current().setMetadata('amount', -100));
    expect(screen.current().statuses?.amount.sampleValues[0]).toBe('0.035');

    await act(async () => screen.current().mapColumn('account', 1, 'Wallet'));
    await act(async () => screen.current().mapColumn('type', 3, 'Kind'));
    expect(screen.current().continueEnabled).toBe(false);
    await act(async () => screen.current().setMetadata('type', { income: 'Got', expense: 'Spent', transfer: null }));
    await act(async () => screen.current().mapColumn('date', 0, 'When'));
    expect(screen.current().continueEnabled).toBe(true);
  });

  it("mapping the date column picks the day / month order from its values (else the locale's)", async () => {
    const screen = await render(false);
    await pick(screen, 'When,Wallet,Value\n03/04/2024,Cash,1\n04/15/2024,Cash,2\n');
    await act(async () => screen.current().mapColumn('date', 0, 'When'));
    expect(screen.current().mappings.date.metadata).toBe(DateMetadata.MonthFirst);
    await pick(screen, 'When,Wallet,Value\n03/04/2024,Cash,1\n15/04/2024,Cash,2\n');
    await act(async () => screen.current().mapColumn('date', 0, 'When'));
    expect(screen.current().mappings.date.metadata).toBe(DateMetadata.DateFirst);
  });

  it('imports, shows the result; back returns to the mapping; finish from onboarding hands back', async () => {
    const screen = await render(true);
    await pick(screen, readCsvResource('manual.csv'));
    for (const [field, index] of [
      ['amount', 4],
      ['account', 1],
      ['type', 3],
      ['date', 0],
      ['title', 9],
    ] as const) {
      await act(async () => screen.current().mapColumn(field, index, `col${index}`));
    }
    await act(async () => screen.current().setMetadata('type', { income: 'Got', expense: 'Spent', transfer: null }));

    await act(async () => screen.current().continueImport());
    await vi.waitFor(() => expect(screen.current().status._tag).toBe('Result'));
    const status = screen.current().status;
    expect(status._tag === 'Result' && status.importResult.transactionsImported).toBe(2);
    expect(await queryAll('SELECT id FROM transactions')).toHaveLength(2);

    await act(async () => screen.current().showMapping());
    expect(screen.current().status._tag).toBe('Idle');
    await act(async () => screen.current().continueImport());
    await vi.waitFor(() => expect(screen.current().status._tag).toBe('Result'));

    await act(async () => screen.current().finish());
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CURRENCY);
    // CSV and Import are closed
    expect(routerStub.calls).toEqual(['back', 'back']);
    // the file is forgotten, the mappings stay (Kotlin activity-scoped ViewModel)
    expect(screen.current().csv).toBeNull();
    expect(screen.current().status._tag).toBe('Idle');
    expect(screen.current().mappings.amount.index).toBe(4);
  });

  it('not from onboarding: finish closes only the CSV screen', async () => {
    const screen = await render(false);
    await act(async () => screen.current().finish());
    expect(routerStub.calls).toEqual(['back']);
    expect(useOnboardingFlow.getState().step).toBe(OnboardingStep.CHOOSE_PATH);
  });

  it('leaving the screen keeps the picked file and the mappings', async () => {
    let screen = await render(false);
    await pick(screen, readCsvResource('manual.csv'));
    await act(async () => screen.current().mapColumn('amount', 4, 'Value'));
    await act(async () => renderer?.unmount());
    screen = await render(false);
    expect(screen.current().csv).toHaveLength(9);
    expect(screen.current().mappings.amount.index).toBe(4);
  });
});
