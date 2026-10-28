/**
 * The calculator operators are drawn in the system font: Manrope's ÷ is broken in every weight (its lower dot is placed
 * over the bar), so ÷ — and with it + − × — comes from the system font, on the keys and in the amount.
 */
import { StyleSheet } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AmountDisplay, Keypad, type AmountInput } from './AmountInput';

vi.mock('expo-haptics', () => ({ selectionAsync: async () => undefined }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let renderer: ReactTestRenderer | null = null;
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

async function render(node: Parameters<typeof create>[0]): Promise<ReactTestRenderer> {
  await act(async () => {
    renderer = create(node);
  });
  return renderer!;
}

/** The text spans drawn in the system font, and what they say. */
const systemFontText = (r: ReactTestRenderer): string[] =>
  r.root
    .findAll(
      (n: ReactTestInstance) =>
        n.type === ('Text' as never) && StyleSheet.flatten(n.props.style)?.fontFamily === 'sans-serif',
    )
    .map((n) => String(n.props.children));

describe('calculator operator glyphs', () => {
  it('the operator keys draw + − × ÷ in the system font', async () => {
    const r = await render(<Keypad onKey={() => undefined} signKey />);
    expect(systemFontText(r).sort()).toEqual(['+', '+', '−', '−', '×', '÷'].sort());
  });

  it('the amount shows ÷ in the system font, the numbers in the app font', async () => {
    const input: AmountInput = {
      expression: '100÷4',
      display: '100 ÷ 4',
      value: 25,
      preview: '25',
      press: () => undefined,
      set: () => undefined,
    };
    const r = await render(<AmountDisplay input={input} currency="USD" />);
    expect(systemFontText(r)).toEqual(['÷']);
    const amount = r.root.find((n) => n.type === ('Text' as never) && n.props.accessibilityLabel === '100 ÷ 4 USD');
    expect(amount.props.children).toEqual(['100 ', expect.anything(), ' 4']);
  });
});
