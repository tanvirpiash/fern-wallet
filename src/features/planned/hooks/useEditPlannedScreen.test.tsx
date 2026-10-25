/** Edit planned payment: Save / Delete close the screen once (double tap). */
import { QueryClientProvider } from '@tanstack/react-query';
import { LocalDateTime } from '@js-joda/core';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { account } from '../../../../test/featureFixtures';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { routerStub } from '../../../../test/stubs/expo-router';
import { connectQueryInvalidation, queryClient } from '@ivy/core/query';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as settings from '@ivy/features/settings/data/settings';
import * as rules from '@ivy/features/planned/data/plannedPaymentRules';
import { IntervalType, TransactionType } from '@ivy/features/planned/data/plannedPaymentRules';
import { EditPlannedScreen } from '@ivy/navigation/Screens';
import { useEditPlannedScreen } from './useEditPlannedScreen';

type State = ReturnType<typeof useEditPlannedScreen>;

const USD = '0a000000-0000-0000-0000-0000000000c1';
let renderer: ReactTestRenderer | null = null;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function settle(): Promise<void> {
  for (let i = 0; i < 30; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function render(screen: EditPlannedScreen): Promise<() => State> {
  let latest!: State;
  function Probe({ onRender }: { onRender: (state: State) => void }): null {
    onRender(useEditPlannedScreen(screen));
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(state) => (latest = state)} />
      </QueryClientProvider>,
    );
  });
  await settle();
  return () => latest;
}

describe('useEditPlannedScreen', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    connectQueryInvalidation();
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: '05000000-0000-0000-0000-000000000003',
    });
    await accounts.save(account(USD, 'USD', 0));
  });
  afterAll(() => closeInMemoryDatabase());
  beforeEach(() => {
    routerStub.reset();
    routerStub.stack = ['/main', '/planned-payments', '/edit-planned'];
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    queryClient.clear();
  });

  it('double tap on Save: one rule, one back (the planned payments screen below stays)', async () => {
    const state = await render(
      EditPlannedScreen({ plannedPaymentRuleId: null, type: TransactionType.EXPENSE, amount: 20, accountId: USD }),
    );
    await act(async () => {
      state().updateRule(LocalDateTime.parse('2030-01-01T10:00'), false, 1, IntervalType.MONTH);
      state().updateTitle('Rent');
    });
    expect(state().canSave).toBe(true);
    await act(async () => {
      void state().save();
      void state().save();
    });
    expect(state().closing).toBe(true);
    await settle();
    expect((await rules.findAll()).filter((it) => it.title === 'Rent')).toHaveLength(1);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('double tap on Delete: one back', async () => {
    const [rule] = (await rules.findAll()).filter((it) => it.title === 'Rent');
    const state = await render(EditPlannedScreen({ plannedPaymentRuleId: rule!.id, type: TransactionType.EXPENSE }));
    await act(async () => {
      void state().delete();
      void state().delete();
    });
    await settle();
    expect(await rules.findById(rule!.id)).toBeNull();
    expect(routerStub.calls).toEqual(['back']);
  });
});
