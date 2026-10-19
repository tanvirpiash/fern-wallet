import { ContentScale, Icon, Image, painterResource } from '@ivy/compose/image';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { type Color, ColorFilter, type Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/utils/Compose';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyIcon = composable(function IvyIcon({
  modifier = Modifier,
  icon,
  tint,
  contentDescription = 'icon',
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  tint?: Color;
  contentDescription?: string;
}) {
  const tint_ = tint ?? UI.colors.pureInverse;
  return (
    <Icon modifier={modifier} painter={painterResource(icon)} contentDescription={contentDescription} tint={tint_} />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyIconScaled = composable(function IvyIconScaled({
  modifier = Modifier,
  icon,
  tint,
  iconScale,
  padding,
  contentDescription = 'icon',
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  tint?: Color;
  iconScale: IconScale;
  padding?: Dp;
  contentDescription?: string;
}) {
  const tint_ = tint ?? UI.colors.pureInverse;
  const padding_ =
    padding ??
    (() => {
      switch (iconScale) {
        case IconScale.S:
          return 4;
        case IconScale.M:
          return 4;
        case IconScale.L:
          return 4;
      }
    })();
  return (
    <Image
      modifier={modifier
        .thenWhen(function (this: ModifierImpl) {
          switch (iconScale) {
            case IconScale.L:
              return this.size(64);

            case IconScale.M:
              return this.size(48);

            case IconScale.S:
              return this.size(32);
          }
        })
        .padding({ all: padding_ })}
      painter={painterResource(icon)}
      colorFilter={ColorFilter.tint(tint_)}
      alignment={Alignment.Center}
      contentScale={ContentScale.Fit}
      contentDescription={contentDescription}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export enum IconScale {
  S = 'S',
  M = 'M',
  L = 'L',
}
