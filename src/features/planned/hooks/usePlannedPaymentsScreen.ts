/**
 * Planned payments list state (Kotlin `PlannedPaymentsViewModel`): one-time and recurring rules with their totals,
 * plus the sections' expanded flags.
 */
import { useScreenQuery } from '@fern/core/screenQuery';
import { router } from 'expo-router';
import { create } from 'zustand';
import { Routes } from '@fern/navigation/Screens';
import type { PlannedPaymentRule } from '../data/plannedPaymentRules';
import { loadPlannedPayments, PLANNED_PAYMENTS_TABLES, type PlannedPayments } from '../logic/plannedPayments';

/**
 * The sections' expanded flags outlive the screen for the app session, like the Kotlin activity-scoped ViewModel
 * (collapse a section, leave, come back: still collapsed).
 */
const useSections = create(() => ({ oneTimeExpanded: true, recurringExpanded: true }));

const EMPTY: PlannedPayments = {
  currency: '',
  categories: [],
  accounts: [],
  oneTime: [],
  oneTimeIncome: 0,
  oneTimeExpenses: 0,
  recurring: [],
  recurringIncome: 0,
  recurringExpenses: 0,
  missingCurrencies: [],
};

export function usePlannedPaymentsScreen() {
  const query = useScreenQuery({
    queryKey: ['planned', 'plannedPayments'],
    meta: { tables: PLANNED_PAYMENTS_TABLES },
    queryFn: loadPlannedPayments,
  });
  const data = query.data ?? EMPTY;
  const { oneTimeExpanded, recurringExpanded } = useSections();

  return {
    ...data,
    /** true until the first load finished (the list shows skeletons) */
    loading: query.isPending,
    oneTimeExpanded,
    recurringExpanded,
    setOneTimeExpanded: (expanded: boolean) => useSections.setState({ oneTimeExpanded: expanded }),
    setRecurringExpanded: (expanded: boolean) => useSections.setState({ recurringExpanded: expanded }),
    /** Kotlin `onPlannedPaymentClick` */
    openRule: (rule: PlannedPaymentRule) =>
      router.push(Routes.editPlanned.href({ plannedPaymentRuleId: rule.id, type: rule.type })),
  };
}
