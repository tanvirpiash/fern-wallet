import { Row } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { FocusRequester, type TextFieldValue } from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { Gray } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { IvyIcon } from '@ivy/design/l1_buildingBlocks/IvyIcon';
import { onScreenStart, selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import { IvyBasicTextField } from '@ivy/wallet/ui/theme/components/IvyBasicTextField';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const SearchInput = composable(function SearchInput({
  searchQueryTextFieldValue,
  hint,
  focus = true,
  showClearIcon = true,
  onSetSearchQueryTextField,
}: {
  searchQueryTextFieldValue: TextFieldValue;
  hint: string;
  focus?: boolean;
  showClearIcon?: boolean;
  onSetSearchQueryTextField: (value: TextFieldValue) => void;
}) {
  // NOTE(port): not remembered, like the Kotlin code (a new FocusRequester on every recomposition).
  const searchFocus = new FocusRequester();

  // NOTE(port): `onScreenStart` was called inside `if (focus)`; hoisted (rules of hooks) with the
  // condition moved inside. `focus` is read when the screen starts, like the Kotlin first composition.
  onScreenStart(() => {
    if (focus) {
      searchFocus.requestFocus();
    }
  });

  return (
    <Row
      modifier={Modifier.fillMaxWidth()
        .padding({ horizontal: 16 })
        .clip(UI.shapes.rFull)
        .background(UI.colors.pure)
        .border(1, Gray, UI.shapes.rFull)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <IvyIcon icon={R.drawable.ic_search} modifier={Modifier.weight(1)} />

      <IvyBasicTextField
        modifier={Modifier.weight(5).padding({ vertical: 12 }).focusRequester(searchFocus)}
        value={searchQueryTextFieldValue}
        hint={hint}
        onValueChanged={(it) => {
          onSetSearchQueryTextField(it);
        }}
      />

      {showClearIcon ? (
        <IvyIcon
          modifier={Modifier.weight(1).clickable(() => {
            onSetSearchQueryTextField(selectEndTextFieldValue(''));
          })}
          icon={R.drawable.ic_outline_clear_24}
        />
      ) : null}
    </Row>
  );
});
