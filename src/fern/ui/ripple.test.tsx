/**
 * The press ripple takes the shape of what is pressed: it is drawn under the content, clipped to the pressable's own
 * rounded shape (in the foreground Android painted it as a rectangle), so the shape and the fill sit on the pressable.
 */
import { StyleSheet } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { ItemIcon } from './lists';
import { FText, Tappable } from './primitives';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let renderer: ReactTestRenderer | null = null;
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

async function touchable(node: Parameters<typeof create>[0]): Promise<ReactTestInstance> {
  await act(async () => {
    renderer = create(node);
  });
  return renderer!.root.findByType('Touchable' as never);
}

describe('press ripple', () => {
  it("is not the foreground ripple (a rectangle): it follows the pressable's rounded shape", async () => {
    const button = await touchable(
      <Tappable onPress={() => undefined} style={{ borderRadius: 12 }}>
        <FText variant="body">Save</FText>
      </Tappable>,
    );
    expect(button.props.androidRipple.foreground).not.toBe(true);
    expect(StyleSheet.flatten(button.props.style)).toMatchObject({ borderRadius: 12, overflow: 'hidden' });
  });

  it('a tappable icon tile is the pressable itself (shape and fill on it), so the ripple fills the tile', async () => {
    const tile = await touchable(<ItemIcon iconName="cash" color={0xff4caf50} onPress={() => undefined} />);
    const style = StyleSheet.flatten(tile.props.style);
    expect(style.borderRadius).toBeGreaterThan(0);
    expect(style.backgroundColor).toBe('#4caf50');
    // no child fill on top of the ripple
    expect(
      tile.findAll((n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.backgroundColor != null),
    ).toEqual([tile]);
  });
});
