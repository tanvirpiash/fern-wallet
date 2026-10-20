/**
 * The planned payments list (Kotlin `PlannedPaymentsViewModel.start()`): base currency, categories, accounts, the
 * one-time and recurring rules and their income / expense totals in the base currency.
 *
 * The totals stay in the shared legacy `PlannedPaymentsLogic` (exchange rates, per-month amounts of recurring rules)
 * until the domain pass ports it.
 */
import * as Effect from 'effect/Effect';
import { runLegacy } from '@ivy/core/legacy';
import * as accounts from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import * as settings from '@ivy/features/settings/data/settings';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';
import * as rules from '../data/plannedPaymentRules';
import { findAllCategories, type Category } from '@ivy/features/categories/logic/categories';

/** Every table `loadPlannedPayments` reads. */
export const PLANNED_PAYMENTS_TABLES = [
  rules.PLANNED_PAYMENT_RULES_TABLE,
  accounts.ACCOUNTS_TABLE,
  CATEGORIES_TABLE,
  settings.SETTINGS_TABLE,
  EXCHANGE_RATES_TABLE,
] as const;

export interface PlannedPayments {
  readonly currency: string;
  readonly categories: readonly Category[];
  readonly accounts: readonly accounts.Account[];
  readonly oneTime: readonly rules.PlannedPaymentRule[];
  readonly oneTimeIncome: number;
  readonly oneTimeExpenses: number;
  readonly recurring: readonly rules.PlannedPaymentRule[];
  readonly recurringIncome: number;
  readonly recurringExpenses: number;
}

export async function loadPlannedPayments(): Promise<PlannedPayments> {
  const currency = (await settings.findFirst()).currency;
  const categories = await findAllCategories();
  const accountList = await accounts.findAll();
  const oneTime = await rules.findAllByOneTime(true);
  const recurring = await rules.findAllByOneTime(false);
  const totals = await runLegacy(
    Effect.gen(function* () {
      const logic = yield* PlannedPaymentsLogic.Tag;
      return {
        oneTimeIncome: yield* logic.oneTimeIncome(),
        oneTimeExpenses: yield* logic.oneTimeExpenses(),
        recurringIncome: yield* logic.recurringIncome(),
        recurringExpenses: yield* logic.recurringExpenses(),
      };
    }),
  );
  return { currency, categories, accounts: accountList, oneTime, recurring, ...totals };
}
