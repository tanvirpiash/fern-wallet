import { type AnimationSpec, spring } from '@ivy/compose/animation';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `spring<T>()` -> the runtime's untyped `AnimationSpec`.
 */
export function springBounce(stiffness = 500): AnimationSpec {
  return spring(0.75, stiffness);
}
