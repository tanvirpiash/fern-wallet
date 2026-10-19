import type * as Effect from 'effect/Effect';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Gradient } from '@ivy/design/l0_system/Colors';
import type { RootScreen } from '@ivy/domain/RootScreen';
import type { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';

/** @Immutable */
export interface CustomerJourneyCardModel {
  readonly id: string;
  // @Suppress("MaximumLineLength", "ParameterWrapping", "MaxLineLength", "ParameterListWrapping")
  readonly condition: (
    trnCount: number,
    plannedPaymentsCount: number,
    ivyContext: IvyWalletCtx,
    deps: CustomerJourneyDeps,
  ) => Effect.Effect<boolean>;
  readonly title: string;
  readonly description: string;
  readonly cta: string | null;
  /** @DrawableRes */
  readonly ctaIcon: string;

  readonly hasDismiss: boolean;

  readonly background: Gradient;
  // NOTE(port): Expo Router (user decision 2026-10-19): Kotlin's first `nav: Navigation` parameter is dropped; cards
  // navigate with `router`.
  readonly onAction: (ivyContext: IvyWalletCtx, rootScreen: RootScreen) => void;
}

export function CustomerJourneyCardModel(
  p: Omit<CustomerJourneyCardModel, 'hasDismiss'> & { hasDismiss?: boolean },
): CustomerJourneyCardModel {
  return { hasDismiss: true, ...p };
}

/** @Immutable */
export interface CustomerJourneyDeps {
  // NOTE(port): Kotlin `pollRepository` omitted — poll feature dropped (user decision 2026-10-19).
  readonly timeProvider: TimeProvider;
}

export function CustomerJourneyDeps(p: CustomerJourneyDeps): CustomerJourneyDeps {
  return p;
}
