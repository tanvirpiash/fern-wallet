import * as Effect from 'effect/Effect';
import type { ScrollState } from '@ivy/compose/foundation/lazy';
import { stringResource } from '@ivy/compose/resources';
import { composable, rememberCoroutineScope } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import {
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  type FocusRequester,
  type TextFieldValue,
} from '@ivy/compose/textinput';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { take } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import { selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { keyboardVisibleState } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { SUGGESTIONS_LIMIT } from '@ivy/wallet/domain/deprecated/logic/SmartTitleSuggestionsLogic';
import { IvyTitleTextField } from '@ivy/wallet/ui/theme/components/IvyTitleTextField';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Title = composable(function Title({
  type,
  titleFocus,
  initialTransactionId: _initialTransactionId,
  titleTextFieldValue,
  setTitleTextFieldValue,
  suggestions,
  onTitleChanged,
  scrollState = null,
  onNext,
}: {
  type: TransactionType;
  titleFocus: FocusRequester;
  initialTransactionId: UUID | null;
  titleTextFieldValue: TextFieldValue;
  setTitleTextFieldValue: (value: TextFieldValue) => void;
  suggestions: ReadonlySet<string>;
  onTitleChanged: (title: string | null) => void;
  scrollState?: ScrollState | null;
  onNext: () => void;
}) {
  const hint = (() => {
    switch (type) {
      case TransactionType.INCOME:
        return stringResource(R.string.income_title);
      case TransactionType.EXPENSE:
        return stringResource(R.string.expense_title);
      case TransactionType.TRANSFER:
        return stringResource(R.string.transfer_title);
    }
  })();

  const coroutineScope = rememberCoroutineScope();

  return (
    <>
      <IvyTitleTextField
        modifier={Modifier.padding({ horizontal: 32 }).focusRequester(titleFocus)}
        dividerModifier={Modifier.padding({ horizontal: 24 })}
        value={titleTextFieldValue}
        hint={hint}
        keyboardOptions={KeyboardOptions({
          autoCorrect: true,
          keyboardType: KeyboardType.Text,
          imeAction: ImeAction.Next,
          capitalization: KeyboardCapitalization.Sentences,
        })}
        keyboardActions={KeyboardActions({
          onNext: () => {
            onNext();
          },
        })}
        onValueChanged={(it) => {
          setTitleTextFieldValue(it);
          onTitleChanged(it.text);
        }}
      />

      <Suggestions
        suggestions={suggestions}
        onClick={(suggestion) => {
          setTitleTextFieldValue(selectEndTextFieldValue(suggestion));
          onTitleChanged(suggestion);

          coroutineScope.launch(
            Effect.gen(function* () {
              // scroll to top for better UX
              if (scrollState != null) yield* scrollState.animateScrollTo(0);
            }),
          );
        }}
      />
    </>
  );
});

const Suggestions = composable(function Suggestions({
  suggestions,
  onClick,
}: {
  suggestions: ReadonlySet<string>;
  onClick: (suggestion: string) => void;
}) {
  const keyboardVisible = keyboardVisibleState().value;
  if (keyboardVisible) {
    if (suggestions.size > 0) {
      return (
        <>
          {take([...suggestions], SUGGESTIONS_LIMIT).map((suggestion) => (
            <Suggestion
              key={suggestion}
              suggestion={suggestion}
              onClick={() => {
                onClick(suggestion);
              }}
            />
          ))}
        </>
      );
    }
  }
  return null;
});

const Suggestion = composable(function Suggestion({
  suggestion,
  onClick,
}: {
  suggestion: string;
  onClick: () => void;
}) {
  return (
    <Text
      modifier={Modifier.fillMaxWidth()
        .clickable(() => {
          onClick();
        })
        .padding({ horizontal: 24 })
        .padding({ vertical: 12 })}
      text={suggestion}
      style={UI.typo.b2.style({
        fontWeight: FontWeight.Medium,
      })}
    />
  );
});

// @Preview PreviewTitleWithSuggestions omitted
