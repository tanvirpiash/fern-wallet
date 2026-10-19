/**
 * NOTE(port): Kotlin source-retention annotations have no runtime meaning. They're kept as no-op markers so
 * ported code can reference them in comments (`@Pure`, `@Total`, `@Partial`, `@SideEffect`).
 */

/** `@Target(FUNCTION) annotation class Pure` */
export type Pure = never;

/** `@Target(FUNCTION) annotation class Total(val sideEffect: String = "")` */
export interface Total {
  readonly sideEffect: string;
}

/** `@Target(FUNCTION) annotation class Partial(val inCaseOf: String = "")` */
export interface Partial {
  readonly inCaseOf: string;
}

/** `@Target(VALUE_PARAMETER) annotation class SideEffect` */
export type SideEffect = never;
