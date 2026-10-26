/**
 * Create / edit a planned payment rule (Kotlin `EditPlannedViewModel`): load the rule into a form, validate, save
 * (and regenerate its planned transactions), delete. Plus the create-flow focus helpers of Kotlin
 * `EditPlannedScreen` / `RecurringRule`.
 *
 * Generating the rule's transactions: `plannedPaymentsGenerator`; creating accounts / categories: the shared
 * `accountCreator` / `categoryCreator`.
 */
import * as Crypto from 'expo-crypto';
import { transaction } from '@fern/core/db/database';
import type { LocalDateTime } from '@js-joda/core';
import { toLocalDateTime, toUTC } from '@fern/core/time/clock';
import * as accounts from '@fern/features/accounts/data/accounts';
import { findCategory, type Category } from '@fern/features/categories/logic/categories';
import * as transactions from '@fern/features/transactions/data/transactions';
import type { EditPlannedScreen } from '@fern/navigation/Screens';
import {
  createAccount as createNewAccount,
  type CreateAccountData,
} from '@fern/features/accounts/logic/accountCreator';
import {
  createCategory as createNewCategory,
  editCategory as saveEditedCategory,
  type CreateCategoryData,
} from '@fern/features/categories/logic/categoryCreator';
import * as rules from '../data/plannedPaymentRules';
import { generatePlannedPayments } from './plannedPaymentsGenerator';
import { IntervalType, TransactionType, type PlannedPaymentRule } from '../data/plannedPaymentRules';

/** What the edit screen shows and edits; `rule` is the loaded / new rule (`id`, `isDeleted`). */
export interface PlannedForm {
  readonly rule: PlannedPaymentRule;
  readonly type: TransactionType;
  readonly startDate: LocalDateTime | null;
  readonly intervalN: number | null;
  readonly intervalType: IntervalType | null;
  readonly oneTime: boolean;
  /** the title as loaded (resets the title field) */
  readonly initialTitle: string | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly account: accounts.Account | null;
  readonly category: Category | null;
  readonly amount: number;
}

/**
 * Kotlin `start(screen)` + `display(rule)`: the screen's rule, or a new one prefilled from the screen arguments
 * (account: the screen's, else the first one). Throws when the rule or its account doesn't exist (Kotlin `!!`).
 */
export async function loadPlannedForm(
  screen: EditPlannedScreen,
  accountList: readonly accounts.Account[],
): Promise<PlannedForm> {
  const ruleId = screen.plannedPaymentRuleId;
  let rule: PlannedPaymentRule | null = null;
  if (ruleId != null) {
    rule = await rules.findById(ruleId);
    if (rule == null) throw new Error(`Planned payment rule ${ruleId} not found`);
  }
  rule ??= {
    startDate: null,
    intervalN: null,
    intervalType: null,
    oneTime: false,
    type: screen.type,
    amount: screen.amount ?? 0.0,
    accountId: screen.accountId ?? accountList[0]!.id,
    categoryId: screen.categoryId,
    title: screen.title,
    description: screen.description,
    isSynced: false,
    isDeleted: false,
    id: Crypto.randomUUID(),
  };

  const account = await accounts.findById(rule.accountId);
  if (account == null) throw new Error(`Account ${rule.accountId} not found`);
  const category = rule.categoryId != null ? await findCategory(rule.categoryId) : null;
  return {
    rule,
    type: rule.type,
    startDate: rule.startDate != null ? toLocalDateTime(rule.startDate) : null,
    intervalN: rule.intervalN,
    intervalType: rule.intervalType,
    oneTime: rule.oneTime,
    initialTitle: rule.title,
    title: rule.title,
    description: rule.description,
    account,
    category,
    amount: rule.amount,
  };
}

/** Kotlin `validate()`: Save is a silent no-op unless this passes. */
export function validatePlannedForm(
  form: Pick<PlannedForm, 'type' | 'amount' | 'oneTime' | 'startDate' | 'intervalN' | 'intervalType'>,
): boolean {
  if (form.type === TransactionType.TRANSFER) return false;
  if (form.amount === 0.0) return false;
  if (form.oneTime) return form.startDate != null;
  return form.startDate != null && form.intervalN != null && form.intervalN > 0 && form.intervalType != null;
}

function required<T>(value: T | null | undefined, message: string): T {
  if (value == null) throw new Error(message);
  return value;
}

/**
 * The rule Kotlin `save()` writes. Throws like Kotlin's `?: error(…)` — note `intervalN` / `intervalType` are required
 * even for one-time rules, so an old one-time rule without them can't be saved (the error is only logged).
 */
export function plannedRuleToSave(form: PlannedForm): PlannedPaymentRule {
  return {
    ...form.rule,
    type: form.type,
    startDate: required(form.startDate != null ? toUTC(form.startDate) : null, 'no startDate'),
    intervalN: required(form.intervalN, 'no intervalN'),
    intervalType: required(form.intervalType, 'no intervalType'),
    oneTime: form.oneTime,
    categoryId: form.category?.id ?? null,
    accountId: required(form.account?.id, 'no accountId'),
    title: form.title?.trim() ?? null,
    description: form.description?.trim() ?? null,
    amount: form.amount,
    isSynced: false,
  };
}

/** Kotlin `save()` body: upsert the rule, then regenerate its not-yet-happened transactions (one transaction). */
export async function savePlannedRule(rule: PlannedPaymentRule): Promise<void> {
  await transaction(async (tx) => {
    await rules.save(rule, tx);
    await generatePlannedPayments(rule, tx);
  });
}

/** Kotlin `delete()`: the rule and its planned (not-yet-happened) transactions, in one database transaction. */
export async function deletePlannedRule(ruleId: string): Promise<void> {
  await transaction(async (tx) => {
    await rules.deleteById(ruleId, tx);
    await transactions.deletedByRecurringRuleIdAndNoDateTime(ruleId, tx);
  });
}

/** Kotlin `CategoryCreator.createCategory`: the created category, or null (blank name / failure, logged). */
export function createCategory(data: CreateCategoryData): Promise<Category | null> {
  return createNewCategory(data);
}

/** Kotlin `CategoryCreator.editCategory` */
export function editCategory(updatedCategory: Category): Promise<void> {
  return saveEditedCategory(updatedCategory);
}

/** Kotlin `AccountCreator.createAccount` */
export function createAccount(data: CreateAccountData): Promise<void> {
  return createNewAccount(data);
}

// ---------------------------------------------------------------- create flow (Kotlin EditPlannedScreen / RecurringRule)

export function hasRecurringRule(
  startDate: LocalDateTime | null,
  intervalN: number | null,
  intervalType: IntervalType | null,
  oneTime: boolean,
): boolean {
  return startDate != null && ((intervalN != null && intervalType != null) || oneTime);
}

export function shouldFocusCategory(category: Category | null, type: TransactionType): boolean {
  return category == null && type !== TransactionType.TRANSFER;
}

export function shouldFocusTitle(title: string, type: TransactionType): boolean {
  return title.trim().length === 0 && type !== TransactionType.TRANSFER;
}

export function shouldFocusRecurring(
  startDate: LocalDateTime | null,
  intervalN: number | null,
  intervalType: IntervalType | null,
  oneTime: boolean,
): boolean {
  return !hasRecurringRule(startDate, intervalN, intervalType, oneTime);
}

export function shouldFocusAmount(amount: number): boolean {
  return amount === 0.0;
}

export { IntervalType, TransactionType };
