// UI: not ported 1:1 — this screen/component will be designed fresh (see docs/porting/STATUS.md "Fresh UI").
import type { LazyListState } from '@ivy/compose/foundation/lazy';
import type { PlannedPaymentRule } from '@ivy/legacy/datamodel/PlannedPaymentRule';
import type { Navigation } from '@ivy/navigation/Navigation';
import { EditPlannedScreen } from '@ivy/navigation/Screens';

// UI: PlannedPaymentsLazyColumn — fresh design later
// UI: plannedPaymentItems — fresh design later

// NOTE(port): `private` in Kotlin; exported so the fresh UI can reuse it.
export function onPlannedPaymentClick(nav: Navigation, _listState: LazyListState, rule: PlannedPaymentRule): void {
  nav.navigateTo(
    EditPlannedScreen({
      plannedPaymentRuleId: rule.id,
      type: rule.type,
    }),
  );
}

// UI: NoPlannedPaymentsEmptyState — fresh design later
