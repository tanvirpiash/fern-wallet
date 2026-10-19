import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { R } from '@ivy/R';
import type { DrawableRes } from '@ivy/R/drawable';
import { GradientGreen, GradientRed, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import { IvyCircleButton } from '@ivy/wallet/ui/theme/components/IvyCircleButton';
import { IvyOutlinedButton } from '@ivy/wallet/ui/theme/components/IvyOutlinedButton';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalDynamicPrimaryAction = composable(function ModalDynamicPrimaryAction({
  initialEmpty,
  initialChanged,

  testTagSave = 'tag_save',
  testTagDelete = 'tag_delete',

  onDelete,
  dismiss,
  onSave,
}: {
  initialEmpty: boolean;
  initialChanged: boolean;

  testTagSave?: string;
  testTagDelete?: string;

  onDelete: () => void;
  dismiss: () => void;
  onSave: () => void;
}) {
  if (initialEmpty) {
    return (
      <ModalAdd
        testTag={testTagSave}
        onClick={() => {
          onSave();
          dismiss();
        }}
      />
    );
  } else {
    if (!initialChanged) {
      return (
        <ModalDelete
          testTag={testTagDelete}
          onClick={() => {
            onDelete();
            dismiss();
          }}
        />
      );
    } else {
      return (
        <ModalSave
          modifier={Modifier.testTag(testTagSave)}
          onClick={() => {
            onSave();
            dismiss();
          }}
        />
      );
    }
  }
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalSet = composable(function ModalSet({
  modifier = Modifier,
  label = stringResource(R.string.set),
  enabled = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  label?: string;
  enabled?: boolean;
  onClick: () => void;
}) {
  return <ModalCheck modifier={modifier} label={label} enabled={enabled} onClick={onClick} />;
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalCheck = composable(function ModalCheck({
  modifier = Modifier,
  label,
  enabled = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  label: string;
  enabled?: boolean;
  onClick: () => void;
}) {
  return (
    <ModalPositiveButton
      modifier={modifier}
      text={label}
      iconStart={R.drawable.ic_check}
      enabled={enabled}
      onClick={onClick}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
// NOTE(port): Kotlin `fun <T> ModalAddSave(item: T, …)` — `T` is only null-checked, so `item: unknown`.
export const ModalAddSave = composable(function ModalAddSave({
  item,
  enabled = true,
  onClick,
}: {
  item: unknown;
  enabled?: boolean;
  onClick: () => void;
}) {
  if (item != null) {
    return <ModalSave enabled={enabled} onClick={onClick} />;
  } else {
    return <ModalAdd enabled={enabled} onClick={onClick} />;
  }
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalSave = composable(function ModalSave({
  modifier = Modifier,
  enabled = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  enabled?: boolean;
  onClick: () => void;
}) {
  return (
    <ModalPositiveButton
      modifier={modifier}
      text={stringResource(R.string.save)}
      iconStart={R.drawable.ic_save}
      enabled={enabled}
      onClick={onClick}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalAdd = composable(function ModalAdd({
  enabled = true,
  testTag = 'modal_add',
  onClick,
}: {
  enabled?: boolean;
  testTag?: string;
  onClick: () => void;
}) {
  return (
    <ModalPositiveButton
      modifier={Modifier.testTag(testTag)}
      text={stringResource(R.string.add)}
      iconStart={R.drawable.ic_plus}
      enabled={enabled}
      onClick={onClick}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalNegativeButton = composable(function ModalNegativeButton({
  text,
  iconStart,
  enabled = true,
  onClick,
}: {
  text: string;
  iconStart: DrawableRes;
  enabled?: boolean;
  onClick: () => void;
}) {
  return (
    <IvyButton text={text} backgroundGradient={GradientRed} iconStart={iconStart} onClick={onClick} enabled={enabled} />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalPositiveButton = composable(function ModalPositiveButton({
  modifier = Modifier,
  text,
  iconStart,
  enabled = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  iconStart: DrawableRes;
  enabled?: boolean;
  onClick: () => void;
}) {
  return (
    <IvyButton
      modifier={modifier}
      text={text}
      backgroundGradient={GradientGreen}
      iconStart={iconStart}
      onClick={onClick}
      enabled={enabled}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalDelete = composable(function ModalDelete({
  enabled = true,
  testTag = 'modal_delete',
  onClick,
}: {
  enabled?: boolean;
  testTag?: string;
  onClick: () => void;
}) {
  return (
    <IvyCircleButton
      modifier={Modifier.size(40).testTag(testTag)}
      icon={R.drawable.ic_delete}
      backgroundGradient={GradientRed}
      enabled={enabled}
      tint={White}
      onClick={onClick}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalTitle = composable(function ModalTitle({ text }: { text: string }) {
  return (
    <Text
      modifier={Modifier.padding({ horizontal: 32 })}
      text={text}
      style={UI.typo.b1.style({
        color: UI.colors.pureInverse,
        fontWeight: FontWeight.ExtraBold,
      })}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ModalSkip = composable(function ModalSkip({
  text = stringResource(R.string.skip),
  onClick,
}: {
  text?: string;
  onClick: () => void;
}) {
  return (
    <IvyOutlinedButton
      text={text}
      iconStart={null}
      solidBackground={true}
      onClick={() => {
        onClick();
      }}
    />
  );
});
