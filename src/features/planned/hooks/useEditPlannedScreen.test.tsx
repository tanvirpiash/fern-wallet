/** Edit planned payment: Save / Delete close the screen once (double tap); back with unsaved changes asks first. */
import { QueryClientProvider } from '@tanstack/react-query';
import { LocalDateTime } from '@js-joda/core';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { account } from '../../../../test/featureFixtures';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { routerStub } from '../../../../test/stubs/expo-router';
import { backHandlerStub } from '../../../../test/stubs/react-native';
import { connectQueryInvalidation, queryClient } from '@fern/core/query';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as settings from '@fern/features/settings/data/settings';
import * as rules from '@fern/features/planned/data/plannedPaymentRules';
import { IntervalType, TransactionType } from '@fern/features/planned/data/plannedPaymentRules';
import { EditPlannedScreen } from '@fern/navigation/Screens';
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

  it('back on an untouched new payment closes right away (hardware back and the close button)', async () => {
    const state = await render(EditPlannedScreen({ plannedPaymentRuleId: null, type: TransactionType.EXPENSE }));
    expect(state().unsavedChanges).toBe(false);
    expect(backHandlerStub.press()).toBe(false); // not handled: Expo Router pops the screen
    await act(async () => state().close());
    expect(state().discardDialogVisible).toBe(false);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('back on a changed new payment asks "Discard changes?": Keep editing stays, Discard closes without saving', async () => {
    const before = (await rules.findAll()).length;
    const state = await render(EditPlannedScreen({ plannedPaymentRuleId: null, type: TransactionType.EXPENSE }));
    // a change undone is no change
    await act(async () => state().updateTitle('Gym'));
    await act(async () => state().updateTitle('  '));
    expect(state().unsavedChanges).toBe(false);

    await act(async () => state().updateAmount(30));
    expect(state().unsavedChanges).toBe(true);
    let handled = false;
    await act(async () => {
      handled = backHandlerStub.press();
    });
    expect(handled).toBe(true);
    expect(state().discardDialogVisible).toBe(true);
    await act(async () => state().keepEditing());
    expect(state().discardDialogVisible).toBe(false);
    expect(state().amount).toBe(30);
    expect(routerStub.calls).toEqual([]);

    await act(async () => state().close());
    expect(state().discardDialogVisible).toBe(true);
    await act(async () => {
      state().discard();
      state().discard();
    });
    expect(routerStub.calls).toEqual(['back']);
    expect(await rules.findAll()).toHaveLength(before);
  });

  it('values handed over from Edit transaction ("add planned date") count as changes', async () => {
    const state = await render(
      EditPlannedScreen({ plannedPaymentRuleId: null, type: TransactionType.EXPENSE, amount: 12, accountId: USD }),
    );
    expect(state().unsavedChanges).toBe(true);
    await act(async () => state().close());
    expect(state().discardDialogVisible).toBe(true);
    expect(routerStub.calls).toEqual([]);
  });

  it('edit mode: changes stay in the form until Save (explicit save); Discard leaves the stored rule as it was', async () => {
    const state0 = await render(
      EditPlannedScreen({ plannedPaymentRuleId: null, type: TransactionType.EXPENSE, amount: 20, accountId: USD }),
    );
    await act(async () => {
      state0().updateRule(LocalDateTime.parse('2030-02-01T10:00'), false, 1, IntervalType.MONTH);
      state0().updateTitle('Phone');
    });
    await act(async () => state0().save());
    await settle();
    const [rule] = (await rules.findAll()).filter((it) => it.title === 'Phone');
    await act(async () => renderer?.unmount());
    routerStub.reset();
    routerStub.stack = ['/main', '/planned-payments', '/edit-planned'];

    let state = await render(EditPlannedScreen({ plannedPaymentRuleId: rule!.id, type: TransactionType.EXPENSE }));
    expect(state().unsavedChanges).toBe(false);
    expect(state().saveEnabled).toBe(false); // nothing to save
    expect(backHandlerStub.press()).toBe(false);

    await act(async () => {
      state().updateTitle('Phone bill');
      state().updateAmount(25);
      state().updateRule(LocalDateTime.parse('2030-03-01T10:00'), true, null, null);
    });
    await settle();
    expect(state().unsavedChanges).toBe(true);
    expect(state().saveEnabled).toBe(true);
    expect(await rules.findById(rule!.id)).toEqual(rule); // not stored yet
    await act(async () => {
      backHandlerStub.press();
    });
    expect(state().discardDialogVisible).toBe(true);
    await act(async () => state().discard());
    expect(routerStub.calls).toEqual(['back']);
    expect(await rules.findById(rule!.id)).toEqual(rule);

    // again, saved this time: all changes at once, then closed
    await act(async () => renderer?.unmount());
    routerStub.reset();
    routerStub.stack = ['/main', '/planned-payments', '/edit-planned'];
    state = await render(EditPlannedScreen({ plannedPaymentRuleId: rule!.id, type: TransactionType.EXPENSE }));
    await act(async () => {
      state().updateTitle('Phone bill');
      state().updateAmount(25);
    });
    await act(async () => state().save());
    await settle();
    expect(await rules.findById(rule!.id)).toMatchObject({ title: 'Phone bill', amount: 25 });
    expect(routerStub.calls).toEqual(['back']);
  });

  it('edit mode: an invalid change (amount 0) cannot be saved; back asks first', async () => {
    const [rule] = (await rules.findAll()).filter((it) => it.title === 'Phone bill');
    const state = await render(EditPlannedScreen({ plannedPaymentRuleId: rule!.id, type: TransactionType.EXPENSE }));
    await act(async () => state().updateAmount(0));
    expect(state().saveEnabled).toBe(false);
    await act(async () => state().save());
    await settle();
    expect(routerStub.calls).toEqual([]);
    await act(async () => {
      backHandlerStub.press();
    });
    expect(state().discardDialogVisible).toBe(true);
    await act(async () => state().discard());
    expect(routerStub.calls).toEqual(['back']);
    expect((await rules.findById(rule!.id))?.amount).toBe(25);
  });
});
