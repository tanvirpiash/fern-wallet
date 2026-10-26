/**
 * Skipped planned payments stay skipped: a skipped occurrence of a recurring rule is kept as a deleted row
 * (`isDeleted = 1`, existing column) so regenerating the rule (edit / save) doesn't bring it back; it is invisible
 * everywhere else, survives a backup round trip, and goes with the rule when the rule is deleted.
 */
import { LocalDateTime, ZoneId } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryAll } from '@fern/core/db/database';
import { resetClock, setClock } from '@fern/core/time/clock';
import { generateBackupJson, importBackupJson } from '@fern/features/backup/logic/backup';
import { IntervalType, type PlannedPaymentRule } from '@fern/features/planned/data/plannedPaymentRules';
import { deletePlannedRule, savePlannedRule } from '@fern/features/planned/logic/editPlanned';
import { payOrGet, skipPlannedPayments } from '@fern/features/planned/logic/plannedPayments';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { findTransactionsByIds } from '@fern/features/transactions/logic/transactionRules';
import { EXISTING_ACCOUNT, freshWallet } from './csvImportFixture';
import { closeInMemoryDatabase } from './db/inMemoryDb';

const DHAKA = ZoneId.of('Asia/Dhaka');
const RULE_ID = '0b000000-0000-4000-8000-0000000000aa';

const rule = (p: Partial<PlannedPaymentRule> = {}): PlannedPaymentRule => ({
  startDate: LocalDateTime.of(2024, 1, 10, 12, 0).atZone(DHAKA).toInstant(),
  intervalN: 1,
  intervalType: IntervalType.MONTH,
  oneTime: false,
  type: TransactionType.EXPENSE,
  accountId: EXISTING_ACCOUNT,
  amount: 5,
  categoryId: null,
  title: 'rent',
  description: null,
  isSynced: false,
  isDeleted: false,
  id: RULE_ID,
  ...p,
});

const day = (t: transactions.Transaction): string =>
  (t.dueDate ?? t.paidForDateTime)!.atZone(DHAKA).toLocalDate().toString();

/** The visible planned (unpaid) due days of the rule. */
async function plannedDays(): Promise<string[]> {
  return (await transactions.findAll())
    .filter((it) => it.recurringRuleId === RULE_ID && it.dateTime == null)
    .map(day)
    .sort();
}

async function plannedOn(date: string): Promise<transactions.Transaction> {
  const found = (await transactions.findAll()).find((it) => it.dueDate != null && day(it) === date);
  if (found == null) throw new Error(`no planned payment on ${date}`);
  return found;
}

beforeEach(async () => {
  await freshWallet();
  setClock({ now: LocalDateTime.of(2024, 1, 5, 12, 0).atZone(DHAKA).toInstant(), zone: DHAKA });
});
afterEach(() => {
  closeInMemoryDatabase();
  resetClock();
  vi.restoreAllMocks();
});

describe('skipped planned payments', () => {
  it('a skipped occurrence does not come back when the rule is saved again', async () => {
    await savePlannedRule(rule());
    expect((await plannedDays()).slice(0, 3)).toEqual(['2024-01-10', '2024-02-10', '2024-03-10']);

    await payOrGet(await plannedOn('2024-01-10'), true);
    expect((await plannedDays()).slice(0, 2)).toEqual(['2024-02-10', '2024-03-10']);

    await savePlannedRule(rule({ title: 'rent (edited)' }));
    expect((await plannedDays()).slice(0, 2)).toEqual(['2024-02-10', '2024-03-10']);
    expect(await plannedDays()).toHaveLength(36 - 1);
  });

  it('skipping or paying out of order keeps the earlier unpaid occurrences in place', async () => {
    await savePlannedRule(rule());
    await skipPlannedPayments([await plannedOn('2024-03-10')]);
    await payOrGet(await plannedOn('2024-05-10'));
    await savePlannedRule(rule());
    const days = await plannedDays();
    expect(days.slice(0, 4)).toEqual(['2024-01-10', '2024-02-10', '2024-04-10', '2024-06-10']);
    expect(days).not.toContain('2024-03-10');
    expect(days).not.toContain('2024-05-10');
  });

  it('is invisible: not in the lists, the due reads or a tag / id read', async () => {
    await savePlannedRule(rule());
    const skipped = await plannedOn('2024-01-10');
    await payOrGet(skipped, true);
    expect((await transactions.findAll()).map((it) => it.id)).not.toContain(skipped.id);
    const due = await transactions.findAllDueToBetween(
      skipped.dueDate!.minusSeconds(1),
      skipped.dueDate!.plusSeconds(1),
    );
    expect(due).toEqual([]);
    expect(await findTransactionsByIds([skipped.id])).toEqual([]);
    // the row is kept, deleted
    const rows = await queryAll<{ isDeleted: number }>('SELECT isDeleted FROM transactions WHERE id = :id', {
      id: skipped.id,
    });
    expect(rows).toEqual([{ isDeleted: 1 }]);
  });

  it('survives a backup round trip (exported as deleted, imported hidden) and stays skipped', async () => {
    await savePlannedRule(rule());
    await payOrGet(await plannedOn('2024-01-10'), true);
    const json = await generateBackupJson();
    closeInMemoryDatabase();
    await freshWallet();
    await importBackupJson(json);
    expect((await plannedDays())[0]).toBe('2024-02-10');
    await savePlannedRule(rule());
    expect((await plannedDays())[0]).toBe('2024-02-10');
  });

  it('deleting the rule removes its skipped rows too; a one-time rule or a plain planned payment is deleted', async () => {
    await savePlannedRule(rule());
    await payOrGet(await plannedOn('2024-01-10'), true);
    await deletePlannedRule(RULE_ID);
    expect(await queryAll('SELECT id FROM transactions WHERE recurringRuleId = :id', { id: RULE_ID })).toEqual([]);

    await savePlannedRule(rule({ oneTime: true }));
    await payOrGet(await plannedOn('2024-01-10'), true);
    expect(await queryAll('SELECT id FROM transactions')).toEqual([]);
  });
});
