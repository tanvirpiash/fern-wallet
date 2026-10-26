/**
 * The account screen's delete flow (user decision 2026-10-25): an account with loans first asks which account the
 * loans move to (same currency first; another currency is allowed with a note), then the usual confirmation (type the
 * name), then deletes — moving the loans in the same database transaction. Without another account it can't go on.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { LocalDateTime } from '@js-joda/core';
import { routerStub } from '../../../../test/stubs/expo-router';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryAll } from '@fern/core/db/database';
import { queryClient } from '@fern/core/query';
import { deleteById as deleteAccountRow, saveMany as saveAccounts } from '@fern/features/accounts/data/accounts';
import { LoanType, saveMany as saveLoans } from '@fern/features/loans/data/loans';
import { account, EUR_ACCOUNT, seedWallet, USD_ACCOUNT } from '../../../../test/featureFixtures';
import { closeInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import type { TransactionsTarget } from '../logic/loadTransactionsScreen';
import { useTransactionsScreen } from './useTransactionsScreen';

/** Holds `loanMoveOptions` until opened (the loan count still loading when Delete is tapped). */
const loanCountGate = vi.hoisted(() => {
  let open: () => void = () => undefined;
  const state = { promise: Promise.resolve() as Promise<void> };
  return {
    state,
    close(): void {
      state.promise = new Promise<void>((resolve) => (open = resolve));
    },
    open: (): void => open(),
  };
});
vi.mock('../logic/transactionsActions', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../logic/transactionsActions')>();
  return {
    ...actual,
    loanMoveOptions: async (accountId: string) => {
      await loanCountGate.state.promise;
      return actual.loanMoveOptions(accountId);
    },
  };
});

type Screen = ReturnType<typeof useTransactionsScreen>;

const GONE = '0a000000-0000-0000-0000-0000000000ff';
const LOAN = '09000000-0000-0000-0000-000000000001';

let renderer: ReactTestRenderer | null = null;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const target = (accountId: string): TransactionsTarget => ({
  accountId,
  categoryId: null,
  unspecifiedCategory: null,
  accountIdFilterList: [],
  transactions: [],
});

async function render(accountId: string, waitForLoans = true): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  const screenTarget = target(accountId);
  function Probe({ onRender }: { onRender: (state: Screen) => void }): null {
    onRender(useTransactionsScreen(screenTarget));
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(state) => (latest = state)} />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() => expect(latest.account).not.toBeNull());
  if (waitForLoans) await vi.waitFor(() => expect(latest.loanMove).not.toBeNull());
  return { current: () => latest };
}

async function seedLoan(): Promise<void> {
  await saveAccounts([{ ...account(GONE, 'USD', 5), name: 'Gone' }]);
  await saveLoans([
    {
      name: 'Car',
      amount: 500,
      type: LoanType.BORROW,
      color: 0,
      icon: null,
      orderNum: 0,
      accountId: GONE,
      note: null,
      isSynced: false,
      isDeleted: false,
      dateTime: LocalDateTime.of(2026, 1, 1, 10, 0),
      id: LOAN,
    },
  ]);
}

async function confirmByName(screen: { current: () => Screen }): Promise<void> {
  expect(screen.current().deleteVisible).toBe(true);
  await act(async () => screen.current().showConfirmName());
  await act(async () => screen.current().setConfirmText('Gone'));
  await act(async () => screen.current().delete());
}

