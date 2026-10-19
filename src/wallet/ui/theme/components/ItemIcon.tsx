import type { ReactNode } from 'react';
import type { Context } from '@ivy/android/content/Context';
import { ContentScale, drawableIdentifier, Image, painterResource } from '@ivy/compose/image';
import { LocalContext } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { ColorFilter, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/utils/Compose';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ItemIconL = composable(function ItemIconL({
  modifier = Modifier,
  iconName,
  tint = UI.colors.pureInverse,
  iconContentScale = null,
  Default = null,
}: {
  modifier?: ModifierImpl;
  iconName: string | null;
  tint?: ComposeColor;
  iconContentScale?: ContentScale | null;
  Default?: (() => ReactNode) | null;
}) {
  return (
    <ItemIcon
      modifier={modifier.size(64)}
      size="l"
      iconName={iconName}
      tint={tint}
      iconContentScale={iconContentScale}
      Default={Default}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ItemIconMDefaultIcon = composable(function ItemIconMDefaultIcon({
  modifier = Modifier,
  iconName,
  tint = UI.colors.pureInverse,
  defaultIcon,
}: {
  modifier?: ModifierImpl;
  iconName: string | null;
  tint?: ComposeColor;
  /** @DrawableRes */
  defaultIcon: string;
}) {
  return (
    <ItemIconM
      modifier={modifier}
      iconName={iconName}
      tint={tint}
      Default={() => (
        <Image
          modifier={modifier}
          painter={painterResource(defaultIcon)}
          colorFilter={ColorFilter.tint(tint)}
          contentDescription="item icon"
        />
      )}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ItemIconM = composable(function ItemIconM({
  modifier = Modifier,
  iconName,
  tint = UI.colors.pureInverse,
  iconContentScale = null,
  Default = null,
}: {
  modifier?: ModifierImpl;
  iconName: string | null;
  tint?: ComposeColor;
  iconContentScale?: ContentScale | null;
  Default?: (() => ReactNode) | null;
}) {
  return (
    <ItemIcon
      modifier={modifier.size(48)}
      size="m"
      iconName={iconName}
      tint={tint}
      iconContentScale={iconContentScale}
      Default={Default}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ItemIconSDefaultIcon = composable(function ItemIconSDefaultIcon({
  modifier = Modifier,
  iconName,
  tint = UI.colors.pureInverse,
  defaultIcon,
}: {
  modifier?: ModifierImpl;
  iconName: string | null;
  tint?: ComposeColor;
  /** @DrawableRes */
  defaultIcon: string;
}) {
  return (
    <ItemIconS
      modifier={modifier}
      iconName={iconName}
      tint={tint}
      Default={() => (
        <Image
          modifier={modifier}
          painter={painterResource(defaultIcon)}
          colorFilter={ColorFilter.tint(tint)}
          contentDescription="item icon"
        />
      )}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ItemIconS = composable(function ItemIconS({
  modifier = Modifier,
  iconName,
  tint = UI.colors.pureInverse,
  iconContentScale = null,
  Default = null,
}: {
  modifier?: ModifierImpl;
  iconName: string | null;
  tint?: ComposeColor;
  iconContentScale?: ContentScale | null;
  Default?: (() => ReactNode) | null;
}) {
  return (
    <ItemIcon
      modifier={modifier.size(32)}
      size="s"
      iconName={iconName}
      tint={tint}
      iconContentScale={iconContentScale}
      Default={Default}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
const ItemIcon = composable(function ItemIcon({
  modifier = Modifier,
  iconName,
  size,
  tint = UI.colors.pureInverse,
  iconContentScale = null,
  Default = null,
}: {
  modifier?: ModifierImpl;
  iconName: string | null;
  size: string;
  tint?: ComposeColor;
  iconContentScale?: ContentScale | null;
  Default?: (() => ReactNode) | null;
}) {
  const context = LocalContext.current;
  const iconInfo = getCustomIconId(context, iconName, size);

  if (iconInfo != null) {
    return (
      <Image
        modifier={modifier.thenWhen((m) => {
          if (!iconInfo.newFormat) {
            // do nothing for the old format of icons
            return m;
          }

          switch (iconInfo.style) {
            case IconStyle.L:
              // 64.dp - 48.dp = 16.dp / 4 = 4.dp
              return m.padding(4);
            case IconStyle.M:
              // 48.dp - 32.dp = 16.dp / 4 = 4.dp
              return m.padding(4);
            case IconStyle.S:
              // 32.dp - 24.dp = 8.dp / 4 = 2.dp
              // 2.dp is too small padding
              return m.padding(4);
            case IconStyle.UNKNOWN:
              return m;
          }
        })}
        painter={painterResource(iconInfo.iconId)}
        colorFilter={ColorFilter.tint(tint)}
        alignment={Alignment.Center}
        contentScale={iconContentScale ?? (iconInfo.newFormat ? ContentScale.Fit : ContentScale.None)}
        contentDescription={iconName ?? 'item icon'}
      />
    );
  } else {
    return Default?.() ?? null;
  }
});

/**
 * `@DrawableRes` — a plain function called during composition (reads `LocalContext`).
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export function getCustomIconIdS(iconName: string | null, /** @DrawableRes */ defaultIcon: string): string {
  const context = LocalContext.current;
  return getCustomIconId(context, iconName, 's')?.iconId ?? defaultIcon;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function getCustomIconId(context: Context, iconName: string | null, size: string): IconInfo | null {
  let iconStyle: IconStyle;
  switch (size) {
    case 'l':
      iconStyle = IconStyle.L;
      break;
    case 'm':
      iconStyle = IconStyle.M;
      break;
    case 's':
      iconStyle = IconStyle.S;
      break;
    default:
      iconStyle = IconStyle.UNKNOWN;
  }

  if (iconName == null) return null;
  try {
    const iconNameNormalized = toLowerCaseLocal(iconName.replaceAll(' ', '').trim());

    // NOTE(port): `context.resources.getIdentifier(name, "drawable", packageName)` -> `drawableIdentifier(name)`.
    const itemId = drawableIdentifier(`ic_custom_${iconNameNormalized}_${size}`);

    return itemId != null
      ? IconInfo({
          iconId: itemId,
          style: iconStyle,
          newFormat: false,
        })
      : fallbackToNewIconFormat(iconStyle, context, iconName);
  } catch (_e) {
    return fallbackToNewIconFormat(iconStyle, context, iconName);
  }
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface IconInfo {
  /** @DrawableRes */
  readonly iconId: string;
  readonly style: IconStyle;
  readonly newFormat: boolean;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function IconInfo(p: IconInfo): IconInfo {
  return p;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export enum IconStyle {
  L = 'L',
  M = 'M',
  S = 'S',
  UNKNOWN = 'UNKNOWN',
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function fallbackToNewIconFormat(
  iconStyle: IconStyle,
  _context: Context,
  iconName: string | null,
): IconInfo | null {
  if (iconName == null) return null;
  try {
    const iconNameNormalized = toLowerCaseLocal(iconName.replaceAll(' ', '').trim());

    const iconId = drawableIdentifier(iconNameNormalized);

    return iconId != null
      ? IconInfo({
          iconId: iconId,
          style: iconStyle,
          newFormat: true,
        })
      : null;
  } catch (_e) {
    return null;
  }
}

// @Preview Preview_L omitted
// @Preview Preview_M omitted
// @Preview Preview_S omitted
