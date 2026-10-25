/**
 * Multi-row writes are atomic: when a later step fails (simulated with a SQLite trigger, like a full disk), the
 * earlier steps are rolled back — no loan without its transaction, no transactions of a deleted planned payment.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb, queryAll } from '@ivy/core/db/database';
import { findAll as findAllAccounts } from '@ivy/features/accounts/data/accounts';
import { LoanRecordType, saveMany as saveLoanRecords } from '@ivy/features/loans/data/loanRecords';
import { LoanType } from '@ivy/features/loans/data/loans';
import { addLoan, removeLoan } from '@ivy/features/loans/logic/loanWrites';
import { IntervalType } from '@ivy/features/planned/data/plannedPaymentRules';
import { deletePlannedRule, savePlannedRule } from '@ivy/features/planned/logic/editPlanned';
import { saveAssociations, saveMany as saveTags } from '@ivy/features/tags/data/tags';
import { deleteTag } from '@ivy/features/tags/logic/tags';
import { TransactionType } from '@ivy/features/transactions/data/transactions';
import { closeInMemoryDatabase } from './db/inMemoryDb';
import { seedWallet, USD_ACCOUNT } from './featureFixtures';

const failOn = (event: string, table: string) =>
  getDb().execSync(
    `CREATE TRIGGER fail_${table} BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT, 'disk I/O error'); END`,
  );
const count = async (table: string) => (await queryAll(`SELECT * FROM ${table}`)).length;

describe('atomic multi-row writes', () => {
  beforeEach(async () => {
    await seedWallet();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    closeInMemoryDatabase();
    vi.restoreAllMocks();
  });

  const newLoan = async () => ({
    name: 'Car loan',
    amount: 1000,
    type: LoanType.BORROW,
    color: 0,
    icon: null,
    account: (await findAllAccounts()).find((it) => it.id === USD_ACCOUNT)!,
    note: null,
    createLoanTransaction: true,
    dateTime: LocalDateTime.of(2026, 1, 1, 10, 0),
  });

  it('a loan and its main transaction are saved together (or not at all)', async () => {
    const transactionsBefore = await count('transactions');
    failOn('INSERT', 'transactions');
    await expect(addLoan(await newLoan())).rejects.toThrow('disk I/O error');
    expect(await count('loans')).toBe(0);
    expect(await count('transactions')).toBe(transactionsBefore);
  });

  it('a loan that fails to save gets no main transaction', async () => {
    const transactionsBefore = await count('transactions');
    failOn('INSERT', 'loans');
    await addLoan(await newLoan());
    expect(await count('transactions')).toBe(transactionsBefore);
  });

  it('removing a loan removes its transactions, its records and the loan together', async () => {
    await addLoan(await newLoan());
    const [loan] = await queryAll<{ id: string }>('SELECT id FROM loans');
    await saveLoanRecords([
      {
        loanId: loan!.id,
        amount: 10,
        note: null,
        dateTime: Instant.now(),
        interest: false,
        accountId: null,
        convertedAmount: null,
        loanRecordType: LoanRecordType.DECREASE,
        isSynced: false,
        isDeleted: false,
        id: '08000000-0000-0000-0000-000000000001',
      },
    ]);
    const loanRow = (await queryAll('SELECT * FROM loans'))[0] as never;
    const { toLoan } = await import('@ivy/features/loans/data/loans');

    failOn('DELETE', 'loans');
    expect(await removeLoan(toLoan(loanRow))).toBe(false);
    expect(await queryAll('SELECT id FROM transactions WHERE loanId = :id', { id: loan!.id })).toHaveLength(1);
    expect(await count('loan_records')).toBe(1);

    getDb().execSync('DROP TRIGGER fail_loans');
    expect(await removeLoan(toLoan(loanRow))).toBe(true);
    expect(await queryAll('SELECT id FROM transactions WHERE loanId = :id', { id: loan!.id })).toEqual([]);
    expect(await count('loans')).toBe(0);
    expect(await count('loan_records')).toBe(0); // no orphan records left in the backups
  });

  it('deleting a planned payment rule removes its planned transactions together', async () => {
    const rule = {
      startDate: Instant.now().plusSeconds(86_400),
      intervalN: 1,
      intervalType: IntervalType.MONTH,
      oneTime: false,
      type: TransactionType.EXPENSE,
      accountId: USD_ACCOUNT,
      amount: 20,
      categoryId: null,
      title: 'Rent',
      description: null,
      isSynced: false,
      isDeleted: false,
      id: '0d000000-0000-0000-0000-000000000001',
    };
    await savePlannedRule(rule);
    const planned = await count('transactions');
    expect(planned).toBeGreaterThan(6);

    failOn('DELETE', 'transactions');
    await expect(deletePlannedRule(rule.id)).rejects.toThrow('disk I/O error');
    expect(await count('planned_payment_rules')).toBe(1);
    getDb().execSync('DROP TRIGGER fail_transactions');

    await deletePlannedRule(rule.id);
    expect(await count('planned_payment_rules')).toBe(0);
    expect(await queryAll('SELECT id FROM transactions WHERE recurringRuleId = :id', { id: rule.id })).toEqual([]);
  });

  it('deleting a tag removes its associations together', async () => {
    const now = Instant.now();
    const tag = '07000000-0000-0000-0000-000000000001';
    await saveTags([
      {
        id: tag,
        name: 't',
        description: null,
        color: 0,
        icon: null,
        orderNum: 0,
        dateTime: now,
        isDeleted: false,
        lastSyncedTime: now,
      },
    ]);
    await saveAssociations([{ tagId: tag, associatedId: 'x', lastSyncedTime: now, isDeleted: false }]);
    failOn('DELETE', 'tags');
    await expect(deleteTag(tag)).rejects.toThrow('disk I/O error');
    expect(await count('tags_association')).toBe(1);
  });
});