describe('useTransactionsScreen: deleting an account with loans', () => {
  beforeEach(async () => {
    loanCountGate.state.promise = Promise.resolve();
    routerStub.reset();
    queryClient.clear();
    await seedWallet();
    await seedLoan();
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it('asks where the loans move (same currency first), then confirms, then deletes and moves them', async () => {
    const screen = await render(GONE);
    await act(async () => screen.current().showDelete());
    expect(screen.current().moveLoansVisible).toBe(true);
    expect(screen.current().deleteVisible).toBe(false);
    expect(screen.current().loanMove?.loanCount).toBe(1);
    expect(screen.current().loanMove?.accounts.map((it) => it.id)).toEqual([USD_ACCOUNT, EUR_ACCOUNT]);

    // nothing picked: can't go on
    expect(screen.current().moveLoansTo).toBeNull();
    await act(async () => screen.current().continueToDelete());
    expect(screen.current().deleteVisible).toBe(false);

    await act(async () => screen.current().setMoveLoansTo(screen.current().loanMove!.accounts[0]!));
    expect(screen.current().moveLoansOtherCurrency).toBe(false);
    await act(async () => screen.current().continueToDelete());
    expect(screen.current().moveLoansVisible).toBe(false);
    await confirmByName(screen);

    expect(await queryAll('SELECT id FROM accounts WHERE id = :id', { id: GONE })).toEqual([]);
    expect(await queryAll('SELECT accountId FROM loans')).toEqual([{ accountId: USD_ACCOUNT }]);
    expect(routerStub.calls).toEqual(['back']);
  });

  it('another currency is allowed (with the note); closing the flow forgets the pick', async () => {
    const screen = await render(GONE);
    await act(async () => screen.current().showDelete());
    await act(async () => screen.current().setMoveLoansTo(screen.current().loanMove!.accounts[1]!));
    expect(screen.current().moveLoansOtherCurrency).toBe(true);

    await act(async () => screen.current().closeDelete());
    expect(screen.current().moveLoansVisible).toBe(false);
    expect(screen.current().moveLoansTo).toBeNull();

    await act(async () => screen.current().showDelete());
    await act(async () => screen.current().setMoveLoansTo(screen.current().loanMove!.accounts[1]!));
    await act(async () => screen.current().continueToDelete());
    await confirmByName(screen);
    expect(await queryAll('SELECT accountId FROM loans')).toEqual([{ accountId: EUR_ACCOUNT }]);
  });

  it('without another account the loans have nowhere to go: no account to pick, delete stays blocked', async () => {
    await deleteAccountRow(USD_ACCOUNT);
    await deleteAccountRow(EUR_ACCOUNT);
    const screen = await render(GONE);
    await act(async () => screen.current().showDelete());
    expect(screen.current().moveLoansVisible).toBe(true);
    expect(screen.current().loanMove?.accounts).toEqual([]);
    await act(async () => screen.current().continueToDelete());
    expect(screen.current().deleteVisible).toBe(false);
    expect(await queryAll('SELECT id FROM accounts')).toEqual([{ id: GONE }]);
  });

  it('Delete tapped while the loan count is still loading waits for it, then asks where the loans move', async () => {
    loanCountGate.close();
    const screen = await render(GONE, false);
    expect(screen.current().loanMove).toBeNull();
    let tapped!: Promise<void>;
    await act(async () => {
      tapped = screen.current().showDelete();
    });
    // nothing shown yet, and nothing lost: the tap is still waiting
    expect(screen.current().moveLoansVisible).toBe(false);
    expect(screen.current().deleteVisible).toBe(false);
    await act(async () => {
      loanCountGate.open();
      await tapped;
    });
    expect(screen.current().moveLoansVisible).toBe(true);
    expect(screen.current().deleteVisible).toBe(false);
    expect(screen.current().loanMove?.loanCount).toBe(1);
  });

  it('… and without loans goes on to the confirmation', async () => {
    loanCountGate.close();
    const screen = await render(USD_ACCOUNT, false);
    let tapped!: Promise<void>;
    await act(async () => {
      tapped = screen.current().showDelete();
    });
    expect(screen.current().deleteVisible).toBe(false);
    await act(async () => {
      loanCountGate.open();
      await tapped;
    });
    expect(screen.current().deleteVisible).toBe(true);
    expect(screen.current().moveLoansVisible).toBe(false);
  });

  it('an account without loans goes straight to the confirmation', async () => {
    const screen = await render(USD_ACCOUNT);
    expect(screen.current().loanMove?.loanCount).toBe(0);
    await act(async () => screen.current().showDelete());
    expect(screen.current().moveLoansVisible).toBe(false);
    expect(screen.current().deleteVisible).toBe(true);
  });
});
