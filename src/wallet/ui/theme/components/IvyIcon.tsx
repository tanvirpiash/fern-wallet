import { Icon, painterResource } from '@ivy/compose/image';
import { composable } from '@ivy/compose/runtime';
import type { ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyIcon = composable(function IvyIcon({
  modifier = Modifier,
  icon,
  tint = UI.colors.pureInverse,
  contentDescription = 'icon',
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  tint?: ComposeColor;
  contentDescription?: string;
}) {
  return (
    <Icon modifier={modifier} painter={painterResource(icon)} contentDescription={contentDescription} tint={tint} />
  );
});
