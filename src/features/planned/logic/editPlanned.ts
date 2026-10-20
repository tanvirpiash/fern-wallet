/**
 * Create / edit a planned payment rule (Kotlin `EditPlannedViewModel`): load the rule into a form, validate, save
 * (and regenerate its planned transactions), delete. Plus the create-flow focus helpers of Kotlin
 * `EditPlannedScreen` / `RecurringRule`.
 *
 * Generating the rule's transactions stays in the shared legacy `PlannedPaymentsGenerator`; creating accounts /
 * categories in the shared legacy `AccountCreator` / `CategoryCreator`.
 */
import * as Crypto from 'expo-crypto';
import * as Effect from 'effect/Effect';
import type { Instant, LocalDateTime } from '@js-joda/core';
import { runLegacy } from '@ivy/core/legacy';
import type { Category as DomainCategory } from '@ivy/data/model/Category';
import * as accounts from '@ivy/features/accounts/data/accounts';
import * as transactions from '@ivy/features/transactions/data/transactions';
import type { EditPlannedScreen } from '@ivy/navigation/Screens';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { PlannedPaymentsGenerator } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsGenerator';
import * as rules from '../data/plannedPaymentRules';
import { IntervalType, TransactionType, type PlannedPaymentRule } from '../data/plannedPaymentRules';
import { findCategory } from './categories';

/** `Instant` ⇄ device-local `LocalDateTime` (the legacy `TimeConverter`). */
export interface RuleTimeConverter {
  toLocalDateTime(self: Instant): LocalDateTime;
  toUTC(self: LocalDateTime): Instant;
}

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
  readonly category: DomainCategory | null;
  readonly amount: number;
}

/**
 * Kotlin `start(screen)` + `display(rule)`: the screen's rule, or a new one prefilled from the screen arguments
 * (account: the screen's, else the first one). Throws when the rule or its account doesn't exist (Kotlin `!!`).
 */
export async function loadPlannedForm(
  screen: EditPlannedScreen,
  accountList: readonly accounts.Account[],
  time: RuleTimeConverter,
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
    startDate: rule.startDate != null ? time.toLocalDateTime(rule.startDate) : null,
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
export function plannedRuleToSave(form: PlannedForm, time: RuleTimeConverter): PlannedPaymentRule {
  return {
    ...form.rule,
    type: form.type,
    startDate: required(form.startDate != null ? time.toUTC(form.startDate) : null, 'no startDate'),
    intervalN: required(form.intervalN, 'no intervalN'),
    intervalType: required(form.intervalType, 'no intervalType'),
    oneTime: form.oneTime,
    categoryId: form.category?.id.value ?? null,
    accountId: required(form.account?.id, 'no accountId'),
    title: form.title?.trim() ?? null,
    description: form.description?.trim() ?? null,
    amount: form.amount,
    isSynced: false,
  };
}

/** Kotlin `save()` body: upsert the rule, then regenerate its not-yet-happened transactions. */
export async function savePlannedRule(rule: PlannedPaymentRule): Promise<void> {
  await rules.save(rule);
  await runLegacy(
    Effect.gen(function* () {
      const generator = yield* PlannedPaymentsGenerator.Tag;
      yield* generator.generate(rule);
    }),
  );
}

/** Kotlin `delete()`: the rule and its planned (not-yet-happened) transactions. */
export async function deletePlannedRule(ruleId: string): Promise<void> {
  await rules.deleteById(ruleId);
  await transactions.deletedByRecurringRuleIdAndNoDateTime(ruleId);
}

/** Kotlin `CategoryCreator.createCategory`: the created category, or null (blank name / failure, logged). */
export async function createCategory(data: CreateCategoryData): Promise<DomainCategory | null> {
  let created: DomainCategory | null = null;
  await runLegacy(
    Effect.gen(function* () {
      const creator = yield* CategoryCreator.Tag;
      yield* creator.createCategory(data, (it) =>
        Effect.sync(() => {
          created = it;
        }),
      );
    }),
  );
  return created;
}

/** Kotlin `CategoryCreator.editCategory` */
export async function editCategory(updatedCategory: DomainCategory): Promise<void> {
  await runLegacy(
    Effect.gen(function* () {
      const creator = yield* CategoryCreator.Tag;
      yield* creator.editCategory(updatedCategory, () => Effect.void);
    }),
  );
}

/** Kotlin `AccountCreator.createAccount` */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await runLegacy(
    Effect.gen(function* () {
      const creator = yield* AccountCreator.Tag;
      yield* creator.createAccount(data, () => Effect.void);
    }),
  );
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

export function shouldFocusCategory(category: DomainCategory | null, type: TransactionType): boolean {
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
