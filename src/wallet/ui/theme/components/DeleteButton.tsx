import { composable } from '@ivy/compose/runtime';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { R } from '@ivy/R';
import { GradientRed, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyCircleButton } from './IvyCircleButton';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const DeleteButton = composable(function DeleteButton({
  modifier = Modifier,
  hasShadow = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  hasShadow?: boolean;
  onClick: () => void;
}) {
  return (
    <IvyCircleButton
      modifier={modifier.size(48).testTag('delete_button')}
      backgroundPadding={6}
      icon={R.drawable.ic_delete}
      backgroundGradient={GradientRed}
      enabled={true}
      hasShadow={hasShadow}
      tint={White}
      onClick={onClick}
    />
  );
});
