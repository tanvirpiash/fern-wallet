/**
 * Smoke test (no Kotlin counterpart): the Metro asset `require`s of the generated resources resolve on Node (vite
 * plugin `nativeAssets`).
 */
import { describe, expect, it } from 'vitest';
import { drawables } from '@ivy/R/drawables';
import { fontAssets } from '@ivy/R/font';

describe('Metro asset requires', () => {
  it('generated bitmaps and fonts resolve to file URIs', () => {
    expect(drawables['bluecoins']).toEqual({
      kind: 'bitmap',
      source: { uri: expect.stringMatching(/^file:\/\/.*\/assets\/drawable\/bluecoins\.png$/) },
    });
    expect(fontAssets.opensans_bold).toEqual({ uri: expect.stringMatching(/\/assets\/fonts\/opensans_bold\.ttf$/) });
  });
});
