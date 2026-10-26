/** Smoke test: the onboarding, import and CSV import screens render each of their states. */
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { queryClient } from '@fern/core/query';
import { OnboardingStep, useOnboardingFlow } from '@fern/features/onboarding/logic/onboardingFlow';
import { OnboardingScreen } from '@fern/features/onboarding/screens/OnboardingScreen';
import { freshWallet } from '../../../../test/csvImportFixture';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { INITIAL_MAPPINGS } from '../logic/columnMapping';
import { useCsvImport } from '../logic/csvImportStore';
import { CsvScreen } from './CsvScreen';
import { ImportScreen } from './ImportScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

async function render(node: ReactNode): Promise<ReactTestRenderer> {
  await act(async () => {
    renderer = create(<QueryClientProvider client={queryClient}>{node}</QueryClientProvider>);
  });
  return renderer!;
}

const texts = (r: ReactTestRenderer): string => JSON.stringify(r.toJSON());

describe('onboarding / import screens render', () => {
  beforeEach(async () => {
    await freshWallet();
    queryClient.clear();
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    closeInMemoryDatabase();
  });

  it('onboarding steps', async () => {
    const r = await render(<OnboardingScreen />);
    expect(texts(r)).toContain('Fern Wallet');
    for (const step of [
      OnboardingStep.CHOOSE_PATH,
      OnboardingStep.CURRENCY,
      OnboardingStep.ACCOUNTS,
      OnboardingStep.CATEGORIES,
    ]) {
      await act(async () => useOnboardingFlow.setState({ step }));
      expect(r.toJSON()).not.toBeNull();
    }
  });

  it('import: app list', async () => {
    const r = await render(<ImportScreen launchedFromOnboarding />);
    expect(texts(r)).toContain('Wallet by BudgetBakers');
  });

  it('CSV import: mapping, progress and result', async () => {
    useCsvImport.setState({
      status: { _tag: 'Idle' },
      csv: [{ values: ['Date', 'Amount'] }, { values: ['15/01/2023', '1'] }],
      columns: { values: ['Date', 'Amount'] },
      mappings: INITIAL_MAPPINGS,
    });
    const r = await render(<CsvScreen launchedFromOnboarding={false} />);
    expect(texts(r)).toContain('Transaction Type');
    await act(async () => useCsvImport.setState({ status: { _tag: 'Processing', percent: 42 } }));
    expect(texts(r)).toContain('42%');
    await act(async () =>
      useCsvImport.setState({
        status: {
          _tag: 'Result',
          importResult: {
            rowsFound: 2,
            transactionsImported: 1,
            accountsImported: 1,
            categoriesImported: 0,
            failedRows: [{ index: 3, content: ['x', 'y'] }],
            duplicateRows: [],
          },
        },
      }),
    );
    expect(texts(r)).toContain('#3');

    // importing the same file again: every row already there → not a failure, the skipped rows are named
    await act(async () =>
      useCsvImport.setState({
        status: {
          _tag: 'Result',
          importResult: {
            rowsFound: 0,
            transactionsImported: 0,
            accountsImported: 0,
            categoriesImported: 0,
            failedRows: [],
            duplicateRows: [
              { index: 2, content: ['a'] },
              { index: 3, content: ['b'] },
            ],
          },
        },
      }),
    );
    expect(texts(r)).toContain('2 rows were already imported and were skipped');
    expect(texts(r)).toContain('Already up to date');
    expect(texts(r)).not.toContain('Failure');

    // a backup imported again: nothing new, its transactions unchanged → the same neutral state (was "Failure")
    await act(async () =>
      useCsvImport.setState({
        status: {
          _tag: 'Result',
          importResult: {
            rowsFound: 0,
            transactionsImported: 0,
            accountsImported: 0,
            categoriesImported: 0,
            failedRows: [],
            unchangedRows: 12,
          },
        },
      }),
    );
    expect(texts(r)).toContain('Already up to date');
    expect(texts(r)).toContain('Nothing new to import — everything in this file is already in your wallet.');
    expect(texts(r)).not.toContain('Failure');
  });
});
