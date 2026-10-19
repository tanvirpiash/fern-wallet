// UI: not ported 1:1 — this screen/component will be designed fresh (see docs/porting/STATUS.md "Fresh UI").
import { router } from 'expo-router';
import type { LazyListState } from '@ivy/compose/foundation/lazy';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import { Routes } from '@ivy/navigation/Screens';

// UI: PlannedPaymentsLazyColumn — fresh design later
// UI: plannedPaymentItems — fresh design later

// NOTE(port): `private` in Kotlin; exported so the fresh UI can reuse it. Expo Router (user decision 2026-10-19):
// Kotlin's first `nav: Navigation` parameter is dropped; navigation goes through `router`.
export function onPlannedPaymentClick(_listState: LazyListState, rule: PlannedPaymentRule): void {
  router.push(
    Routes.editPlanned.href({
      plannedPaymentRuleId: rule.id,
      type: rule.type,
    }),
  );
}

// UI: NoPlannedPaymentsEmptyState — fresh design later
