import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { stringRes } from '@ivy/base/legacy/GlobalUtils';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import { CircleButton } from '@ivy/wallet/ui/theme/components/CircleButtons';
import { DeleteButton } from '@ivy/wallet/ui/theme/components/DeleteButton';
import { IvyOutlinedButton } from '@ivy/wallet/ui/theme/components/IvyOutlinedButton';
import { Transparent } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ItemStatisticToolbar = composable(function ItemStatisticToolbar({
  contrastColor,
  onEdit,
  showEditButton = true,
  showDeleteButton = true,
  onDelete,
}: {
  contrastColor: Color;
  onEdit: () => void;
  showEditButton?: boolean;
  showDeleteButton?: boolean;
  onDelete: () => void;
}) {
  const nav = navigation();
  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      <CircleButton
        modifier={Modifier.testTag('toolbar_close')}
        icon={R.drawable.ic_dismiss}
        borderColor={contrastColor}
        tint={contrastColor}
        backgroundColor={Transparent}
        onClick={() => {
          nav.back();
        }}
      />

      <Spacer modifier={Modifier.weight(1)} />

      {showEditButton ? (
        <IvyOutlinedButton
          iconStart={R.drawable.ic_edit}
          text={stringRes(R.string.edit)}
          borderColor={contrastColor}
          iconTint={contrastColor}
          textColor={contrastColor}
          solidBackground={false}
          onClick={() => {
            onEdit();
          }}
        />
      ) : null}

      <Spacer modifier={Modifier.width(16)} />

      {showDeleteButton ? (
        <DeleteButton
          onClick={() => {
            onDelete();
          }}
        />
      ) : null}

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});
