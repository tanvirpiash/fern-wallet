/**
 * NOTE(port): Paparazzi screenshot tests have no React Native equivalent in this project (no renderer /
 * snapshot tooling installed). The base class keeps the same shape: `setup()` fixes the locale and
 * `snapshot(theme, content)` builds the themed UI tree that Paparazzi would render (returned instead of
 * being rendered to a PNG).
 */
import type { ReactNode } from 'react';
import { IvyMaterial3Theme } from '@ivy/design/system/IvyMaterial3Theme';
import { Locale } from '@ivy/java/util';

export class PaparazziScreenshotTest {
  // @Before
  setup(): void {
    Locale.setDefault(Locale.US);
  }

  // @get:Rule val paparazzi = Paparazzi(deviceConfig = DeviceConfig.PIXEL_6_PRO, showSystemUi = true, maxPercentDifference = 0.005)

  protected snapshot(theme: PaparazziTheme, content: () => ReactNode): ReactNode {
    return (
      <IvyMaterial3Theme
        dark={(() => {
          switch (theme) {
            case PaparazziTheme.Light:
              return false;
            case PaparazziTheme.Dark:
              return true;
          }
        })()}
        isTrueBlack={false}
      >
        {content()}
      </IvyMaterial3Theme>
    );
  }
}

export enum PaparazziTheme {
  Light = 'Light',
  Dark = 'Dark',
}
