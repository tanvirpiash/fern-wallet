/**
 * Smoke test (no Kotlin counterpart): the Metro asset `require`s of the generated resources resolve on Node (vite
 * plugin `nativeAssets`).
 */
import { describe, expect, it } from 'vitest';
import { drawables } from '@ivy/fern/ui/drawables';

describe('Metro asset requires', () => {
  it('generated bitmaps resolve to file URIs', () => {
    expect(drawables['bluecoins']).toEqual({
      kind: 'bitmap',
      source: { uri: expect.stringMatching(/^file:\/\/.*\/assets\/drawable\/bluecoins\.png$/) },
    });
  });
});
