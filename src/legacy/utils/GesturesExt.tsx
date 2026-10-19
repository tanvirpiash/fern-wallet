/**
 * NOTE(port): `fun Modifier.verticalSwipeListener/horizontalSwipeListener` are added to `ModifierImpl.prototype`
 * (PORTING.md "Prototype-augmented extensions"). Callers must `import '@ivy/legacy/utils/GesturesExt';`.
 * Parameters are positional, in Kotlin order: `.verticalSwipeListener(sensitivity, state, onSwipeUp?, onSwipeDown?)`.
 */
import { mutableStateOf, remember, type MutableState } from '@ivy/compose/runtime';
import { ModifierImpl } from '@ivy/compose/ui/Modifier';
import { Unit } from '@ivy/kotlin/Kotlin';

/** @Immutable */
export interface SwipeListenerState {
  readonly swipeOffset: number;
  readonly gestureConsumed: boolean;
}

export function SwipeListenerState(p: SwipeListenerState): SwipeListenerState {
  return p;
}

export function rememberSwipeListenerState(): MutableState<SwipeListenerState> {
  return remember(() => mutableStateOf(SwipeListenerState({ swipeOffset: 0, gestureConsumed: false })));
}

declare module '@ivy/compose/ui/Modifier' {
  interface ModifierImpl {
    /**
     * sensitivity - the lower the number, the higher the sensitivity
     */
    verticalSwipeListener(
      sensitivity: number,
      state: MutableState<SwipeListenerState>,
      onSwipeUp?: () => void,
      onSwipeDown?: () => void,
    ): ModifierImpl;

    /**
     * sensitivity - the lower the number, the higher the sensitivity
     */
    horizontalSwipeListener(
      sensitivity: number,
      state: MutableState<SwipeListenerState>,
      onSwipeLeft?: () => void,
      onSwipeRight?: () => void,
    ): ModifierImpl;
  }
}

/**
 * sensitivity - the lower the number, the higher the sensitivity
 */
ModifierImpl.prototype.verticalSwipeListener = function verticalSwipeListener(
  this: ModifierImpl,
  sensitivity: number,
  state: MutableState<SwipeListenerState>,
  onSwipeUp: () => void = () => {},
  onSwipeDown: () => void = () => {},
): ModifierImpl {
  return this.pointerInput(Unit, (scope) => {
    scope.detectVerticalDragGestures({
      onDragEnd: () => {
        state.value = SwipeListenerState({
          swipeOffset: 0,
          gestureConsumed: false,
        });
      },
      onVerticalDrag: (_, dragAmount) => {
        // dragAmount: positive when scrolling down; negative when scrolling up
        const swipeOffset = state.value.swipeOffset + dragAmount;
        let gestureConsumed = state.value.gestureConsumed;

        if (swipeOffset > sensitivity) {
          // offset > 0 when swipe down
          if (!gestureConsumed) {
            onSwipeDown();
            gestureConsumed = true;
          }
        } else if (swipeOffset < -sensitivity) {
          // offset < 0 when swipe up
          if (!gestureConsumed) {
            onSwipeUp();
            gestureConsumed = true;
          }
        }
        state.value = SwipeListenerState({ swipeOffset: swipeOffset, gestureConsumed: gestureConsumed });
      },
    });
  });
};

/**
 * sensitivity - the lower the number, the higher the sensitivity
 */
ModifierImpl.prototype.horizontalSwipeListener = function horizontalSwipeListener(
  this: ModifierImpl,
  sensitivity: number,
  state: MutableState<SwipeListenerState>,
  onSwipeLeft: () => void = () => {},
  onSwipeRight: () => void = () => {},
): ModifierImpl {
  return this.pointerInput(Unit, (scope) => {
    scope.detectHorizontalDragGestures({
      onDragEnd: () => {
        state.value = SwipeListenerState({
          swipeOffset: 0,
          gestureConsumed: false,
        });
      },
      onHorizontalDrag: (_, dragAmount) => {
        // dragAmount: positive when scrolling down; negative when scrolling up
        const swipeOffset = state.value.swipeOffset + dragAmount;
        let gestureConsumed = state.value.gestureConsumed;

        if (swipeOffset > sensitivity) {
          // offset > 0 when swipe right
          if (!gestureConsumed) {
            onSwipeRight();
            gestureConsumed = true;
          }
        } else if (swipeOffset < -sensitivity) {
          // offset < 0 when swipe left
          if (!gestureConsumed) {
            onSwipeLeft();
            gestureConsumed = true;
          }
        }
        state.value = SwipeListenerState({ swipeOffset: swipeOffset, gestureConsumed: gestureConsumed });
      },
    });
  });
};
