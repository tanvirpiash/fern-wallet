import { Icon, Icons } from '@ivy/compose/image';
import { IconButton } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';

export const BackButton = composable(function BackButton({
  onClick,
  modifier = Modifier,
}: {
  onClick: () => void;
  modifier?: ModifierImpl;
}) {
  return (
    <IconButton modifier={modifier} onClick={onClick}>
      <Icon imageVector={Icons.AutoMirrored.Filled.ArrowBack} contentDescription="Back" />
    </IconButton>
  );
});
