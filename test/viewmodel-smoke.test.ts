/**
 * Smoke test for the `runTest` ViewModel harness (src/ui/testing/ComposeViewModelTest.ts) on a real feature
 * ViewModel: `DisclaimerViewModel`, constructed directly with fake dependencies (no Kotlin counterpart).
 * The real `LegalRepository` module loads on Node through the shared stubs (vitest.config.mts); the ViewModel only
 * needs the fake instance passed to its constructor.
 */
import * as Effect from 'effect/Effect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LegalRepository } from '@ivy/data/repository/LegalRepository';
import { DisclaimerViewModel } from '@ivy/disclaimer/DisclaimerViewModel';
import { DisclaimerViewEvent } from '@ivy/disclaimer/DisclaimerViewState';
import { runTest } from '@ivy/ui/testing/ComposeViewModelTest';
import { routerStub } from './stubs/expo-router';

function fakes() {
  const legalRepo = {
    setDisclaimerAccepted: vi.fn((_accepted: boolean) => Effect.promise(() => Promise.resolve())),
  }; // async boundary
  const viewModel = new DisclaimerViewModel(legalRepo as unknown as LegalRepository);
  return { legalRepo, viewModel };
}

describe('DisclaimerViewModel (runTest smoke)', () => {
  beforeEach(() => routerStub.reset());

  it('initial state: nothing checked, agree disabled', async () => {
    const { viewModel } = fakes();
    await runTest(viewModel, (it) => {
      expect(it.checkboxes).toEqual(DisclaimerViewModel.LegalCheckboxes);
      expect(it.checkboxes.some((c) => c.checked)).toBe(false);
      expect(it.agreeButtonEnabled).toBe(false);
    });
  });

  it('checking one checkbox keeps agree disabled', async () => {
    const { viewModel } = fakes();
    await runTest(viewModel, [DisclaimerViewEvent.OnCheckboxClick({ index: 1 })], (it) => {
      expect(it.checkboxes.map((c) => c.checked)).toEqual([false, true, false, false]);
      expect(it.agreeButtonEnabled).toBe(false);
    });
  });

  it('checking all checkboxes enables agree; agree click accepts (the root layout guard leaves the screen)', async () => {
    const { viewModel, legalRepo } = fakes();
    await runTest(
      viewModel,
      [
        DisclaimerViewEvent.OnCheckboxClick({ index: 0 }),
        DisclaimerViewEvent.OnCheckboxClick({ index: 1 }),
        DisclaimerViewEvent.OnCheckboxClick({ index: 2 }),
        DisclaimerViewEvent.OnCheckboxClick({ index: 3 }),
        DisclaimerViewEvent.OnAgreeClick,
      ],
      (it) => {
        expect(it.checkboxes.every((c) => c.checked)).toBe(true);
        expect(it.agreeButtonEnabled).toBe(true);
      },
    );
    expect(legalRepo.setDisclaimerAccepted).toHaveBeenCalledWith(true);
    expect(routerStub.calls).toEqual([]);
  });
});
