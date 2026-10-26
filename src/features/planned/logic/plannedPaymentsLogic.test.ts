/**
 * Characterization of the planned-payment functions (Kotlin `PlannedPaymentsLogic` / `PlannedPaymentsGenerator`):
 * totals, the planned amount of ranges, pay / skip of every row, "skip all", and the generated transactions of every
 * rule — returned values and the table rows each call adds / removes (pinned "now", sequential ids).
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file ran the old units (real app runtime) and the new
 * functions on identical copies of the same 5 data sets and compared values and every table row exactly — all
 * equal, except the one intended difference noted below; the snapshots were recorded from the unchanged new
 * functions right after.
 *
 * Snapshot change 2026-10-25 (user decision "missing exchange rate"): an amount whose currency has no exchange rate
 * (or whose code is written differently from the stored rate's) is left out of the totals instead of counted 1:1.
 */
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { DATA_SETS, plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, tableChanges } from '../../../../test/tableDump';
import { resetClock, setClock } from '@fern/core/time/clock';
import type { FromToTimeRange } from '@fern/core/time/period';
import * as transactions from '@fern/features/transactions/data/transactions';
import * as rules from '../data/plannedPaymentRules';
import {
  oneTimeExpenses,
  oneTimeIncome,
  payOrGet,
  plannedPaymentsAmountFor,
  recurringExpenses,
  recurringIncome,
  skipPlannedPayments,
} from './plannedPayments';
import { generatePlannedPayments } from './plannedPaymentsGenerator';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const NOW = Instant.parse('2022-05-20T12:00:00Z');
const SET = plannedAndLoans(NOW);
const SETS: readonly DataSet[] = [...DATA_SETS, SET];

/** Seeds `set`, runs `f` (ids from 1): its result (or error) and the rows it added / removed. */
async function runOn<T>(set: DataSet, f: () => Promise<T>) {
  await seed(set);
  const before = await dumpTables();
  resetUuids();
  const result = await f().then(
    (value) => ({ value }),
    (e: unknown) => ({ error: String(e) }),
  );
  return { ...result, changes: tableChanges(before, await dumpTables()) };
}

const settled = <T>(p: Promise<T>) => p.then(String, (e: unknown) => `error: ${String(e)}`);

const days = (n: number) => NOW.plusSeconds(n * 86_400);
const RANGES: readonly FromToTimeRange[] = [
  { from: days(-30), to: days(30) },
  { from: null, to: null },
  { from: days(1), to: days(60) },
  { from: days(-60), to: days(-1) },
  { from: days(-1), to: null },
  { from: null, to: days(2) },
];

/** A generator run: the removed rows, the first / last added rows in full, every added row's due date. */
function summary(run: Awaited<ReturnType<typeof runOn>>) {
  const added = run.changes.transactions?.added ?? [];
  const byDue = [...added].sort(
    (a, b) => (JSON.parse(a) as { dueDate: number }).dueDate - (JSON.parse(b) as { dueDate: number }).dueDate,
  );
  return {
    error: 'error' in run ? run.error : undefined,
    removed: run.changes.transactions?.removed ?? [],
    added: added.length,
    first: byDue.slice(0, 2),
    last: byDue.slice(-1),
    dueDates: byDue.map((it) => new Date((JSON.parse(it) as { dueDate: number }).dueDate).toISOString()).join(' '),
    otherTables: Object.keys(run.changes).filter((it) => it !== 'transactions'),
  };
}

/** The table rows the screens pass (an infinite amount can't be in the legacy model the screens hold). */
async function candidates() {
  return (await transactions.findAll()).filter((it) => Number.isFinite(it.amount) && Number.isFinite(it.toAmount ?? 0));
}

describe('planned payments (Kotlin PlannedPaymentsLogic / PlannedPaymentsGenerator)', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  describe.each(SETS)('$name', (set) => {
    it('totals: one-time / recurring income and expenses, planned amount of ranges', async () => {
      await seed(set);
      expect({
        oneTimeIncome: await settled(oneTimeIncome()),
        oneTimeExpenses: await settled(oneTimeExpenses()),
        recurringIncome: await settled(recurringIncome()),
        recurringExpenses: await settled(recurringExpenses()),
        plannedPaymentsAmountFor: await Promise.all(RANGES.map((range) => settled(plannedPaymentsAmountFor(range)))),
      }).toMatchSnapshot();
    });

    it('pay / skip one planned transaction (every row; non-planned ones are left alone)', async () => {
      await seed(set);
      const results: Record<string, unknown> = {};
      for (const skip of [false, true]) {
        for (const t of await candidates()) {
          const run = await runOn(set, () => payOrGet(t, skip));
          if (Object.keys(run.changes).length > 0 || ('value' in run && run.value != null)) {
            results[`${t.id} skip=${skip}`] = run;
          } else {
            expect(run).toEqual({ value: null, changes: {} });
          }
        }
      }
      expect(results).toMatchSnapshot();
    });

    it('skip all (a list with planned and settled transactions)', async () => {
      await seed(set);
      const list = await candidates();
      expect(await runOn(set, () => skipPlannedPayments(list))).toMatchSnapshot();
    });
  });

  it('generate: every rule of the planned data set (old rules without an interval throw)', async () => {
    await seed(SET);
    const all = [...SET.plannedRules!, ...(await rules.findAll())];
    const results: Record<string, unknown> = {};
    for (const [index, rule] of all.entries()) {
      const run = await runOn(SET, () => generatePlannedPayments(rule));
      if ('error' in run) {
        // NOTE(port): one database transaction — a failure leaves the tables unchanged (Kotlin kept the deletion of
        // the planned transactions and the first generated one)
        expect(run.changes, rule.id).toEqual({});
      }
      results[`${index} ${rule.id}`] = summary(run);
    }
    expect(results).toMatchSnapshot();
  });

  it('generate: a recurring rule after N happened transactions skips N slots; a one-time rule with one keeps it', async () => {
    const happened = (id: string, ruleId: string) => ({
      ...SET.transactions[0]!,
      id,
      recurringRuleId: ruleId,
      categoryId: null,
    });
    const set: DataSet = { ...SET, transactions: [...SET.transactions, happened('h1', 'r1'), happened('h2', 'o1')] };
    const results: Record<string, unknown> = {};
    for (const id of ['r1', 'o1']) {
      const rule = set.plannedRules!.find((it) => it.id === id)!;
      results[id] = summary(await runOn(set, () => generatePlannedPayments(rule)));
    }
    expect(results).toMatchSnapshot();
  });
});
