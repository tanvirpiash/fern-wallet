import type { ReactNode } from 'react';
import type { TimeConverter } from '@ivy/base/time/TimeConverter';
import type { TimeProvider } from '@ivy/base/time/TimeProvider';
import { BoxWithConstraints } from '@ivy/compose/foundation/layout';
import { Surface } from '@ivy/compose/material3';
import { LocalDensity } from '@ivy/compose/platform';
import { composable, compositionLocalOf, CompositionLocalProvider } from '@ivy/compose/runtime';
import { Modifier } from '@ivy/compose/ui/Modifier';
import type { IvyContext } from '@ivy/design/IvyContext';
import { IvyTheme } from '@ivy/design/l0_system/IvyTheme';
import { error } from '@ivy/kotlin/Kotlin';
import type { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import type { IvyDesign } from './IvyDesign';

export const LocalIvyContext = compositionLocalOf<IvyContext>(() => error('No LocalIvyContext'));

/** @deprecated Used only for time migration to Instant. Never use it in new code! */
export const LocalTimeConverter = compositionLocalOf<TimeConverter>(() => error('No LocalTimeConverter'));

/** @deprecated Used only for time migration to Instant. Never use it in new code! */
export const LocalTimeProvider = compositionLocalOf<TimeProvider>(() => error('No LocalTimeProvider'));

/** @deprecated Used only for time migration to Instant. Never use it in new code! */
export const LocalTimeFormatter = compositionLocalOf<TimeFormatter>(() => error('No LocalTimeFormatter'));

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): `content: @Composable BoxWithConstraintsScope.() -> Unit` -> `children`; read the scope with
 * `useBoxWithConstraintsScope()`.
 */
export const IvyUI = composable(function IvyUI({
  timeConverter,
  timeProvider,
  timeFormatter,
  design,
  includeSurface = true,
  children,
}: {
  timeConverter: TimeConverter;
  timeProvider: TimeProvider;
  timeFormatter: TimeFormatter;
  design: IvyDesign;
  includeSurface?: boolean;
  children?: ReactNode;
}) {
  const ivyContext = design.context();
  const density = LocalDensity.current;

  return (
    <CompositionLocalProvider
      values={[
        LocalIvyContext.provides(ivyContext),
        LocalTimeConverter.provides(timeConverter),
        LocalTimeProvider.provides(timeProvider),
        LocalTimeFormatter.provides(timeFormatter),
      ]}
    >
      <IvyTheme theme={ivyContext.theme} design={design}>
        <WrapWithSurface includeSurface={includeSurface}>
          <BoxWithConstraints modifier={Modifier.fillMaxSize()}>
            {(scope) => {
              ivyContext.screenWidth = density.roundToPx(scope.maxWidth);
              ivyContext.screenHeight = density.roundToPx(scope.maxHeight);

              return children;
            }}
          </BoxWithConstraints>
        </WrapWithSurface>
      </IvyTheme>
    </CompositionLocalProvider>
  );
});

const WrapWithSurface = composable(function WrapWithSurface({
  includeSurface,
  children,
}: {
  includeSurface: boolean;
  children?: ReactNode;
}) {
  if (includeSurface) {
    return <Surface>{children}</Surface>;
  } else {
    return <>{children}</>;
  }
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function ivyContext(): IvyContext {
  return LocalIvyContext.current;
}
