/**
 * The period chooser hands the chosen period to its screen and nothing else: the report filter's period stayed the
 * app-wide one (Home opened on the report's "last year" after an export). Screens that show the app-wide period store
 * it themselves.
 */
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAppContext, useAppContext } from '@fern/core/appContext';
import { LastNTimeRange, TimePeriod } from '@fern/core/time/period';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import { PeriodChooser } from './period';

vi.mock('react-native-safe-area-context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-native-safe-area-context')>()),
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let renderer: ReactTestRenderer | null = null;
beforeEach(() => resetAppContext());
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

describe('PeriodChooser', () => {
  it('hands the chosen period over without changing the app-wide period', async () => {
    const appPeriod = useAppContext.getState().selectedPeriod;
    const lastYear = TimePeriod({ lastNRange: LastNTimeRange({ periodN: 1, periodType: IntervalType.YEAR }) });
    const onSelect = vi.fn();
    await act(async () => {
      renderer = create(<PeriodChooser visible period={lastYear} onDismiss={() => undefined} onSelect={onSelect} />);
    });
    await act(async () => renderer!.root.findByProps({ label: 'Set' }).props.onPress());

    expect(onSelect).toHaveBeenCalledWith(lastYear);
    expect(useAppContext.getState().selectedPeriod).toBe(appPeriod);
  });
});
