import * as Effect from 'effect/Effect';
import { LaunchedEffect, mutableIntStateOf } from '@ivy/compose/runtime';
import { Unit } from '@ivy/kotlin/Kotlin';
import { ComposeViewModel } from '@ivy/ui/ComposeViewModel';

export interface FakeUiState {
  readonly counter: number;
}

export function FakeUiState(p: FakeUiState): FakeUiState {
  return p;
}

export type FakeUiEvent = FakeUiEvent.Increment | FakeUiEvent.Decrement;

export namespace FakeUiEvent {
  export interface Increment {
    readonly _tag: 'Increment';
  }
  export const Increment: Increment = { _tag: 'Increment' };

  export interface Decrement {
    readonly _tag: 'Decrement';
  }
  export const Decrement: Decrement = { _tag: 'Decrement' };
}

export class FakeViewModel extends ComposeViewModel<FakeUiState, FakeUiEvent> {
  private readonly counter = mutableIntStateOf(0);

  // @Composable
  override uiState(): FakeUiState {
    LaunchedEffect([Unit], () =>
      Effect.sync(() => {
        this.counter.value = 42;
      }),
    );

    return FakeUiState({
      counter: this.counter.value,
    });
  }

  override onEvent(event: FakeUiEvent): void {
    switch (event._tag) {
      case 'Decrement':
        this.counter.value--;
        break;
      case 'Increment':
        this.counter.value++;
        break;
    }
  }
}
