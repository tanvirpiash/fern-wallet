import { Spring, spring, type AnimationSpec } from '@ivy/compose/animation';

// NOTE(port): the `<T>` type parameter of `spring<T>()` is dropped (animation specs aren't typed by value here).

export function springBounce(stiffness = 500): AnimationSpec {
  return spring(0.75, stiffness);
}

export function springBounceFast(): AnimationSpec {
  return springBounce(2000);
}

export function springBounceMedium(): AnimationSpec {
  return spring(0.75, Spring.StiffnessLow);
}

export function springBounceSlow(): AnimationSpec {
  return spring(0.75, Spring.StiffnessVeryLow);
}

export function springBounceVerySlow(): AnimationSpec {
  return spring(0.75, 20);
}
