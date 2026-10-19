import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Icon, Icons } from '@ivy/compose/image';
import { IconButtonDefaults, OutlinedIconButton } from '@ivy/compose/material3';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, Color } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import type { UUID } from '@ivy/kotlin/UUID';
import { navigation } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import { CloseButton } from '@ivy/wallet/ui/theme/components/CircleButtons';
import { DeleteButton } from '@ivy/wallet/ui/theme/components/DeleteButton';
import { IvyOutlinedButton } from '@ivy/wallet/ui/theme/components/IvyOutlinedButton';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Toolbar = composable(function Toolbar({
  type,
  initialTransactionId,

  onDeleteTrnModal,
  onChangeTransactionTypeModal,

  showDuplicateButton,
  onDuplicate,
}: {
  type: TransactionType;
  initialTransactionId: UUID | null;

  onDeleteTrnModal: () => void;
  onChangeTransactionTypeModal: () => void;

  showDuplicateButton: boolean;
  onDuplicate: () => void;
}) {
  const nav = navigation();

  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      <CloseButton
        onClick={() => {
          nav.back();
        }}
      />

      <Spacer modifier={Modifier.weight(1)} />

      {(() => {
        switch (type) {
          case TransactionType.INCOME:
            return (
              <>
                <IvyOutlinedButton
                  text={stringResource(R.string.income)}
                  iconStart={R.drawable.ic_income}
                  onClick={() => {
                    onChangeTransactionTypeModal();
                  }}
                />

                <Spacer modifier={Modifier.width(12)} />
              </>
            );

          case TransactionType.EXPENSE:
            return (
              <>
                <IvyOutlinedButton
                  text={stringResource(R.string.expense)}
                  iconStart={R.drawable.ic_expense}
                  onClick={() => {
                    onChangeTransactionTypeModal();
                  }}
                />

                <Spacer modifier={Modifier.width(12)} />
              </>
            );

          default:
            // show nothing
            return null;
        }
      })()}

      {initialTransactionId != null ? (
        <>
          {showDuplicateButton ? (
            <>
              {/* NOTE(port): runtime `OutlinedIconButton` has no `shape` (always a circle) and takes the border
                  as `{ width, brush: Color }`; `UI.colors.medium.asBrush()` is a solid brush of that color. */}
              <OutlinedIconButton
                modifier={Modifier.size(48).background(Color.Transparent, CircleShape).testTag('duplicate_button')}
                colors={IconButtonDefaults.outlinedIconButtonColors({ contentColor: UI.colors.medium })}
                border={{ width: 2, brush: UI.colors.medium }}
                onClick={onDuplicate}
              >
                <Icon
                  modifier={Modifier.padding(6)}
                  imageVector={Icons.Sharp.CopyAll}
                  contentDescription="duplicate_button"
                  tint={UI.colors.pureInverse}
                />
              </OutlinedIconButton>

              <Spacer modifier={Modifier.width(12)} />
            </>
          ) : null}

          <DeleteButton
            hasShadow={false}
            onClick={() => {
              onDeleteTrnModal();
            }}
          />

          <Spacer modifier={Modifier.width(24)} />
        </>
      ) : null}
    </Row>
  );
});
