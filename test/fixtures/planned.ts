/** Test fixtures for the planned-payment logic tests: rows for the in-memory database. */
import { Instant } from '@js-joda/core';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { Category } from '@fern/features/categories/data/categories';
import { Theme, type Settings } from '@fern/features/settings/data/settings';
import {
  IntervalType,
  TransactionType,
  type PlannedPaymentRule,
} from '@fern/features/planned/data/plannedPaymentRules';

export const settingsRow = (currency = 'USD'): Settings => ({
  theme: Theme.AUTO,
  currency,
  bufferAmount: 0,
  name: '',
  isSynced: false,
  isDeleted: false,
  id: 'settings',
});

export const account = (overrides: Partial<Account> = {}): Account => ({
  name: 'Cash',
  currency: null,
  color: 0,
  icon: null,
  orderNum: 0,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
  id: 'acc',
  ...overrides,
});

export const category = (overrides: Partial<Category> = {}): Category => ({
  name: 'Food',
  color: 1,
  icon: 'food',
  orderNum: 0,
  isSynced: false,
  isDeleted: false,
  id: 'cat',
  ...overrides,
});

export const rule = (overrides: Partial<PlannedPaymentRule> = {}): PlannedPaymentRule => ({
  startDate: Instant.parse('2026-01-15T10:00:00Z'),
  intervalN: 1,
  intervalType: IntervalType.MONTH,
  oneTime: false,
  type: TransactionType.EXPENSE,
  accountId: 'acc',
  amount: 10,
  categoryId: null,
  title: null,
  description: null,
  isSynced: true,
  isDeleted: false,
  id: 'rule',
  ...overrides,
});
