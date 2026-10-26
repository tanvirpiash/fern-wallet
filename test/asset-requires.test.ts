/**
 * Smoke test (no Kotlin counterpart): the Metro asset `require`s of the bitmaps copied by scripts/gen-resources.mjs
 * resolve on Node (vite plugin `nativeAssets`).
 */
import { describe, expect, it } from 'vitest';
import { IMPORT_TYPES, ImportType, importTypeLogo } from '@fern/features/import/logic/importType';

describe('Metro asset requires', () => {
  it('import-source logos resolve to file URIs', () => {
    expect(importTypeLogo(ImportType.BLUE_COINS)).toEqual({
      uri: expect.stringMatching(/^file:\/\/.*\/assets\/drawable\/bluecoins\.png$/),
    });
    for (const type of IMPORT_TYPES.filter((t) => t !== ImportType.ORIGINAL_APP)) {
      expect(importTypeLogo(type)).toEqual({ uri: expect.stringMatching(/\/assets\/drawable\/\w+\.png$/) });
    }
  });

  it("the original app has no logo (its old logo isn't shipped)", () => {
    expect(importTypeLogo(ImportType.ORIGINAL_APP)).toBeNull();
  });
});
