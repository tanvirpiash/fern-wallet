/**
 * NOTE(port): `fun Modifier.thenIf/thenWhen/clickableNoIndication` are added to `ModifierImpl.prototype`
 * (PORTING.md "Prototype-augmented extensions"). Callers must `import '@ivy/design/utils/Compose';`.
 * The receiver lambdas (`Modifier.() -> Modifier`) get the modifier both as `this` and as the argument:
 *   .thenIf(cond) { statusBarsPadding() }  ->  .thenIf(cond, (m) => m.statusBarsPadding())
 */
import { DisposableEffect, remember, rememberUpdatedState } from '@ivy/compose/runtime';
import { type Density, LocalDensity } from '@ivy/compose/platform';
import { ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Unit } from '@ivy/kotlin/Kotlin';

/**
 * NOTE(port): `androidx.compose.foundation.interaction.MutableInteractionSource` isn't in the Compose runtime;
 * indication/ripple state isn't modelled, so it's an opaque token here.
 */
export interface MutableInteractionSource {
  readonly __interactionSource?: never;
}

declare module '@ivy/compose/ui/Modifier' {
  interface ModifierImpl {
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    thenIf(condition: boolean, otherModifier: (this: ModifierImpl, m: ModifierImpl) => ModifierImpl): ModifierImpl;
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    thenWhen(logic: (this: ModifierImpl, m: ModifierImpl) => ModifierImpl | null): ModifierImpl;
    /** @deprecated Old design system. Use `:ivy-design` and Material3 */
    clickableNoIndication(interactionSource: MutableInteractionSource, onClick: () => void): ModifierImpl;
  }
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `@Composable Density.() -> T` -> `(density) => T`; call during render.
 */
export function densityScope<T>(densityScope: (density: Density) => T): T {
  return densityScope(LocalDensity.current);
}

ModifierImpl.prototype.thenIf = function thenIf(
  this: ModifierImpl,
  condition: boolean,
  otherModifier: (this: ModifierImpl, m: ModifierImpl) => ModifierImpl,
): ModifierImpl {
  // Cannot use Modifier#then() because it stacks the previous modifiers multiple times
  if (condition) {
    return otherModifier.call(this, this);
  } else {
    return this;
  }
};

ModifierImpl.prototype.thenWhen = function thenWhen(
  this: ModifierImpl,
  logic: (this: ModifierImpl, m: ModifierImpl) => ModifierImpl | null,
): ModifierImpl {
  return logic.call(this, this) ?? this;
};

export function rememberInteractionSource(): MutableInteractionSource {
  return remember(() => ({}) as MutableInteractionSource);
}

ModifierImpl.prototype.clickableNoIndication = function clickableNoIndication(
  this: ModifierImpl,
  _interactionSource: MutableInteractionSource,
  onClick: () => void,
): ModifierImpl {
  return this.clickable({
    onClick: onClick,
    // role = null,
    indication: null,
  });
};

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): a hook (`@Composable` returning Unit) — call it at the top level of a composable.
 */
export function onEvent({
  eventKey = Unit,
  cleanUp = () => {},
  logic,
}: {
  eventKey?: unknown;
  cleanUp?: () => void;
  logic: () => void;
}): void {
  const latestLogic = rememberUpdatedState(logic);
  const latestCleanup = rememberUpdatedState(cleanUp);
  DisposableEffect([eventKey], () => {
    latestLogic.value();
    return () => {
      latestCleanup.value();
    };
  });
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * `Int.toDensityDp()` (px -> dp)
 */
export function toDensityDp(self: number): Dp {
  return densityScope((d) => d.toDp(self));
}
