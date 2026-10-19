import { Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { mutableStateOf, remember, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text, TextAlign } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import {
  amountToDoubleOrNull,
  format,
  formatInputAmount,
  localDecimalSeparator,
  normalizeExpression,
} from '@ivy/legacy/utils/AmountFormatting';
import { R } from '@ivy/R';
import { Gray, Red } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalSet, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';
import { AmountKeyboard, KeypadCircleButton } from './AmountModal';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CalculatorModal = overlayComposable(function CalculatorModal(props: {
  initialAmount: number | null;
  visible: boolean;
  currency: string;
  dismiss: () => void;
  id?: UUID;
  onCalculation: (result: number) => void;
}) {
  // NOTE(port): Kotlin evaluates the default `id = UUID.randomUUID()` on every call from the parent (not on
  // this modal's own recompositions). In React the `props` object identity changes exactly on parent calls.
  const defaultId = remember(() => UUID.randomUUID(), [props]);
  const { initialAmount, visible, currency, dismiss, id = defaultId, onCalculation } = props;

  const expression = remember(
    () => mutableStateOf(initialAmount != null ? format(initialAmount, currency) : ''),
    [id, initialAmount],
  );

  const isEmpty = isBlank(expression.value);
  const emptyExpressionText = stringResource(R.string.calculator_empty_expression);

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalSet
          modifier={Modifier.testTag('calc_set')}
          onClick={() => {
            const result = calculate(expression.value);
            if (result != null) {
              onCalculation(result);
              dismiss();
            }
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle text={stringResource(R.string.calculator)} />

      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.fillMaxWidth().padding({ horizontal: 24 })}
        text={isEmpty ? emptyExpressionText : expression.value}
        style={UI.typo.nH2.style({
          fontWeight: FontWeight.Bold,
          textAlign: TextAlign.Center,
          color: isEmpty ? Gray : UI.colors.pureInverse,
        })}
      />

      <Spacer modifier={Modifier.height(32)} />

      <AmountKeyboard
        forCalculator={true}
        ZeroRow={() => (
          <>
            <KeypadCircleButton
              text="C"
              textColor={Red}
              testTag="key_C"
              onClick={() => {
                expression.value = '';
              }}
            />

            <KeypadCircleButton
              text="("
              testTag="key_("
              onClick={() => {
                expression.value += '(';
              }}
            />

            <KeypadCircleButton
              text=")"
              testTag="key_)"
              onClick={() => {
                expression.value += ')';
              }}
            />

            <KeypadCircleButton
              text="÷"
              testTag="key_/"
              onClick={() => {
                expression.value = handleOperator(expression.value, '÷');
              }}
            />
          </>
        )}
        FirstRowExtra={() => (
          <KeypadCircleButton
            text="×"
            testTag="key_*"
            onClick={() => {
              expression.value = handleOperator(expression.value, '×');
            }}
          />
        )}
        SecondRowExtra={() => (
          <KeypadCircleButton
            text="−"
            testTag="key_-"
            onClick={() => {
              expression.value = handleOperator(expression.value, '−');
            }}
          />
        )}
        ThirdRowExtra={() => (
          <KeypadCircleButton
            text="+"
            testTag="key_+"
            onClick={() => {
              expression.value = handleOperator(expression.value, '+');
            }}
          />
        )}
        FourthRowExtra={() => (
          <KeypadCircleButton
            text="="
            testTag="key_="
            onClick={() => {
              const result = calculate(expression.value);
              if (result != null) {
                expression.value = format(result, currency);
              }
            }}
          />
        )}
        onNumberPressed={(it) => {
          expression.value = formatExpression(expression.value + it, currency);
        }}
        onDecimalPoint={() => {
          expression.value = formatExpression(expression.value + localDecimalSeparator(), currency);
        }}
        onBackspace={() => {
          if (expression.value.length > 0) {
            expression.value = expression.value.slice(0, -1);
          }
        }}
      />

      <Spacer modifier={Modifier.height(24)} />
    </IvyModal>
  );
});

function handleOperator(expression: string, operator: string): string {
  return expression.length > 0 && isOperator(expression[expression.length - 1])
    ? expression.slice(0, -1) + operator
    : expression + operator;
}

export function isOperator(self: string): boolean {
  switch (self) {
    case '+':
    case '−':
    case '×':
    case '÷':
      return true;
    default:
      return false;
  }
}

function formatExpression(expression: string, currency: string): string {
  let formattedExpression = expression;

  let parts = expression.split(/[()÷×−+]/);
  if (parts.length === 0) {
    // handle only number expression formatting
    parts = [expression];
  }
  parts.forEach((part) => {
    const numberPart = amountToDoubleOrNull(part);
    if (numberPart != null) {
      const formattedPart = formatInputAmount(currency, part, '');

      if (formattedPart != null) {
        // Kotlin `String.replace(old, new)` replaces every occurrence literally.
        formattedExpression = formattedExpression.split(part).join(formattedPart);
      }
    }
  });

  return formattedExpression;
}

function calculate(expression: string): number | null {
  try {
    // Keval doesn't support negative numbers, so we add a zero in front of the expression
    let mapped = '';
    for (const char of expression) {
      switch (char) {
        case '÷':
          mapped += '/';
          break;
        case '×':
          mapped += '*';
          break;
        case '−':
          mapped += '-';
          break;
        default:
          mapped += char;
      }
    }
    const modifiedExpression = mapped.startsWith('-') ? `0${mapped}` : mapped;
    return Keval.eval(normalizeExpression(modifiedExpression));
  } catch {
    return null;
  }
}

// @Preview Preview omitted

// ---------------------------------------------------------------- com.notkamui.keval.Keval

/**
 * NOTE(port): replacement for the third-party `com.notkamui.keval.Keval` (v1.1.1) with its default resources
 * restricted to what the calculator produces: binary `+ - * /` (`*`, `/` bind tighter, left-associative),
 * unary `-`/`+`, parentheses and implicit multiplication (`2(3)`, `(2)(3)`). Like Keval it throws on
 * malformed input (unknown symbols, mismatched parentheses, missing operands) and on division by zero
 * (`KevalZeroDivisionException`). A number token is a run of digits/dots parsed like Kotlin `toDouble()`
 * (`5.` and `.5` are valid, `1.2.3` is not).
 */
const Keval = {
  eval(expression: string): number {
    const tokens = kevalTokenize(expression);
    let pos = 0;

    const peek = (): string | undefined => tokens[pos];
    const isNumber = (t: string | undefined): t is string => t != null && /^[0-9.]/.test(t);

    const parseExpression = (): number => {
      let left = parseTerm();
      for (;;) {
        const t = peek();
        if (t === '+') {
          pos++;
          left = left + parseTerm();
        } else if (t === '-') {
          pos++;
          left = left - parseTerm();
        } else {
          return left;
        }
      }
    };

    const parseTerm = (): number => {
      let left = parseUnary();
      for (;;) {
        const t = peek();
        if (t === '*') {
          pos++;
          left = left * parseUnary();
        } else if (t === '/') {
          pos++;
          const right = parseUnary();
          if (right === 0) throw new Error('KevalZeroDivisionException: Division by zero');
          left = left / right;
        } else if (t === '(' || isNumber(t)) {
          // implicit multiplication
          left = left * parseUnary();
        } else {
          return left;
        }
      }
    };

    const parseUnary = (): number => {
      const t = peek();
      if (t === '-') {
        pos++;
        return -parseUnary();
      }
      if (t === '+') {
        pos++;
        return parseUnary();
      }
      return parsePrimary();
    };

    const parsePrimary = (): number => {
      const t = peek();
      if (t === undefined) throw new Error('KevalInvalidExpressionException: unexpected end of expression');
      if (t === '(') {
        pos++;
        const value = parseExpression();
        if (peek() !== ')') throw new Error('KevalInvalidExpressionException: mismatched parentheses');
        pos++;
        return value;
      }
      if (isNumber(t)) {
        pos++;
        if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) throw new Error(`KevalInvalidSymbolException: ${t}`);
        return Number(t);
      }
      throw new Error(`KevalInvalidSymbolException: ${t}`);
    };

    const result = parseExpression();
    if (pos !== tokens.length) throw new Error(`KevalInvalidSymbolException: ${tokens[pos]}`);
    return result;
  },
};

function kevalTokenize(expression: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < expression.length) {
    const c = expression[i];
    if (/\s/.test(c)) {
      i++;
    } else if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < expression.length && /[0-9.]/.test(expression[j])) j++;
      tokens.push(expression.slice(i, j));
      i = j;
    } else {
      tokens.push(c);
      i++;
    }
  }
  return tokens;
}
