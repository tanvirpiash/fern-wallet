import * as SubscriptionRef from 'effect/SubscriptionRef';
import type { ReactNode } from 'react';
import { collectAsState, composable, remember } from '@ivy/compose/runtime';
import { screenScopedViewModel, type ViewModelClass } from '@ivy/compose/viewmodel';
import type { FRPViewModel } from '@ivy/frp/viewmodel/FRPViewModel';
import { onScreenStart } from '@ivy/legacy/frp/OnScreenStart';

/**
 * @deprecated Legacy code. Don't use it, please.
 *
 * NOTE(port): the reified `VM` type parameter becomes the `viewModelClass` prop (`viewModel<VM>()` ->
 * `screenScopedViewModel(viewModelClass)`, same activity-wide store). The `BoxWithConstraintsScope` receiver is
 * dropped; `UI` is a render prop. `onScreenStart` is always called (rules of hooks) and checks `initialEvent`
 * inside, which is equivalent because `initialEvent` doesn't change during the screen's life.
 */
export interface FRPProps<S, E, VM extends FRPViewModel<S, E>> {
  viewModelClass: ViewModelClass<VM>;
  initialEvent?: E | null;
  UI: (state: S, onEvent: (event: E) => void) => ReactNode;
}

function FRPImpl<S, E, VM extends FRPViewModel<S, E>>({ viewModelClass, initialEvent = null, UI }: FRPProps<S, E, VM>) {
  const viewModel: VM = screenScopedViewModel(viewModelClass);
  const stateFlow = viewModel.state();
  const stateStream = remember(() => SubscriptionRef.changes(stateFlow), [stateFlow]);
  const state = collectAsState(stateStream, SubscriptionRef.getUnsafe(stateFlow));

  onScreenStart(() => {
    if (initialEvent != null) {
      viewModel.onEvent(initialEvent);
    }
  });

  return UI(state, (event: E) => viewModel.onEvent(event));
}

// NOTE(port): `composable()` isn't generic; the cast restores the generic props for JSX callers.
export const FRP = composable(
  FRPImpl as (props: FRPProps<unknown, unknown, FRPViewModel<unknown, unknown>>) => ReactNode,
) as <S, E, VM extends FRPViewModel<S, E>>(props: FRPProps<S, E, VM>) => ReactNode;
