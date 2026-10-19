/**
 * Smoke test for the `runTest` ViewModel harness (src/ui/testing/ComposeViewModelTest.ts) on a real feature
 * ViewModel: `DisclaimerViewModel`, constructed directly with fake dependencies (no Kotlin counterpart).
 * `LegalRepository`'s module is mocked because its import graph (datastore → `react-native`, `Context` → native Expo
 * modules) can't load on Node; the ViewModel only needs the instance passed to its constructor.
 */
import * as Effect from 'effect/Effect';
import { describe, expect, it, vi } from 'vitest';
import type { LegalRepository } from '@ivy/data/repository/LegalRepository';
import { DisclaimerViewModel } from '@ivy/disclaimer/DisclaimerViewModel';
import { DisclaimerViewEvent } from '@ivy/disclaimer/DisclaimerViewState';
import type { Navigation } from '@ivy/navigation/Navigation';
import { runTest } from '@ivy/ui/testing/ComposeViewModelTest';

vi.mock('@ivy/data/repository/LegalRepository', () => ({
  LegalRepository: class LegalRepository {},
}));

function fakes() {
  const navigation = { back: vi.fn(() => true) };
  const legalRepo = {
    setDisclaimerAccepted: vi.fn((_accepted: boolean) => Effect.promise(() => Promise.resolve())),
  }; // async boundary
  const viewModel = new DisclaimerViewModel(
    navigation as unknown as Navigation,
    legalRepo as unknown as LegalRepository,
  );
  return { navigation, legalRepo, viewModel };
}

describe('DisclaimerViewModel (runTest smoke)', () => {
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

  it('checking all checkboxes enables agree; agree click accepts and navigates back', async () => {
    const { viewModel, navigation, legalRepo } = fakes();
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
    expect(navigation.back).toHaveBeenCalledTimes(1);
  });
});
