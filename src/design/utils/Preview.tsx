import type { ReactNode } from 'react';
import { AndroidResourceProvider } from '@ivy/base/resource/AndroidResourceProvider';
import { Theme } from '@ivy/base/legacy/Theme';
import { DeviceTimeProvider } from '@ivy/base/time/impl/DeviceTimeProvider';
import { StandardTimeConverter } from '@ivy/base/time/impl/StandardTimeConverter';
import { Box } from '@ivy/compose/foundation/layout';
import { LocalContext } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { IvyContext } from '@ivy/design/IvyContext';
import type { IvyDesign } from '@ivy/design/api/IvyDesign';
import { IvyUI } from '@ivy/design/api/IvyUI';
import { IvyWalletDesign } from '@ivy/design/api/systems/IvyWalletDesign';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { AndroidDevicePreferences } from '@ivy/ui/time/impl/AndroidDevicePreferences';
import { IvyTimeFormatter } from '@ivy/ui/time/impl/IvyTimeFormatter';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyComponentPreview = composable(function IvyComponentPreview({
  modifier = Modifier,
  design,
  theme = Theme.LIGHT,
  children,
}: {
  modifier?: ModifierImpl;
  design?: IvyDesign;
  theme?: Theme;
  /** `content: @Composable BoxScope.() -> Unit` */
  children?: ReactNode;
}) {
  // NOTE(port): `design: IvyDesign = defaultDesign()` is a fresh object per call in Kotlin as well.
  const design_ = design ?? defaultDesign();
  return (
    <IvyPreview design={design_} theme={theme}>
      <IvyComponentPreviewContent modifier={modifier}>{children}</IvyComponentPreviewContent>
    </IvyPreview>
  );
});

/** NOTE(port): the `IvyPreview` content lambda (reads `UI.colors`, which `IvyPreview` provides). */
const IvyComponentPreviewContent = composable(function IvyComponentPreviewContent({
  modifier,
  children,
}: {
  modifier: ModifierImpl;
  children?: ReactNode;
}) {
  return (
    <Box modifier={modifier.fillMaxSize().background(UI.colors.pure)} contentAlignment={Alignment.Center}>
      {children}
    </Box>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyPreview = composable(function IvyPreview({
  design,
  theme = Theme.LIGHT,
  children,
}: {
  design: IvyDesign;
  theme?: Theme;
  /** `content: @Composable BoxWithConstraintsScope.() -> Unit` */
  children?: ReactNode;
}) {
  design.context().switchTheme(theme);
  const context = LocalContext.current;
  const timeProvider = new DeviceTimeProvider();
  const timeConverter = new StandardTimeConverter(timeProvider);
  return (
    <IvyUI
      design={design}
      timeConverter={timeConverter}
      timeProvider={timeProvider}
      timeFormatter={
        new IvyTimeFormatter(
          new AndroidResourceProvider(context),
          timeProvider,
          timeConverter,
          new AndroidDevicePreferences(context),
        )
      }
    >
      {children}
    </IvyUI>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function defaultDesign(): IvyDesign {
  return new (class extends IvyWalletDesign {
    override context(): IvyContext {
      return new (class extends IvyContext {})();
    }
  })();
}
