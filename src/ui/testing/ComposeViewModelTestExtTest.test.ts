import { beforeEach, describe, expect, it } from 'vitest';
import { runTest } from './ComposeViewModelTest';
import { FakeUiEvent, FakeViewModel } from './FakeViewModel';

// class ComposeViewModelTestExtTest : ComposeViewModelTest()
describe('ComposeViewModelTestExtTest', () => {
  let viewModel: FakeViewModel;

  beforeEach(() => {
    viewModel = new FakeViewModel();
  });

  it('initial state, no events', async () => {
    await runTest(viewModel, (it) => {
      expect(it.counter).toBe(42);
    });
  });

  it('increment event', async () => {
    await runTest(viewModel, [FakeUiEvent.Increment], (it) => {
      expect(it.counter).toBe(43);
    });
  });

  it('decrement event', async () => {
    await runTest(viewModel, [FakeUiEvent.Decrement], (it) => {
      expect(it.counter).toBe(41);
    });
  });

  it('1 decrement 2 increment event', async () => {
    await runTest(viewModel, [FakeUiEvent.Decrement, FakeUiEvent.Increment, FakeUiEvent.Increment], (it) => {
      expect(it.counter).toBe(43);
    });
  });
});
