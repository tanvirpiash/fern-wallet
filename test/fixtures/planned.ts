/**
 * Test fixtures for the planned-payment logic tests: rows for the in-memory database and the legacy services the
 * logic reaches through `runLegacy` (built once per test file on the app runtime).
 */
import { Instant } from '@js-joda/core';
import { DeviceTimeProvider } from '@ivy/base/time/impl/DeviceTimeProvider';
import { StandardTimeConverter } from '@ivy/base/time/impl/StandardTimeConverter';
import { initAppRuntime, isAppRuntimeReady } from '@ivy/di/AppRuntime';
import { component } from '@ivy/di/Hilt';
import type { Account } from '@ivy/features/accounts/data/accounts';
import type { Category } from '@ivy/features/categories/data/categories';
import { Theme, type Settings } from '@ivy/features/settings/data/settings';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { PlannedPaymentsGenerator } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsGenerator';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import { IntervalType, TransactionType, type PlannedPaymentRule } from '@ivy/features/planned/data/plannedPaymentRules';

export const time = new StandardTimeConverter(new DeviceTimeProvider());

export async function legacyRuntime(): Promise<void> {
  if (!isAppRuntimeReady()) {
    await initAppRuntime(component(PlannedPaymentsLogic, PlannedPaymentsGenerator, CategoryCreator, AccountCreator));
  }
}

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
