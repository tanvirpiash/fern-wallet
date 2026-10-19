import type * as Effect from 'effect/Effect';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Gradient } from '@ivy/design/l0_system/Colors';
import type { RootScreen } from '@ivy/domain/RootScreen';
import type { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import type { Navigation } from '@ivy/navigation/Navigation';
import type { PollRepository } from '@ivy/poll/data/PollRepository';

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
  readonly onAction: (nav: Navigation, ivyContext: IvyWalletCtx, rootScreen: RootScreen) => void;
}

export function CustomerJourneyCardModel(
  p: Omit<CustomerJourneyCardModel, 'hasDismiss'> & { hasDismiss?: boolean },
): CustomerJourneyCardModel {
  return { hasDismiss: true, ...p };
}

/** @Immutable */
export interface CustomerJourneyDeps {
  readonly pollRepository: PollRepository;
  readonly timeProvider: TimeProvider;
}

export function CustomerJourneyDeps(p: CustomerJourneyDeps): CustomerJourneyDeps {
  return p;
}
