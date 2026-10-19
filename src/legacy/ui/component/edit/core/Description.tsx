import { Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { Text, TextAlign } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { nn } from '@ivy/kotlin/Kotlin';
import { PrimaryAttributeColumn } from '@ivy/legacy/ui/component/edit/PrimaryAttributeColumn';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { AddPrimaryAttributeButton } from '@ivy/wallet/ui/theme/components/AddPrimaryAttributeButton';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Description = composable(function Description({
  description,
  onAddDescription,
  onEditDescription,
}: {
  description: string | null;
  onAddDescription: () => void;
  onEditDescription: (description: string) => void;
}) {
  if (isNotNullOrBlank(description)) {
    return (
      <DescriptionText
        description={nn(description)}
        onClick={() => {
          onEditDescription(nn(description));
        }}
      />
    );
  } else {
    return (
      <AddPrimaryAttributeButton
        icon={R.drawable.ic_description}
        text={stringResource(R.string.add_description)}
        onClick={onAddDescription}
      />
    );
  }
});

const DescriptionText = composable(function DescriptionText({
  description,
  onClick,
}: {
  description: string;
  onClick: () => void;
}) {
  return (
    <PrimaryAttributeColumn
      icon={R.drawable.ic_description}
      title={stringResource(R.string.description)}
      onClick={onClick}
    >
      <Spacer modifier={Modifier.height(12)} />

      <Text
        modifier={Modifier.padding({ horizontal: 24 }).testTag('trn_description')}
        text={description}
        style={UI.typo.nB2.style({
          textAlign: TextAlign.Left,
        })}
      />

      <Spacer modifier={Modifier.height(20)} />
    </PrimaryAttributeColumn>
  );
});

// @Preview PreviewDescription_Empty omitted

// @Preview PreviewDescription_withText omitted
