/**
 * Home prompts (Kotlin `CustomerJourneyCardsProvider`): the active cards whose condition holds for the number of
 * happened transactions / planned payments and that the user hasn't dismissed (`<cardId>_cj_dismissed` in the
 * settings). Card order is the Kotlin `ACTIVE_CARDS` order.
 *
 * NOTE(port): the pin-widget card (widgets removed), the vote card (poll dropped) and the never-active rate-us card
 * are gone; the legacy gradient / drawable of each card is a UI concern (the Fern cards pick their own icon by id).
 */
import { t } from '@fern/core/i18n';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import { countPlannedPayments } from '@fern/features/planned/data/plannedPaymentRules';
import { countHappenedTransactions } from '@fern/features/transactions/data/transactions';

/** What tapping the card (or its CTA) does. */
export type CustomerJourneyAction =
  /** select the Accounts tab */
  | 'accountsTab'
  /** `EditPlannedScreen` for a new expense */
  | 'addPlannedPayment'
  /** the expenses pie chart */
  | 'expensesPieChart';

export interface CustomerJourneyCard {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly cta: string | null;
  readonly hasDismiss: boolean;
  readonly action: CustomerJourneyAction;
}

interface CardSpec {
  readonly id: string;
  readonly condition: (trnCount: number, plannedPaymentsCount: number) => boolean;
  readonly card: () => Omit<CustomerJourneyCard, 'id'>;
}

const ACTIVE_CARDS: readonly CardSpec[] = [
  {
    id: 'adjust_balance',
    condition: (trnCount) => trnCount === 0,
    card: () => ({
      title: t('adjust_initial_balance'),
      description: t('adjust_initial_balance_description'),
      cta: t('to_accounts'),
      hasDismiss: false,
      action: 'accountsTab',
    }),
  },
  {
    id: 'add_planned_payment',
    condition: (trnCount, plannedPaymentsCount) => trnCount >= 1 && plannedPaymentsCount === 0,
    card: () => ({
      title: t('create_first_planned_payment'),
      description: t('create_first_planned_payment_description'),
      cta: t('add_planned_payment'),
      hasDismiss: true,
      action: 'addPlannedPayment',
    }),
  },
  {
    id: 'expenses_pie_chart',
    condition: (trnCount) => trnCount >= 7,
    card: () => ({
      title: t('did_you_know'),
      description: t('you_can_see_a_piechart'),
      cta: t('expenses_piechart'),
      hasDismiss: true,
      action: 'expensesPieChart',
    }),
  },
];

function dismissedKey(cardId: string): string {
  return `${cardId}${PrefKey.cardDismissedSuffix}`;
}

/** The cards for the given counts that aren't dismissed (pure apart from the settings read). */
export function activeCustomerJourneyCards(trnCount: number, plannedPaymentsCount: number): CustomerJourneyCard[] {
  return ACTIVE_CARDS.filter(
    (it) => it.condition(trnCount, plannedPaymentsCount) && !prefs.getBoolean(dismissedKey(it.id), false),
  ).map((it) => ({ id: it.id, ...it.card() }));
}

/** Kotlin `loadCards()`. */
export async function loadCustomerJourneyCards(): Promise<CustomerJourneyCard[]> {
  const trnCount = await countHappenedTransactions();
  const plannedPaymentsCount = await countPlannedPayments();
  return activeCustomerJourneyCards(trnCount, plannedPaymentsCount);
}

/** Kotlin `dismissCard(card)`: hidden for good. */
export function dismissCustomerJourneyCard(cardId: string): void {
  prefs.setBoolean(dismissedKey(cardId), true);
}
