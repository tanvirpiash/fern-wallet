import type { StringResId } from '@ivy/android/content/Context';
import { stringResource } from '@ivy/compose/resources';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * @Immutable
 */
export type UiText = UiText.DynamicString | UiText.StringResource;

export namespace UiText {
  /**
   * @deprecated Old design system. Use `:ivy-design` and Material3
   * @Immutable
   */
  export interface DynamicString {
    readonly _tag: 'DynamicString';
    readonly value: string;
  }

  /** @deprecated Old design system. Use `:ivy-design` and Material3 */
  export function DynamicString(p: Omit<DynamicString, '_tag'>): DynamicString {
    return { _tag: 'DynamicString', ...p };
  }

  /**
   * @deprecated Old design system. Use `:ivy-design` and Material3
   * @Immutable
   */
  export class StringResource {
    readonly _tag = 'StringResource' as const;
    readonly args: readonly unknown[];

    constructor(
      /** @StringRes */
      readonly resId: StringResId,
      ...args: unknown[]
    ) {
      this.args = args;
    }
  }
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 *
 * NOTE(port): `@Composable fun asString()` member of the sealed interface -> `asString(self)`; call during render.
 */
export function asString(self: UiText): string {
  switch (self._tag) {
    case 'DynamicString':
      return self.value;
    case 'StringResource':
      return stringResource(self.resId, ...self.args);
  }
}
