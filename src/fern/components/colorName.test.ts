import { describe, expect, it } from 'vitest';
import { colorName } from './pickers';

describe('colorName (what a screen reader says for a color swatch)', () => {
  it.each([
    [0xffe53935, 'red'],
    [0xfffb8c00, 'orange'],
    [0xfffdd835, 'yellow'],
    [0xff43a047, 'green'],
    [0xff00897b, 'dark teal'],
    [0xff1e88e5, 'blue'],
    [0xff8e24aa, 'purple'],
    [0xffd81b60, 'pink'],
    [0xff9e9e9e, 'gray'],
    [0xff000000, 'black'],
    [0xffffffff, 'white'],
    [0xff1e6b4a, 'dark green'],
    [0xffdcebe2, 'light gray'],
    [0xffbbdefb, 'light blue'],
  ])('%s → %s', (argb, name) => {
    expect(colorName(argb | 0)).toBe(name);
  });
});
