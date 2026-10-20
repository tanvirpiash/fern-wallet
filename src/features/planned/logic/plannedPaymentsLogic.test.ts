/**
 * Equivalence of the planned-payment functions with Kotlin `PlannedPaymentsLogic` / `PlannedPaymentsGenerator` (old
 * units through the real app runtime): each runs on an identical copy of the data set, then the returned values and
 * every table row are compared exactly (same "now", same generated ids).
 */
import * as Effect from 'effect/Effect';
import { Instant, ZoneOffset } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, plannedAndLoans, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, type TableDump } from '../../../../test/tableDump';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { runLegacy } from '@ivy/core/legacy';
import { resetClock, setClock } from '@ivy/core/time/clock';
import type { FromToTimeRange } from '@ivy/core/time/period';
import { fromLegacyTransaction, toLegacyTransaction } from '@ivy/data/repository/tableModels';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import * as transactions from '@ivy/features/transactions/data/transactions';
import { PlannedPaymentsGenerator } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsGenerator';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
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

const oldLogic = <A>(f: (logic: PlannedPaymentsLogic) => Effect.Effect<A>): Promise<A> =>
  runLegacy(PlannedPaymentsLogic.Tag.use(f));

interface Run<T> {
  readonly value?: T;
  readonly error?: string;
  readonly tables: TableDump;
}

/** Seeds `set`, runs `f` (ids from 1), returns its result and the tables after it. */
async function runOn<T>(set: DataSet, f: () => Promise<T>): Promise<Run<T>> {
  await seed(set);
  resetUuids();
  try {
    const value = await f();
    return { value, tables: await dumpTables() };
  } catch (e) {
    return { error: String(e), tables: await dumpTables() };
  }
}

const days = (n: number) => NOW.plusSeconds(n * 86_400);
const RANGES: readonly FromToTimeRange[] = [
  { from: days(-30), to: days(30) },
  { from: null, to: null },
  { from: days(1), to: days(60) },
  { from: days(-60), to: days(-1) },
  { from: days(-1), to: null },
  { from: null, to: days(2) },
];

/** The legacy transactions the screens hold (repository rows as the legacy model) and their table form. */
async function plannedCandidates(): Promise<LegacyTransaction[]> {
  return (await transactions.findAll())
    .filter((it) => Number.isFinite(it.amount) && Number.isFinite(it.toAmount ?? 0)) // the legacy BigDecimal throws
    .map((it) => toLegacyTransaction(it));
}

describe('planned payments (PlannedPaymentsLogic / PlannedPaymentsGenerator)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
    setClock({ now: NOW, zone: ZoneOffset.ofHours(3) });
  });
  afterAll(() => {
    resetClock();
    closeInMemoryDatabase();
  });

  describe.each(SETS)('$name', (set) => {
    it('totals: one-time / recurring income and expenses, planned amount of ranges', async () => {
      await seed(set);
      const settled = <T>(p: Promise<T>) =>
        p.then(
          (value) => ({ value }),
          () => ({ error: true }),
        );
      expect(await settled(oneTimeIncome())).toEqual(await settled(oldLogic((it) => it.oneTimeIncome())));
      expect(await settled(oneTimeExpenses())).toEqual(await settled(oldLogic((it) => it.oneTimeExpenses())));
      expect(await settled(recurringIncome())).toEqual(await settled(oldLogic((it) => it.recurringIncome())));
      expect(await settled(recurringExpenses())).toEqual(await settled(oldLogic((it) => it.recurringExpenses())));
      for (const range of RANGES) {
        expect(await settled(plannedPaymentsAmountFor(range))).toEqual(
          await settled(oldLogic((it) => it.plannedPaymentsAmountFor(range))),
        );
      }
    });

    it('pay / skip one planned transaction (every row; non-planned ones are left alone)', async () => {
      await seed(set);
      const candidates = await plannedCandidates();
      const seeded = await dumpTables();
      let changed = 0;
      for (const skip of [false, true]) {
        for (const legacy of candidates) {
          const before = await runOn(set, async () => {
            let paid: LegacyTransaction | null = null;
            await oldLogic((it) =>
              it.payOrGetLegacy(legacy, undefined, skip, (p) =>
                Effect.sync(() => {
                  paid = p;
                }),
              ),
            );
            return paid != null ? fromLegacyTransaction(paid) : null;
          });
          const after = await runOn(set, () => payOrGet(fromLegacyTransaction(legacy), skip));
          expect(after, `${legacy.id} skip=${skip}`).toEqual(before);
          if (JSON.stringify(after.tables) !== JSON.stringify(seeded)) changed++;
        }
      }
      expect(changed > 0).toBe(candidates.some((it) => it.dueDate != null && it.dateTime == null));
    });

    it('skip all (a list with planned and settled transactions)', async () => {
      await seed(set);
      const candidates = await plannedCandidates();
      const before = await runOn(set, () =>
        oldLogic((it) => it.payOrGetLegacy(candidates, undefined, true, () => Effect.void)),
      );
      const after = await runOn(set, () => skipPlannedPayments(candidates.map(fromLegacyTransaction)));
      expect(after).toEqual(before);
    });
  });

  it('generate: every rule of the planned data set (old rules without an interval throw)', async () => {
    await seed(SET);
    const all = [...SET.plannedRules!, ...(await rules.findAll())];
    let throwing = 0;
    let generated = 0;
    for (const rule of all) {
      const before = await runOn(SET, () => runLegacy(PlannedPaymentsGenerator.Tag.use((it) => it.generate(rule))));
      const after = await runOn(SET, () => generatePlannedPayments(rule));
      expect(after.error != null, rule.id).toBe(before.error != null);
      if (before.error == null) {
        expect(after, rule.id).toEqual(before);
        generated += after.tables.transactions!.filter((it) => it.includes('"id":"00000000-')).length;
      } else {
        throwing++;
        // NOTE(port): the new generator writes in one database transaction: a failure leaves the tables unchanged
        await seed(SET);
        expect(after.tables, rule.id).toEqual(await dumpTables());
      }
    }
    expect(throwing).toBeGreaterThan(0);
    expect(generated).toBeGreaterThan(100);
  });

  it('generate: a recurring rule after N happened transactions skips N slots; a one-time rule with one keeps it', async () => {
    const happened = (id: string, ruleId: string) => ({
      ...SET.transactions[0]!,
      id,
      recurringRuleId: ruleId,
      categoryId: null,
    });
    const set: DataSet = { ...SET, transactions: [...SET.transactions, happened('h1', 'r1'), happened('h2', 'o1')] };
    for (const id of ['r1', 'r2', 'r3', 'r4', 'o1', 'o2']) {
      const rule = set.plannedRules!.find((it) => it.id === id)!;
      const before = await runOn(set, () => runLegacy(PlannedPaymentsGenerator.Tag.use((it) => it.generate(rule))));
      const after = await runOn(set, () => generatePlannedPayments(rule));
      expect(after, id).toEqual(before);
    }
  });
});
